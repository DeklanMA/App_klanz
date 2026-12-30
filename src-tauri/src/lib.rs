//! Klanz: a modern desktop layer for Windows.
//!
//! Rust owns system integration, state and windows; the web UI only renders.

mod activity;
mod apps;
mod assets;
mod calendar;
mod clipboard;
mod controls;
mod desktop;
mod error;
mod feed;
mod files;
mod overlay;
mod platform;
mod search;
mod settings;
mod shell;
mod shortcuts;
mod startup;
mod system;
mod tray;
mod wallpaper;

use std::path::PathBuf;

use serde_json::json;
use tauri::{AppHandle, DeviceEventFilter, Manager, RunEvent};
use tauri_plugin_autostart::MacosLauncher;

use error::Result;
use settings::SettingsStore;
use shell::taskbar::Taskbar;

/// Points the app at another settings folder, for development and testing.
const CONFIG_DIR_VARIABLE: &str = "KLANZ_CONFIG_DIR";

pub fn run() {
    if shell::taskbar::run_guard() {
        return;
    }
    tauri::Builder::default()
        // Listening for raw key events would keep Windows from calling our
        // own keyboard hook while one of our windows is focused.
        .device_event_filter(DeviceEventFilter::Always)
        // Must come first so a second launch exits before doing any work.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            overlay::open_settings(app);
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .register_asynchronous_uri_scheme_protocol(assets::SCHEME, assets::handle)
        .manage(overlay::Stage::default())
        .manage(shortcuts::ShortcutError::default())
        .manage(apps::Catalog::default())
        .manage(apps::icon::IconCache::default())
        .manage(search::FileIndex::default())
        .manage(system::Monitor::default())
        .manage(wallpaper::WallpaperCache::default())
        .manage(wallpaper::feed())
        .manage(desktop::feed())
        .manage(overlay::visibility::feed())
        .manage(clipboard::History::default())
        .manage(clipboard::feed())
        .manage(calendar::Cache::default())
        .manage(desktop::Previews::default())
        .manage(system::volume::feed())
        .manage(shell::tray_icons::Registrations::default())
        .manage(activity::notifications::feed())
        .manage(activity::media::feed())
        .manage(activity::media::Artwork::default())
        .manage(activity::downloads::feed())
        .setup(|app| Ok(setup(app.handle())?))
        .invoke_handler(tauri::generate_handler![
            activity::downloads::downloads_get,
            activity::media::media_control,
            activity::media::media_get,
            activity::notifications::notification_dismiss,
            activity::notifications::notification_test,
            activity::notifications::notifications_clear,
            activity::notifications::notifications_get,
            activity::notifications::notifications_allowed,
            apps::apps_list,
            apps::item_open,
            apps::item_reveal,
            calendar::calendar_fetch,
            clipboard::clipboard_clear,
            clipboard::clipboard_copy,
            clipboard::clipboard_get,
            clipboard::clipboard_pin,
            clipboard::clipboard_remove,
            controls::audio::mixer_get,
            controls::audio::mixer_set,
            controls::audio::output_select,
            controls::brightness_get,
            controls::brightness_set,
            controls::controls_get,
            controls::controls_set,
            controls::wifi::wifi_connect,
            controls::wifi::wifi_disconnect,
            controls::wifi::wifi_get,
            desktop::action_run,
            desktop::desktop_get,
            desktop::spaces::space_close,
            desktop::spaces::space_create,
            desktop::spaces::space_switch,
            desktop::spaces::spaces_get,
            desktop::spaces::task_view,
            desktop::windows_activate,
            desktop::windows_close,
            desktop::windows_describe,
            desktop::previews_show,
            files::files_drag,
            files::images_convert,
            overlay::displays::displays_get,
            overlay::overlay_set_focusable,
            overlay::overlay_set_region,
            overlay::panel_watch,
            overlay::overlay_pointer,
            overlay::settings_open,
            overlay::spotlight_hide,
            overlay::visibility::tucked_get,
            search::search,
            settings::settings_export,
            settings::settings_get,
            settings::settings_update,
            shell::tray_icons::tray_click,
            shell::tray_icons::tray_get,
            shortcuts::shortcut_error,
            system::power::power_run,
            system::metrics_subscribe,
            system::processes::programs_get,
            system::system_info,
            system::volume::volume_get,
            system::volume::volume_nudge,
            system::volume::volume_set,
            wallpaper::wallpaper_get,
        ])
        .build(tauri::generate_context!())
        .expect("Klanz could not start")
        .run(|_, event| {
            // Closing the settings window must not end the desktop layer.
            if let RunEvent::ExitRequested {
                api, code: None, ..
            } = event
            {
                api.prevent_exit();
            }
        });
}

fn setup(app: &AppHandle) -> Result<()> {
    let folder = match std::env::var_os(CONFIG_DIR_VARIABLE) {
        Some(folder) => PathBuf::from(folder),
        None => app.path().app_config_dir()?,
    };
    let (store, first_run) = SettingsStore::open(folder.join("settings.json"));
    store.patch(&json!({ "general": { "launchAtStartup": startup::is_enabled(app) } }))?;
    let settings = store.get();
    app.manage(store);
    let taskbar = Taskbar::new(&folder);
    if !settings.dock.enabled || settings.dock.taskbar == settings::model::TaskbarMode::Normal {
        taskbar.recover();
    }
    app.manage(taskbar);
    app.state::<clipboard::History>().open(&folder);

    tray::create(app)?;
    shortcuts::apply(app, &settings.spotlight.shortcut);
    overlay::sync(app)?;
    shell::apply(app, &settings);
    clipboard::apply(app, &settings.clipboard);
    app.state::<system::Monitor>().start(app.clone());
    activity::start(app);

    // Listing applications takes a moment; the UI is already up by then.
    let app = app.clone();
    std::thread::spawn(move || {
        if let Err(error) = app.state::<apps::Catalog>().refresh() {
            eprintln!("apps: could not list applications: {error}");
        }
        if first_run {
            if let Err(error) = apps::pin_defaults(&app) {
                eprintln!("apps: could not pin the default applications: {error}");
            }
        }
        desktop::watch(app.clone());
        search::refresh_if_stale(&app);
        apps::warm_icons(&app);
    });
    Ok(())
}
