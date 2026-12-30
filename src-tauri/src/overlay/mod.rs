//! Creates and places the windows that make up the desktop layer.

mod dismiss;
pub mod displays;
mod drops;
mod layout;
mod native;
mod reserve;
pub mod spotlight;
pub mod visibility;

use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use tauri::webview::PageLoadEvent;
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent,
};

use crate::error::{Error, Result};
use crate::settings::model::{DockPosition, IslandHiding};
use crate::settings::{self, Settings};
use displays::Display;
use layout::Rect;
use native::HitRect;
use reserve::{Edge, Reservations};

const SETTINGS_LABEL: &str = "settings";
const PAGE: &str = "index.html";
/// Between the island and the windows below it, in logical pixels.
const RESERVED_AIR: f64 = 4.0;
/// Large enough that nothing is cut to size.
const SCREEN: Rect = Rect {
    x: 0.0,
    y: 0.0,
    width: 4096.0,
    height: 4096.0,
};

/// What `sync` has put on the screen. The lock also serialises it, as it may
/// be requested from several threads at once.
#[derive(Default)]
pub struct Stage(Mutex<Placed>);

#[derive(Default)]
struct Placed {
    surfaces: Vec<Surface>,
    reservations: Reservations,
}

/// A dock or island and where it is. Bounds are physical pixels.
#[derive(Debug, Clone)]
struct Surface {
    overlay: Overlay,
    label: String,
    display: String,
    bounds: Rect,
    /// What it covers while closed.
    closed: Rect,
}

impl Stage {
    fn lock(&self) -> MutexGuard<'_, Placed> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Overlay {
    Widgets,
    Dock,
    Island,
    Spotlight,
}

impl Overlay {
    const ALL: [Self; 4] = [Self::Widgets, Self::Dock, Self::Island, Self::Spotlight];

    pub const fn label(self) -> &'static str {
        match self {
            Self::Widgets => "widgets",
            Self::Dock => "dock",
            Self::Island => "island",
            Self::Spotlight => "spotlight",
        }
    }

    fn enabled(self, settings: &Settings) -> bool {
        match self {
            Self::Widgets => settings.widgets.enabled,
            Self::Dock => settings.dock.enabled,
            Self::Island => settings.island.enabled,
            Self::Spotlight => true,
        }
    }

    fn frame(self, work: Rect, settings: &Settings) -> Rect {
        match self {
            Self::Widgets => work,
            Self::Dock => layout::dock(work, &settings.dock),
            Self::Island => layout::island(work, &settings.island),
            Self::Spotlight => layout::spotlight(work),
        }
    }

    /// Screen edge and logical size of the space it keeps free, if any.
    fn reserved(self, settings: &Settings, display: &str) -> Option<(Edge, f64)> {
        if tucks_away(self, settings, display) {
            return None;
        }
        match self {
            Self::Dock if settings.dock.reserve_space => {
                let edge = match settings.dock.position {
                    DockPosition::Bottom => Edge::Bottom,
                    DockPosition::Left => Edge::Left,
                    DockPosition::Right => Edge::Right,
                };
                Some((edge, layout::dock_thickness(&settings.dock)))
            }
            Self::Island if settings.island.reserve_space => {
                let closed = layout::island_closed(SCREEN, &settings.island);
                Some((Edge::Top, closed.height + RESERVED_AIR))
            }
            _ => None,
        }
    }

    fn create(self, app: &AppHandle, label: &str) -> Result<WebviewWindow> {
        let builder = WebviewWindowBuilder::new(app, label, WebviewUrl::App(PAGE.into()))
            .title("Klanz")
            .transparent(true)
            .decorations(false)
            .shadow(false)
            .resizable(false)
            .skip_taskbar(true)
            .visible(false)
            .focused(false)
            .on_page_load(|window, load| {
                if load.event() == PageLoadEvent::Finished {
                    let owned = window.clone();
                    let _ = window.run_on_main_thread(move || drops::restore(&owned));
                }
            });
        let window = match self {
            Self::Widgets => builder.always_on_bottom(true).focusable(false),
            Self::Dock | Self::Island => builder.always_on_top(true).focusable(false),
            Self::Spotlight => builder.always_on_top(true),
        }
        .build()?;

        let hwnd = window.hwnd()?;
        native::make_overlay(hwnd);
        let owned = window.clone();
        window.run_on_main_thread(move || {
            if let Ok(hwnd) = owned.hwnd() {
                native::suppress_frame_painting(hwnd);
            }
        })?;
        match self {
            Self::Widgets => {
                native::attach_to_desktop(hwnd);
                recreate_when_lost(&window);
            }
            Self::Spotlight => hide_when_blurred(&window),
            Self::Dock | Self::Island => {}
        }
        // Nothing is clickable until the page reports what it drew.
        if self != Self::Spotlight {
            native::set_hit_region(&window, Some(&[]))?;
        }
        Ok(window)
    }
}

