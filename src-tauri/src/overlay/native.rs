//! Window behaviour Tauri has no API for.

use serde::Deserialize;
use tauri::WebviewWindow;
use windows::core::w;
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::Graphics::Gdi::{
    CombineRgn, CreateRectRgn, DeleteObject, SetWindowRgn, RGN_OR,
};
use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
use windows::Win32::UI::WindowsAndMessaging::{
    FindWindowW, GetForegroundWindow, GetShellWindow, GetWindowLongPtrW, IsIconic, IsWindowVisible,
    SetForegroundWindow, SetWindowLongPtrW, SetWindowPos, ShowWindow, GWLP_HWNDPARENT, GWL_EXSTYLE,
    GWL_STYLE, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SW_HIDE,
    SW_SHOW, SW_SHOWNA, WM_NCACTIVATE, WM_NCPAINT, WS_CAPTION, WS_EX_APPWINDOW, WS_EX_NOACTIVATE,
    WS_EX_TOOLWINDOW, WS_EX_WINDOWEDGE, WS_MAXIMIZEBOX, WS_MINIMIZEBOX, WS_POPUP, WS_SYSMENU,
    WS_THICKFRAME,
};

use crate::error::Result;
use crate::platform::input;

#[derive(Debug, Clone, Copy, Deserialize)]
pub struct HitRect {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

/// Limits the window to the given areas (logical pixels). Everything outside
/// them neither paints nor receives input, so the desktop stays usable
/// underneath without polling the cursor. `None` claims the full window.
pub fn set_hit_region(window: &WebviewWindow, rects: Option<&[HitRect]>) -> Result<()> {
    let hwnd = window.hwnd()?;
    let scale = window.scale_factor()?;
    // Removing the region would bring the system frame back, so the full
    // window is a region too.
    let full = [HitRect {
        x: 0.0,
        y: 0.0,
        width: f64::from(i16::MAX) / scale,
        height: f64::from(i16::MAX) / scale,
    }];
    let rects = rects.unwrap_or(&full);
    // SAFETY: the system takes ownership of `region` once SetWindowRgn
    // succeeds; every temporary region is deleted here.
    unsafe {
        let region = CreateRectRgn(0, 0, 0, 0);
        for rect in rects {
            let part = CreateRectRgn(
                (rect.x * scale).floor() as i32,
                (rect.y * scale).floor() as i32,
                ((rect.x + rect.width) * scale).ceil() as i32,
                ((rect.y + rect.height) * scale).ceil() as i32,
            );
            CombineRgn(Some(region), Some(region), Some(part), RGN_OR);
            let _ = DeleteObject(part.into());
        }
        if SetWindowRgn(hwnd, Some(region), true) == 0 {
            let _ = DeleteObject(region.into());
        }
    }
    Ok(())
}

/// Turns the window into a bare surface that Alt+Tab ignores.
///
/// Undecorated Tauri windows keep the caption style and merely hide it. Once a
/// window has a region, Windows stops composing its frame and paints that
/// caption in the classic style instead, so the style itself has to go.
pub fn make_overlay(hwnd: HWND) {
    let frame = WS_CAPTION | WS_THICKFRAME | WS_SYSMENU | WS_MINIMIZEBOX | WS_MAXIMIZEBOX;
    // SAFETY: plain style updates on a window we own.
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
        let style = (style & !(frame.0 as isize)) | WS_POPUP.0 as isize;
        SetWindowLongPtrW(hwnd, GWL_STYLE, style);

        let extended = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let extended = (extended | WS_EX_TOOLWINDOW.0 as isize)
            & !(WS_EX_APPWINDOW.0 as isize | WS_EX_WINDOWEDGE.0 as isize);
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, extended);

        // Cached frame metrics are only dropped when asked to.
        let _ = SetWindowPos(
            hwnd,
            None,
            0,
            0,
            0,
            0,
            SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
        );
    }
}

/// Keeps Windows from painting a title bar whenever the window is activated,
/// which it does even without the caption style. Must run on the thread that
/// owns the window.
pub fn suppress_frame_painting(hwnd: HWND) {
    unsafe extern "system" fn intercept(
        hwnd: HWND,
        message: u32,
        wparam: WPARAM,
        lparam: LPARAM,
        _id: usize,
        _data: usize,
    ) -> LRESULT {
        match message {
            WM_NCPAINT => LRESULT(0),
            // Documented way to process the activation without repainting.
            WM_NCACTIVATE => unsafe { DefSubclassProc(hwnd, message, wparam, LPARAM(-1)) },
            _ => unsafe { DefSubclassProc(hwnd, message, wparam, lparam) },
        }
    }
    // SAFETY: `intercept` is a plain function without captured state, and
    // Windows drops the registration together with the window.
    let installed = unsafe { SetWindowSubclass(hwnd, Some(intercept), 1, 0) };
    if !installed.as_bool() {
        eprintln!("overlay: could not suppress the window frame");
    }
}

/// Makes the desktop own the window, so "Show desktop" does not hide it.
pub fn attach_to_desktop(hwnd: HWND) {
    // SAFETY: changes the owner of a window we own to a valid handle.
    unsafe {
        if let Ok(desktop) = FindWindowW(w!("Progman"), None) {
            SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, desktop.0 as isize);
        }
    }
}

/// Shows or hides without ever taking focus from the user's application.
pub fn set_visible(hwnd: HWND, visible: bool) {
    // SAFETY: harmless on any window handle.
    unsafe {
        let _ = ShowWindow(hwnd, if visible { SW_SHOWNA } else { SW_HIDE });
    }
}

pub fn show_and_focus(hwnd: HWND) {
    input::claim_foreground_rights();
    // SAFETY: harmless on any window handle.
    unsafe {
        let _ = ShowWindow(hwnd, SW_SHOW);
        let _ = SetForegroundWindow(hwnd);
    }
}

pub fn foreground() -> HWND {
    // SAFETY: takes no arguments.
    unsafe { GetForegroundWindow() }
}

/// Focuses the window if the user can still see it, or else the desktop.
pub fn return_focus(window: HWND) {
    input::claim_foreground_rights();
    // SAFETY: harmless on any window handle, including stale ones.
    unsafe {
        let usable = IsWindowVisible(window).as_bool() && !IsIconic(window).as_bool();
        let target = if usable { window } else { GetShellWindow() };
        let _ = SetForegroundWindow(target);
    }
}

/// Lets the window take keyboard focus, for as long as it has a text field in
/// use. Otherwise clicking an overlay must not disturb the active window.
pub fn set_focusable(hwnd: HWND, focusable: bool) {
    // SAFETY: plain style update on a window we own.
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let flag = WS_EX_NOACTIVATE.0 as isize;
        let style = if focusable {
            style & !flag
        } else {
            style | flag
        };
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, style);
        if focusable {
            input::claim_foreground_rights();
            let _ = SetForegroundWindow(hwnd);
        }
    }
}

pub fn is_visible(hwnd: HWND) -> bool {
    // SAFETY: harmless on any window handle.
    unsafe { IsWindowVisible(hwnd).as_bool() }
}
