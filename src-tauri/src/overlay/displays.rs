//! The connected displays, and which overlay windows belong on each.

use serde::Serialize;
use tauri::AppHandle;

use super::layout::Rect;
use super::Overlay;
use crate::error::Result;
use crate::platform::display;
use crate::settings::model;

/// Bounds are physical pixels.
#[derive(Debug, Clone, PartialEq)]
pub struct Display {
    /// Device name, such as `\\.\DISPLAY1`.
    pub id: String,
    pub bounds: Rect,
    pub work: Rect,
    pub scale: f64,
    pub primary: bool,
}

/// What the settings page shows.
#[derive(Debug, Clone, Serialize)]
pub struct DisplayInfo {
    id: String,
    name: String,
    width: u32,
    height: u32,
    primary: bool,
}

pub fn connected(app: &AppHandle) -> Result<Vec<Display>> {
    let primary = app.primary_monitor()?.map(|monitor| *monitor.position());
    Ok(app
        .available_monitors()?
        .into_iter()
        .map(|monitor| {
            let (position, size) = (monitor.position(), monitor.size());
            let area = monitor.work_area();
            Display {
                id: monitor.name().cloned().unwrap_or_default(),
                bounds: Rect {
                    x: position.x.into(),
                    y: position.y.into(),
                    width: size.width.into(),
                    height: size.height.into(),
                },
                work: Rect {
                    x: area.position.x.into(),
                    y: area.position.y.into(),
                    width: area.size.width.into(),
                    height: area.size.height.into(),
                },
                scale: monitor.scale_factor(),
                primary: primary == Some(*position),
            }
        })
        .collect())
}

/// The display the user chose, or else the primary one.
pub fn target<'a>(displays: &'a [Display], chosen: Option<&str>) -> Option<&'a Display> {
    displays
        .iter()
        .find(|display| Some(display.id.as_str()) == chosen)
        .or_else(|| displays.iter().find(|display| display.primary))
        .or_else(|| displays.first())
}

/// Labels of the windows an overlay needs, with the display of each.
pub fn assign<'a>(
    overlay: Overlay,
    displays: &'a [Display],
    settings: &model::Displays,
) -> Vec<(String, &'a Display)> {
    let Some(target) = target(displays, settings.target.as_deref()) else {
        return Vec::new();
    };
    let everywhere = match overlay {
        Overlay::Dock => settings.dock_everywhere,
        Overlay::Island => settings.island_everywhere,
        Overlay::Widgets | Overlay::Spotlight => false,
    };
    let mut windows = vec![(overlay.label().to_owned(), target)];
    if everywhere {
        let others = displays.iter().filter(|display| display.id != target.id);
        windows.extend(others.map(|display| {
            let name: String = display
                .id
                .chars()
                .filter(char::is_ascii_alphanumeric)
                .collect();
            (format!("{}:{name}", overlay.label()), display)
        }));
    }
    windows
}

#[tauri::command(async)]
pub fn displays_get(app: AppHandle) -> Result<Vec<DisplayInfo>> {
    let names = display::names();
    Ok(connected(&app)?
        .into_iter()
        .enumerate()
        .map(|(index, display)| {
            let name = names
                .iter()
                .find(|(id, name)| *id == display.id && !name.is_empty())
                .map_or_else(
                    || format!("Display {}", index + 1),
                    |(_, name)| name.clone(),
                );
            DisplayInfo {
                name,
                width: display.bounds.width as u32,
                height: display.bounds.height as u32,
                primary: display.primary,
                id: display.id,
            }
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn display(id: &str, primary: bool) -> Display {
        let bounds = Rect {
            x: 0.0,
            y: 0.0,
            width: 1920.0,
            height: 1080.0,
        };
        Display {
            id: id.into(),
            bounds,
            work: bounds,
            scale: 1.0,
            primary,
        }
    }

    #[test]
    fn falls_back_to_the_primary_display() {
        let displays = [
            display(r"\\.\DISPLAY1", false),
            display(r"\\.\DISPLAY2", true),
        ];
        let id = |chosen| target(&displays, chosen).unwrap().id.as_str();
        assert_eq!(id(None), r"\\.\DISPLAY2");
        assert_eq!(id(Some(r"\\.\DISPLAY1")), r"\\.\DISPLAY1");
        assert_eq!(id(Some("unplugged")), r"\\.\DISPLAY2");
        assert!(target(&[], None).is_none());
    }

    #[test]
    fn only_what_should_be_everywhere_is() {
        let displays = [
            display(r"\\.\DISPLAY1", true),
            display(r"\\.\DISPLAY2", false),
        ];
        let settings = model::Displays {
            island_everywhere: true,
            ..Default::default()
        };
        let labels = |overlay| -> Vec<String> {
            assign(overlay, &displays, &settings)
                .into_iter()
                .map(|(label, _)| label)
                .collect()
        };
        assert_eq!(labels(Overlay::Island), ["island", "island:DISPLAY2"]);
        assert_eq!(labels(Overlay::Dock), ["dock"]);
    }
}
