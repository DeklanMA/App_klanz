//! The global Spotlight shortcut.

use std::sync::{Mutex, PoisonError};

use tauri::{AppHandle, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_notification::NotificationExt;

use crate::overlay;

/// Why the shortcut could not be registered, if it could not.
#[derive(Default)]
pub struct ShortcutError(Mutex<Option<String>>);

/// Replaces the registered shortcut. A conflict with another application is
/// reported to the user rather than treated as fatal.
pub fn apply(app: &AppHandle, shortcut: &str) {
    let manager = app.global_shortcut();
    let _ = manager.unregister_all();
    let error = manager
        .on_shortcut(shortcut, |app, _, event| {
            if event.state == ShortcutState::Pressed {
                overlay::spotlight::toggle(app);
            }
        })
        .err()
        .map(|error| error.to_string());

    if error.is_some() {
        let _ = app
            .notification()
            .builder()
            .title("Spotlight shortcut unavailable")
            .body(format!(
                "{shortcut} is used by another app. Choose a different one in Klanz settings."
            ))
            .show();
    }
    *app.state::<ShortcutError>()
        .0
        .lock()
        .unwrap_or_else(PoisonError::into_inner) = error;
}

#[tauri::command]
pub fn shortcut_error(state: State<'_, ShortcutError>) -> Option<String> {
    state
        .0
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .clone()
}
