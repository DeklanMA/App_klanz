use std::sync::atomic::{AtomicIsize, Ordering};

use tauri::{AppHandle, Emitter, Manager};
use windows::Win32::Foundation::HWND;

use super::{native, Overlay};
use crate::search;

const SHOWN: &str = "spotlight:shown";

/// The window the user came from.
static PREVIOUS: AtomicIsize = AtomicIsize::new(0);

pub fn toggle(app: &AppHandle) {
    // Windows only lets the thread that owns the focus pass it on.
    let owned = app.clone();
    let _ = app.run_on_main_thread(move || toggle_now(&owned));
}

fn toggle_now(app: &AppHandle) {
    let Some(window) = app.get_webview_window(Overlay::Spotlight.label()) else {
        return;
    };
    if window.is_visible().unwrap_or(false) {
        hide(app);
        return;
    }
    search::refresh_if_stale(app);
    let _ = window.emit_to(Overlay::Spotlight.label(), SHOWN, ());
    if let Ok(hwnd) = window.hwnd() {
        PREVIOUS.store(native::foreground().0 as isize, Ordering::Relaxed);
        native::show_and_focus(hwnd);
    }
    let _ = window.set_focus();
}

/// Hides Spotlight and returns the focus. Left to itself, Windows gives it to
/// the next window in line, which can be its own invisible search panel.
pub fn hide(app: &AppHandle) {
    let Some(hwnd) = app
        .get_webview_window(Overlay::Spotlight.label())
        .and_then(|window| window.hwnd().ok())
    else {
        return;
    };
    if native::foreground() == hwnd {
        native::return_focus(HWND(PREVIOUS.load(Ordering::Relaxed) as *mut _));
    }
    native::set_visible(hwnd, false);
}
