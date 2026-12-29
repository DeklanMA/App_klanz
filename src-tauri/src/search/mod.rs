//! Spotlight: one query over installed applications and the user's files.

mod files;
mod score;

use std::path::PathBuf;

use serde::Serialize;
use tauri::{AppHandle, Manager, State};

pub use files::FileIndex;

use crate::apps::Catalog;
use crate::settings;
use score::score;

const MAX_APPS: usize = 6;
const MAX_FILES: usize = 12;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum HitKind {
    App,
    File,
    Folder,
}

#[derive(Debug, Clone, Serialize)]
pub struct Hit {
    pub kind: HitKind,
    /// What `item_open` expects.
    pub id: String,
    pub name: String,
    pub detail: String,
}

/// Rebuilds stale data in the background; searches use the old data meanwhile.
pub fn refresh_if_stale(app: &AppHandle) {
    let index = app.state::<FileIndex>();
    if !index.begin_refresh() {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        if let Err(error) = app.state::<Catalog>().refresh() {
            eprintln!("search: could not list applications: {error}");
        }
        let settings = settings::current(&app).spotlight;
        let roots = if settings.search_files {
            roots(&app, &settings.extra_folders)
        } else {
            Vec::new()
        };
        app.state::<FileIndex>().rebuild(&roots);
    });
}

fn roots(app: &AppHandle, extra: &[String]) -> Vec<PathBuf> {
    let path = app.path();
    [
        path.desktop_dir(),
        path.document_dir(),
        path.download_dir(),
        path.picture_dir(),
        path.video_dir(),
        path.audio_dir(),
    ]
    .into_iter()
    .flatten()
    .chain(extra.iter().map(PathBuf::from))
    .collect()
}

#[tauri::command(async)]
pub fn search(
    app: AppHandle,
    catalog: State<'_, Catalog>,
    index: State<'_, FileIndex>,
    query: String,
) -> Vec<Hit> {
    let query = query.trim().to_lowercase();
    if query.is_empty() {
        return Vec::new();
    }
    let mut apps: Vec<_> = catalog
        .apps()
        .iter()
        .filter_map(|app| Some((score(&query, &app.name)?, app.clone())))
        .collect();
    apps.sort_by_key(|(score, app)| (std::cmp::Reverse(*score), app.name.len()));

    let mut hits: Vec<Hit> = apps
        .into_iter()
        .take(MAX_APPS)
        .map(|(_, app)| Hit {
            kind: HitKind::App,
            id: app.id,
            name: app.name,
            detail: String::new(),
        })
        .collect();
    if settings::current(&app).spotlight.search_files {
        hits.extend(index.search(&query, MAX_FILES));
    }
    hits
}