/// Whether the user wants it out of sight until the pointer comes.
fn tucks_away(overlay: Overlay, settings: &Settings, display: &str) -> bool {
    let everywhere = match overlay {
        Overlay::Dock => settings.dock.auto_hide,
        Overlay::Island => settings.island.hiding == IslandHiding::Always,
        Overlay::Widgets | Overlay::Spotlight => return false,
    };
    everywhere || settings.displays.auto_hide.iter().any(|id| id == display)
}

/// Brings the set of overlay windows in line with settings and the displays.
pub fn sync(app: &AppHandle) -> Result<()> {
    let stage = app.state::<Stage>();
    let mut placed = stage.lock();

    let settings = settings::current(app);
    let displays = displays::connected(app)?;
    if displays.is_empty() {
        return Err(Error::message("no monitor is connected"));
    }
    let wanted: Vec<(Overlay, String, &Display)> = Overlay::ALL
        .into_iter()
        .filter(|overlay| overlay.enabled(&settings))
        .flat_map(|overlay| {
            displays::assign(overlay, &displays, &settings.displays)
                .into_iter()
                .map(move |(label, display)| (overlay, label, display))
        })
        .collect();

    for (label, window) in app.webview_windows() {
        let ours = Overlay::ALL
            .iter()
            .any(|overlay| label.split(':').next() == Some(overlay.label()));
        if ours && !wanted.iter().any(|(_, wanted, _)| *wanted == label) {
            if let Some(display) = displays.first() {
                let window = window.hwnd()?;
                placed.reservations.set(window, display, Edge::Top, 0);
            }
            window.destroy()?;
        }
    }

    placed.surfaces.clear();
    for (overlay, label, display) in wanted {
        let existing = app.get_webview_window(&label);
        let created = existing.is_none();
        let window = match existing {
            Some(window) => window,
            None => overlay.create(app, &label)?,
        };
        let work = to_logical(placed.reservations.unreserved(display), display.scale);
        place(&window, overlay.frame(work, &settings), display.scale)?;
        if created && overlay != Overlay::Spotlight {
            native::set_visible(window.hwnd()?, true);
        }
        if !matches!(overlay, Overlay::Dock | Overlay::Island) {
            continue;
        }
        let (edge, size) = overlay
            .reserved(&settings, &display.id)
            .unwrap_or((Edge::Top, 0.0));
        let size = (size * display.scale).round() as i32;
        placed.reservations.set(window.hwnd()?, display, edge, size);
        let closed = layout::island_closed(work, &settings.island);
        placed.surfaces.push(Surface {
            overlay,
            label,
            display: display.id.clone(),
            bounds: display.bounds,
            closed: to_logical(closed, 1.0 / display.scale),
        });
    }
    drop(placed);
    visibility::request();
    Ok(())
}

