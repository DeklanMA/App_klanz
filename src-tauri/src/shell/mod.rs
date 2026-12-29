//! Standing in for parts of the Windows shell: the taskbar and the Start key.

mod keyboard;
pub mod start_key;
pub mod taskbar;
pub mod tray_icons;
pub mod volume_keys;

use tauri::{AppHandle, Manager};

use crate::settings::model::TaskbarMode;
use crate::settings::Settings;
use taskbar::Taskbar;

/// Safe to call after any change; only differences have an effect.
pub fn apply(app: &AppHandle, settings: &Settings) {
    start_key::set_enabled(app, settings.spotlight.windows_key);
    // Without the dock, the taskbar is the only way to reach open windows.
    let mode = if settings.dock.enabled {
        settings.dock.taskbar
    } else {
        TaskbarMode::Normal
    };
    if let Err(error) = app.state::<Taskbar>().set_mode(mode) {
        eprintln!("taskbar: could not be changed: {error}");
    }
}
