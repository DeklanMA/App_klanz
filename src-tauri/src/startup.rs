//! Launching together with Windows.

use tauri::AppHandle;
use tauri_plugin_autostart::ManagerExt;

use crate::error::{Error, Result};

pub fn apply(app: &AppHandle, enabled: bool) -> Result<()> {
    let launcher = app.autolaunch();
    let result = if enabled {
        launcher.enable()
    } else {
        launcher.disable()
    };
    result.map_err(Error::message)
}

/// The registry is the source of truth: users can also change it in Task Manager.
pub fn is_enabled(app: &AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}
