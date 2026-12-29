use tauri::AppHandle;
use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};
use windows::Win32::System::Shutdown::LockWorkStation;
use windows::Win32::UI::Shell::{IShellDispatch4, Shell};
use windows::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, IsIconic, PostMessageW, SetForegroundWindow, ShowWindow, SW_MINIMIZE,
    SW_RESTORE, WM_CLOSE,
};

use crate::apps::launch;
use crate::error::Result;
use crate::overlay;
use crate::platform::{com::Apartment, input};

#[derive(Debug, PartialEq)]
enum Activation {
    Focus(isize),
    Minimize(isize),
}

fn choose(handles: &[isize], foreground: isize) -> Option<Activation> {
    match handles.iter().position(|&handle| handle == foreground) {
        Some(_) if handles.len() == 1 => Some(Activation::Minimize(foreground)),
        // Lists are ordered front to back, so the last one was used least recently.
        Some(_) => handles.last().copied().map(Activation::Focus),
        None => handles.first().copied().map(Activation::Focus),
    }
}

pub fn activate(handles: &[isize]) {
    // SAFETY: stale handles make these calls fail without side effects.
    unsafe {
        match choose(handles, GetForegroundWindow().0 as isize) {
            Some(Activation::Minimize(handle)) => {
                let _ = ShowWindow(hwnd(handle), SW_MINIMIZE);
            }
            Some(Activation::Focus(handle)) => show_window(handle),
            None => {}
        }
    }
}

pub fn show_window(handle: isize) {
    let window = hwnd(handle);
    input::claim_foreground_rights();
    // SAFETY: stale handles make these calls fail without side effects.
    unsafe {
        if IsIconic(window).as_bool() {
            let _ = ShowWindow(window, SW_RESTORE);
        }
        let _ = SetForegroundWindow(window);
    }
}

/// Asks windows to close, letting apps prompt about unsaved work.
pub fn close(handles: &[isize]) {
    for &handle in handles {
        // SAFETY: posting to a stale handle simply fails.
        let _ = unsafe { PostMessageW(Some(hwnd(handle)), WM_CLOSE, WPARAM(0), LPARAM(0)) };
    }
}

pub fn run(app: &AppHandle, target: &str) -> Result<()> {
    match target {
        "klanz:spotlight" => overlay::spotlight::toggle(app),
        "klanz:settings" => overlay::open_settings(app),
        "klanz:desktop" => toggle_desktop()?,
        // SAFETY: takes no arguments and has no preconditions.
        "klanz:quit" => app.exit(0),
        "klanz:lock" => unsafe { LockWorkStation()? },
        _ => launch::execute(target)?,
    }
    Ok(())
}

/// Minimises everything, or brings it back.
fn toggle_desktop() -> Result<()> {
    let _apartment = Apartment::enter();
    // SAFETY: COM is initialised for the duration of the calls.
    unsafe {
        let shell: IShellDispatch4 = CoCreateInstance(&Shell, None, CLSCTX_ALL)?;
        Ok(shell.ToggleDesktop()?)
    }
}

fn hwnd(handle: isize) -> HWND {
    HWND(handle as *mut _)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn picks_the_right_window() {
        assert_eq!(choose(&[1, 2], 9), Some(Activation::Focus(1)));
        assert_eq!(choose(&[1], 1), Some(Activation::Minimize(1)));
        assert_eq!(choose(&[1, 2, 3], 1), Some(Activation::Focus(3)));
        assert_eq!(choose(&[], 1), None);
    }
}
