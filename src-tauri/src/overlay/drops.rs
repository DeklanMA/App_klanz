//! Files dropped on an overlay.
//!
//! Tauri registers its drop target on every window inside the webview, but
//! WebView2 later removes the one from the window that is actually under the
//! pointer. Drags are then refused, so the target is put back once the page
//! has loaded.

use tauri::WebviewWindow;
use windows::core::{w, Interface, BOOL, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM};
use windows::Win32::System::Ole::{IDropTarget, RegisterDragDrop};
use windows::Win32::UI::WindowsAndMessaging::{EnumChildWindows, GetClassNameW, GetPropW};

/// Belongs to this process and keeps its drop target.
const HOST_CLASS: &str = "Chrome_WidgetWin_0";
/// Belongs to the browser process and loses it.
const INPUT_CLASS: &str = "Chrome_WidgetWin_1";
/// Where OLE keeps the target of a window.
const TARGET: PCWSTR = w!("OleDropTargetInterface");

#[derive(Default)]
struct Found {
    host: Option<HWND>,
    input: Option<HWND>,
}

/// Must run on the thread that owns the window.
pub fn restore(window: &WebviewWindow) {
    let Ok(hwnd) = window.hwnd() else { return };
    let mut found = Found::default();
    // SAFETY: `found` outlives the enumeration, which is synchronous. The host
    // window belongs to this process, so its property is a live interface
    // pointer that OLE holds a reference to.
    unsafe {
        let _ = EnumChildWindows(Some(hwnd), Some(collect), LPARAM(&raw mut found as isize));
        let (Some(host), Some(input)) = (found.host, found.input) else {
            return;
        };
        if !GetPropW(input, TARGET).is_invalid() {
            return;
        }
        let raw = GetPropW(host, TARGET).0;
        let Some(target) = IDropTarget::from_raw_borrowed(&raw) else {
            return;
        };
        if let Err(error) = RegisterDragDrop(input, target) {
            eprintln!("overlay: {} takes no drops: {error}", window.label());
        }
    }
}

unsafe extern "system" fn collect(child: HWND, found: LPARAM) -> BOOL {
    // SAFETY: `restore` passes a valid pointer and waits for the enumeration.
    let found = unsafe { &mut *(found.0 as *mut Found) };
    let mut name = [0u16; 64];
    // SAFETY: the buffer length is part of the slice.
    let length = unsafe { GetClassNameW(child, &mut name) };
    match String::from_utf16_lossy(&name[..length.max(0) as usize]).as_str() {
        HOST_CLASS => found.host = Some(child),
        INPUT_CLASS => found.input = Some(child),
        _ => {}
    }
    true.into()
}
