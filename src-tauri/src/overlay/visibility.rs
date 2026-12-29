//! Decides when the dock and island make room for what the user is doing.
//!
//! There are two ways to do so. A surface is *hidden* during full-screen video
//! or for a quiet application, and cannot be called back. A surface that is
//! *tucked away* slides out of view until the pointer reaches its edge; the
//! page animates that, so it is only told about it.

use tauri::{AppHandle, Manager, State};
use windows::Win32::Foundation::RECT;

use super::layout::Rect;
use super::{native, tucks_away, Overlay, Stage, Surface};
use crate::apps::Catalog;
use crate::desktop::running::{
    app_id, app_windows, executable, foreground_window, fullscreen_monitor, visible_bounds,
};
use crate::desktop::{self, tabs};
use crate::feed::Feed;
use crate::settings::model::IslandHiding;
use crate::settings::{self, Settings};
use crate::shell::volume_keys;

/// Labels of the windows that are tucked away.
pub type TuckedFeed = Feed<Vec<String>>;

pub fn feed() -> TuckedFeed {
    Feed::new("tucked:changed", Vec::new())
}

#[tauri::command]
pub fn tucked_get(feed: State<'_, TuckedFeed>) -> Vec<String> {
    feed.current()
}

/// Has the watcher look again soon.
pub fn request() {
    desktop::wake();
}

/// Lives on the watcher's thread, where COM is initialised.
#[derive(Default)]
pub struct Visibility {
    tabs: tabs::Reader,
}

/// The parts of the situation that concern every surface.
#[derive(Default)]
struct Scene {
    fullscreen: Option<RECT>,
    /// Bounds of the active window, and what its application silences.
    quiet: Option<(RECT, bool, bool)>,
}

impl Visibility {
    pub fn refresh(&mut self, app: &AppHandle) {
        let surfaces = app.state::<Stage>().lock().surfaces.clone();
        let settings = settings::current(app);
        let scene = scene(app, &settings);
        let mut tucked = Vec::new();
        let mut island_visible = false;
        for surface in surfaces {
            if let Some(window) = app
                .get_webview_window(&surface.label)
                .and_then(|window| window.hwnd().ok())
            {
                let visible = !scene.hides(&surface, &settings);
                island_visible |= visible && surface.overlay == Overlay::Island;
                if native::is_visible(window) != visible {
                    native::set_visible(window, visible);
                }
            }
            if tucks_away(surface.overlay, &settings, &surface.display)
                || self.is_in_the_way(&surface, &settings, &scene)
            {
                tucked.push(surface.label);
            }
        }
        volume_keys::set_active(app, island_visible && settings.island.volume_keys);
        app.state::<TuckedFeed>().publish(app, tucked);
    }

    /// Whether the island covers something of the window behind it.
    fn is_in_the_way(&mut self, surface: &Surface, settings: &Settings, scene: &Scene) -> bool {
        let island = &settings.island;
        if surface.overlay != Overlay::Island || island.hiding != IslandHiding::Smart {
            return false;
        }
        // Full-screen windows have a setting of their own.
        if scene
            .fullscreen
            .is_some_and(|screen| same(screen, surface.bounds))
        {
            return false;
        }
        let Some(window) = app_windows().into_iter().find(|&window| {
            visible_bounds(window).is_some_and(|bounds| overlaps(bounds, surface.closed))
        }) else {
            return false;
        };
        if island.browser_tabs && executable(window).is_some_and(|path| tabs::is_browser(&path)) {
            // Without an answer, better leave the browser alone.
            return self
                .tabs
                .read(window)
                .is_none_or(|tabs| tabs.into_iter().any(|tab| overlaps(tab, surface.closed)));
        }
        true
    }
}

impl Scene {
    fn hides(&self, surface: &Surface, settings: &Settings) -> bool {
        let dock = surface.overlay == Overlay::Dock;
        let fullscreen = self
            .fullscreen
            .is_some_and(|screen| same(screen, surface.bounds))
            && (dock || settings.island.hide_in_fullscreen);
        let quiet = self.quiet.is_some_and(|(bounds, for_dock, for_island)| {
            overlaps(bounds, surface.bounds) && if dock { for_dock } else { for_island }
        });
        fullscreen || quiet
    }
}

fn scene(app: &AppHandle, settings: &Settings) -> Scene {
    let Some(window) = foreground_window() else {
        return Scene::default();
    };
    let quiet = || {
        if settings.quiet.apps.is_empty() {
            return None;
        }
        let id = app_id(window, &app.state::<Catalog>().apps())?;
        let entry = settings
            .quiet
            .apps
            .iter()
            .find(|entry| entry.id.eq_ignore_ascii_case(&id))?;
        Some((visible_bounds(window)?, entry.dock, entry.island))
    };
    Scene {
        fullscreen: fullscreen_monitor(window),
        quiet: quiet(),
    }
}

fn overlaps(a: RECT, b: Rect) -> bool {
    f64::from(a.left) < b.x + b.width
        && f64::from(a.right) > b.x
        && f64::from(a.top) < b.y + b.height
        && f64::from(a.bottom) > b.y
}

fn same(a: RECT, b: Rect) -> bool {
    f64::from(a.left) == b.x && f64::from(a.top) == b.y
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREEN: Rect = Rect {
        x: 0.0,
        y: 0.0,
        width: 1920.0,
        height: 1080.0,
    };

    fn rect(left: i32, top: i32, right: i32, bottom: i32) -> RECT {
        RECT {
            left,
            top,
            right,
            bottom,
        }
    }

    fn surface(overlay: Overlay) -> Surface {
        Surface {
            overlay,
            label: overlay.label().into(),
            display: "one".into(),
            bounds: SCREEN,
            closed: SCREEN,
        }
    }

    #[test]
    fn touching_edges_do_not_overlap() {
        let island = Rect {
            x: 800.0,
            width: 200.0,
            height: 50.0,
            ..SCREEN
        };
        assert!(overlaps(rect(0, 0, 1920, 1080), island));
        assert!(!overlaps(rect(0, 50, 1920, 1080), island));
        assert!(!overlaps(rect(0, 0, 800, 1080), island));
    }

    #[test]
    fn hides_only_what_the_settings_say() {
        let mut settings = Settings::default();
        settings.island.hide_in_fullscreen = false;
        let video = Scene {
            fullscreen: Some(rect(0, 0, 1920, 1080)),
            quiet: None,
        };
        assert!(video.hides(&surface(Overlay::Dock), &settings));
        assert!(!video.hides(&surface(Overlay::Island), &settings));

        let elsewhere = Scene {
            fullscreen: Some(rect(1920, 0, 3840, 1080)),
            quiet: Some((rect(100, 100, 500, 500), false, true)),
        };
        assert!(!elsewhere.hides(&surface(Overlay::Dock), &settings));
        assert!(elsewhere.hides(&surface(Overlay::Island), &settings));
    }
}