fn to_logical(rect: Rect, scale: f64) -> Rect {
    Rect {
        x: rect.x / scale,
        y: rect.y / scale,
        width: rect.width / scale,
        height: rect.height / scale,
    }
}

fn place(window: &WebviewWindow, frame: Rect, scale: f64) -> Result<()> {
    let physical = |value: f64| (value * scale).round();
    let position = PhysicalPosition::new(physical(frame.x) as i32, physical(frame.y) as i32);
    let size = PhysicalSize::new(physical(frame.width) as u32, physical(frame.height) as u32);
    if window.outer_position()? != position {
        window.set_position(position)?;
    }
    if window.inner_size()? != size {
        window.set_size(size)?;
    }
    Ok(())
}

fn hide_when_blurred(window: &WebviewWindow) {
    let app = window.app_handle().clone();
    window.on_window_event(move |event| {
        if matches!(event, WindowEvent::Focused(false)) {
            spotlight::hide(&app);
        }
    });
}

/// The desktop owns the widgets, so they are destroyed if Explorer restarts.
fn recreate_when_lost(window: &WebviewWindow) {
    let app = window.app_handle().clone();
    window.on_window_event(move |event| {
        if matches!(event, WindowEvent::Destroyed) {
            let app = app.clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(3));
                if let Err(error) = sync(&app) {
                    eprintln!("overlay: could not restore widgets: {error}");
                }
            });
        }
    });
}

pub fn open_settings(app: &AppHandle) {
    let app = app.clone();
    // Creating a window on the event-loop thread would deadlock WebView2.
    std::thread::spawn(move || {
        if let Err(error) = show_settings(&app) {
            eprintln!("overlay: could not open settings: {error}");
        }
    });
}

fn show_settings(app: &AppHandle) -> Result<()> {
    let window = match app.get_webview_window(SETTINGS_LABEL) {
        Some(window) => window,
        None => WebviewWindowBuilder::new(app, SETTINGS_LABEL, WebviewUrl::App(PAGE.into()))
            .title("Klanz Settings")
            .inner_size(860.0, 620.0)
            .min_inner_size(720.0, 480.0)
            .decorations(false)
            .shadow(true)
            .center()
            .build()?,
    };
    window.unminimize()?;
    window.show()?;
    native::show_and_focus(window.hwnd()?);
    Ok(())
}

#[tauri::command]
pub fn overlay_set_region(window: WebviewWindow, rects: Option<Vec<HitRect>>) -> Result<()> {
    native::set_hit_region(&window, rects.as_deref())
}

/// Reports clicks outside the window, and Escape, while a panel is open.
#[tauri::command]
pub fn panel_watch(window: WebviewWindow, active: bool) -> Result<()> {
    dismiss::watch(&window, active)
}

/// Where on the window the pointer really is, in logical pixels, if at all. The
/// page cannot always tell, as it hears nothing when what was under the pointer
/// disappears.
#[tauri::command]
pub fn overlay_pointer(window: WebviewWindow) -> Result<Option<(f64, f64)>> {
    if !dismiss::is_over(window.hwnd()?.0 as isize) {
        return Ok(None);
    }
    let (cursor, origin) = (window.cursor_position()?, window.inner_position()?);
    let scale = window.scale_factor()?;
    Ok(Some((
        (cursor.x - f64::from(origin.x)) / scale,
        (cursor.y - f64::from(origin.y)) / scale,
    )))
}

/// Overlays only take keyboard focus while a text field is in use.
#[tauri::command(async)]
pub fn overlay_set_focusable(window: WebviewWindow, focusable: bool) -> Result<()> {
    native::set_focusable(window.hwnd()?, focusable);
    if focusable {
        window.set_focus()?;
    }
    Ok(())
}

#[tauri::command]
pub fn spotlight_hide(app: AppHandle) {
    spotlight::hide(&app);
}

#[tauri::command]
pub fn settings_open(app: AppHandle) {
    open_settings(&app);
}
