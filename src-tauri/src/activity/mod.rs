//! Live activity shown by the Dynamic Island.

pub mod downloads;
pub mod media;
pub mod notifications;

use tauri::AppHandle;

pub fn start(app: &AppHandle) {
    media::start(app.clone());
    downloads::start(app.clone());
    notifications::start(app.clone());
}
