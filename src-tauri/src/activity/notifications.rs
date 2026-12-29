//! Mirrors incoming Windows notifications. Content stays on this machine.

use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_notification::NotificationExt;
use windows::UI::Notifications::Management::{
    UserNotificationListener, UserNotificationListenerAccessStatus as Access,
};
use windows::UI::Notifications::{KnownNotificationBindings, NotificationKinds, UserNotification};

use crate::error::{Error, Result};
use crate::feed::Feed;
use crate::settings;

/// Windows only pushes changes to packaged apps, so this has to poll.
const INTERVAL: Duration = Duration::from_secs(3);
const DISABLED_INTERVAL: Duration = Duration::from_secs(10);
/// Offset between the Windows epoch (1601) and the Unix epoch, in 100 ns ticks.
const UNIX_EPOCH_TICKS: i64 = 116_444_736_000_000_000;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Notification {
    pub id: u32,
    pub app: String,
    /// Identifies the app in the catalogue, when it is known.
    pub app_id: String,
    pub title: String,
    pub body: String,
    /// Unix time in milliseconds.
    pub at: i64,
}

/// Newest first.
pub type NotificationFeed = Feed<Vec<Notification>>;

pub fn feed() -> NotificationFeed {
    Feed::new("notifications:changed", Vec::new())
}

pub fn start(app: AppHandle) {
    thread::spawn(move || loop {
        let settings = settings::current(&app);
        let wanted = settings.dock.enabled
            || (settings.island.enabled && settings.island.show_notifications);
        if wanted && is_allowed() {
            refresh(&app);
            thread::sleep(INTERVAL);
        } else {
            thread::sleep(DISABLED_INTERVAL);
        }
    });
}

fn refresh(app: &AppHandle) {
    if let Ok(mut current) = read() {
        current.sort_by_key(|item| std::cmp::Reverse(item.at));
        app.state::<NotificationFeed>().publish(app, current);
    }
}

fn is_allowed() -> bool {
    UserNotificationListener::Current()
        .and_then(|listener| listener.RequestAccessAsync()?.join())
        .is_ok_and(|access| access == Access::Allowed)
}

fn read() -> Result<Vec<Notification>> {
    let listener = UserNotificationListener::Current()?;
    let items = listener
        .GetNotificationsAsync(NotificationKinds::Toast)?
        .join()?;
    Ok(items
        .into_iter()
        .filter_map(|item| describe(&item).ok())
        .collect())
}

fn describe(item: &UserNotification) -> Result<Notification> {
    let visual = item.Notification()?.Visual()?;
    let binding = visual.GetBinding(&KnownNotificationBindings::ToastGeneric()?)?;
    let mut lines = binding
        .GetTextElements()?
        .into_iter()
        .filter_map(|line| Some(line.Text().ok()?.to_string()));
    Ok(Notification {
        id: item.Id()?,
        app: item
            .AppInfo()
            .and_then(|info| info.DisplayInfo()?.DisplayName())
            .map(|name| name.to_string())
            .unwrap_or_default(),
        app_id: item
            .AppInfo()
            .and_then(|info| info.AppUserModelId())
            .map(|id| id.to_string())
            .unwrap_or_default(),
        at: (item.CreationTime()?.UniversalTime - UNIX_EPOCH_TICKS) / 10_000,
        title: lines.next().unwrap_or_default(),
        body: lines.collect::<Vec<_>>().join(" "),
    })
}

#[tauri::command]
pub fn notifications_get(feed: State<'_, NotificationFeed>) -> Vec<Notification> {
    feed.current()
}

/// Also removes it from the Windows notification centre.
#[tauri::command(async)]
pub fn notification_dismiss(app: AppHandle, id: u32) -> Result<()> {
    UserNotificationListener::Current()?.RemoveNotification(id)?;
    refresh(&app);
    Ok(())
}

#[tauri::command(async)]
pub fn notifications_clear(app: AppHandle) -> Result<()> {
    UserNotificationListener::Current()?.ClearNotifications()?;
    refresh(&app);
    Ok(())
}

#[tauri::command(async)]
pub fn notifications_allowed() -> bool {
    is_allowed()
}

#[tauri::command(async)]
pub fn notification_test(app: AppHandle) -> Result<()> {
    app.notification()
        .builder()
        .title("Klanz")
        .body("Notifications are working.")
        .show()
        .map_err(Error::message)
}
