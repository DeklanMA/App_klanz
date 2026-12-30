//! Installed applications: discovery, icons and launching.

mod badge;
mod catalog;
pub mod icon;
pub mod launch;

use std::path::Path;
use std::sync::Arc;

use serde_json::json;
use tauri::{AppHandle, Manager, State};

pub use catalog::{find as find_app, App, Catalog};

use crate::error::Result;
use crate::settings::{self, model::PinnedApp};

/// Apps pinned on first run, when installed.
const DEFAULT_PINS: [&str; 7] = [
    catalog::EXPLORER_ID,
    "MSEdge",
    "Chrome",
    "Microsoft.VisualStudioCode",
    "Microsoft.WindowsTerminal_8wekyb3d8bbwe!App",
    "Microsoft.WindowsStore_8wekyb3d8bbwe!App",
    "windows.immersivecontrolpanel_cw5n1h2txyewy!microsoft.windows.immersivecontrolpanel",
];

pub fn pin_defaults(app: &AppHandle) -> Result<()> {
    let apps = app.state::<Catalog>().apps();
    let pinned: Vec<PinnedApp> = DEFAULT_PINS
        .iter()
        .filter_map(|id| apps.iter().find(|app| app.id.eq_ignore_ascii_case(id)))
        .map(|app| PinnedApp {
            id: app.id.clone(),
            name: app.name.clone(),
        })
        .collect();
    settings::update(app, &json!({ "dock": { "pinned": pinned } }))?;
    Ok(())
}

/// Renders every icon once in the background, so the launcher opens complete.
pub fn warm_icons(app: &AppHandle) {
    let icons = app.state::<icon::IconCache>();
    for app in app.state::<Catalog>().apps().iter() {
        // Entries without an icon get the UI's fallback.
        let _ = icons.get(&app.id, icon::Look::Badge);
    }
}

#[tauri::command(async)]
pub fn apps_list(catalog: State<'_, Catalog>) -> Arc<[App]> {
    catalog.apps()
}

#[tauri::command(async)]
pub fn item_open(id: String) -> Result<()> {
    launch::open(&id)
}

#[tauri::command(async)]
pub fn item_reveal(path: String) -> Result<()> {
    launch::reveal(Path::new(&path))
}
