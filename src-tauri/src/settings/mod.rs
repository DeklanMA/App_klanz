pub mod model;
mod store;
mod validate;

use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager, State};

pub use model::Settings;
pub use store::SettingsStore;

use crate::error::Result;
use crate::{clipboard, overlay, shell, shortcuts, startup};

const CHANGED: &str = "settings:changed";

/// Shorthand for reading the current settings from anywhere with a handle.
pub fn current(app: &AppHandle) -> Settings {
    app.state::<SettingsStore>().get()
}

/// Persists a patch, tells every window, then applies its side effects.
pub fn update(app: &AppHandle, patch: &Value) -> Result<Settings> {
    let (previous, next) = app.state::<SettingsStore>().patch(patch)?;
    if previous == next {
        return Ok(next);
    }
    app.emit(CHANGED, &next)?;

    if previous.general.launch_at_startup != next.general.launch_at_startup {
        startup::apply(app, next.general.launch_at_startup)?;
    }
    if previous.spotlight.shortcut != next.spotlight.shortcut {
        shortcuts::apply(app, &next.spotlight.shortcut);
    }
    shell::apply(app, &next);
    clipboard::apply(app, &next.clipboard);
    overlay::sync(app)?;
    Ok(next)
}

#[tauri::command]
pub fn settings_get(store: State<'_, SettingsStore>) -> Settings {
    store.get()
}

#[tauri::command(async)]
pub fn settings_update(app: AppHandle, patch: Value) -> Result<Settings> {
    update(&app, &patch)
}

/// Saves a copy to the Downloads folder and shows it there.
#[tauri::command(async)]
pub fn settings_export(app: AppHandle, store: State<'_, SettingsStore>) -> Result<()> {
    let path = app.path().download_dir()?.join("klanz-settings.json");
    std::fs::write(&path, serde_json::to_vec_pretty(&store.get())?)?;
    crate::apps::launch::reveal(&path)
}
