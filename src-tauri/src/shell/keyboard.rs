//! The one low-level keyboard hook, shared by everything that needs it. Keys
//! nobody is interested in pass through, and none are recorded.

use std::sync::Once;
use std::thread;

use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows::Win32::UI::Input::KeyboardAndMouse::VIRTUAL_KEY;
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, GetMessageW, SetWindowsHookExW, HC_ACTION, KBDLLHOOKSTRUCT, LLKHF_INJECTED,
    MSG, WH_KEYBOARD_LL, WM_KEYDOWN, WM_SYSKEYDOWN,
};

use super::{start_key, volume_keys};
use crate::platform::input;

pub struct Key {
    pub code: VIRTUAL_KEY,
    pub pressed: bool,
    /// Sent by a program rather than a keyboard.
    pub injected: bool,
    /// Milliseconds since Windows started.
    pub time: u32,
}

/// Safe to call again; the hook is only installed once.
pub fn install() {
    static INSTALLED: Once = Once::new();
    INSTALLED.call_once(|| {
        thread::spawn(listen);
    });
}

fn listen() {
    // SAFETY: the callback is a plain function, and low-level hooks require
    // the message loop that runs on this same thread.
    unsafe {
        if let Err(error) = SetWindowsHookExW(WH_KEYBOARD_LL, Some(on_key), None, 0) {
            eprintln!("keyboard: cannot be followed: {error}");
            return;
        }
        let mut message = MSG::default();
        while GetMessageW(&mut message, None, 0, 0).as_bool() {}
    }
}

unsafe extern "system" fn on_key(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 {
        // SAFETY: for HC_ACTION, `lparam` points to this structure.
        let event = unsafe { &*(lparam.0 as *const KBDLLHOOKSTRUCT) };
        let key = Key {
            code: VIRTUAL_KEY(event.vkCode as u16),
            pressed: matches!(wparam.0 as u32, WM_KEYDOWN | WM_SYSKEYDOWN),
            injected: event.flags.contains(LLKHF_INJECTED),
            time: event.time,
        };
        let ours = event.dwExtraInfo == input::SIGNATURE;
        if !ours && (volume_keys::handle(&key) || start_key::handle(&key)) {
            return LRESULT(1);
        }
    }
    unsafe { CallNextHookEx(None, code, wparam, lparam) }
}
