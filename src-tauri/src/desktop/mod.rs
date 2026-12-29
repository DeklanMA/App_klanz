//! Running applications and the windows they own.

mod actions;
mod preview;
pub mod running;
pub mod spaces;
pub mod tabs;
mod watcher;

use serde::Serialize;
use tauri::{State, WebviewWindow};

pub use actions::show_window;
pub use preview::Previews;
pub use running::{app_windows, model_id_of, RunningApp};
pub use watcher::{wake, watch};

use crate::error::Result;
use crate::feed::Feed;

#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Desktop {
    pub apps: Vec<RunningApp>,
}

pub type DesktopFeed = Feed<Desktop>;

pub fn feed() -> DesktopFeed {
    Feed::new("desktop:changed", Desktop::default())
}

#[tauri::command]
pub fn desktop_get(feed: State<'_, DesktopFeed>) -> Desktop {
    feed.current()
}

/// Focuses the app, cycles its windows, or minimises its only one.
#[tauri::command(async)]
pub fn windows_activate(handles: Vec<isize>) {
    actions::activate(&handles);
}

#[tauri::command(async)]
pub fn windows_close(handles: Vec<isize>) {
    actions::close(&handles);
}

#[tauri::command(async)]
pub fn windows_describe(handles: Vec<isize>) -> Vec<preview::WindowDetails> {
    preview::describe(&handles)
}

/// Draws live previews over the calling window; an empty list removes them.
#[tauri::command(async)]
pub fn previews_show(
    window: WebviewWindow,
    previews: State<'_, Previews>,
    items: Vec<preview::Preview>,
) -> Result<()> {
    previews.show(&window, &items)
}

/// Runs a quick action: a built-in `klanz:` one or any shell target.
#[tauri::command(async)]
pub fn action_run(app: tauri::AppHandle, target: String) -> Result<()> {
    actions::run(&app, &target)
}
