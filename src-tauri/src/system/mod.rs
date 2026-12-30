//! Hardware metrics and machine details.

mod info;
mod metrics;
mod monitor;
pub mod power;
pub mod processes;
pub mod volume;

use tauri::{State, WebviewWindow};

pub use monitor::Monitor;

/// Sampling runs only while at least one window is subscribed.
#[tauri::command]
pub fn metrics_subscribe(window: WebviewWindow, monitor: State<'_, Monitor>, active: bool) {
    monitor.set_subscribed(window.label(), active);
}

#[tauri::command(async)]
pub fn system_info() -> info::SystemInfo {
    info::read()
}
