//! Closes the dock's panel when the user clicks elsewhere or presses Escape.
//!
//! The dock never takes focus, so it hears of neither by itself. While a panel
//! is open, and only then, a thread watches for both.

use std::sync::atomic::{AtomicU32, Ordering};
use std::thread;
use std::time::Duration;

use tauri::{Emitter, WebviewWindow};
use windows::Win32::Foundation::{HWND, POINT};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, VIRTUAL_KEY, VK_ESCAPE, VK_LBUTTON, VK_RBUTTON,
};
use windows::Win32::UI::WindowsAndMessaging::{
    GetAncestor, GetCursorPos, WindowFromPoint, GA_ROOT,
};

use crate::error::Result;

const EVENT: &str = "panel:dismissed";
const INTERVAL: Duration = Duration::from_millis(25);

/// Identifies the current watch; older threads end when it changes.
static WATCH: AtomicU32 = AtomicU32::new(0);

pub fn watch(window: &WebviewWindow, active: bool) -> Result<()> {
    let current = WATCH.fetch_add(1, Ordering::Relaxed) + 1;
    if !active {
        return Ok(());
    }
    let window = window.clone();
    let handle = window.hwnd()?.0 as isize;
    thread::spawn(move || {
        // Whatever is still held down belongs to the click that opened it.
        let mut pressed = is_pressed();
        while WATCH.load(Ordering::Relaxed) == current {
            thread::sleep(INTERVAL);
            let next = is_pressed();
            let clicked_outside = next && !pressed && !is_over(handle);
            if clicked_outside || is_down(VK_ESCAPE) {
                let _ = window.emit_to(window.label(), EVENT, ());
                return;
            }
            pressed = next;
        }
    });
    Ok(())
}

fn is_pressed() -> bool {
    is_down(VK_LBUTTON) || is_down(VK_RBUTTON)
}

fn is_down(key: VIRTUAL_KEY) -> bool {
    // SAFETY: has no preconditions. The sign bit means "down right now".
    unsafe { GetAsyncKeyState(key.0.into()) < 0 }
}

/// Whether the pointer is on the window. Regions count: a click through the
/// window is a click elsewhere.
pub fn is_over(window: isize) -> bool {
    let mut cursor = POINT::default();
    // SAFETY: the pointer refers to a live local.
    unsafe {
        GetCursorPos(&mut cursor).is_ok()
            && GetAncestor(WindowFromPoint(cursor), GA_ROOT) == HWND(window as *mut _)
    }
}
