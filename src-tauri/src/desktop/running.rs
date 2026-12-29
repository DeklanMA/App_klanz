use std::path::PathBuf;

use serde::Serialize;
use windows::core::{BOOL, PWSTR};
use windows::Win32::Foundation::{CloseHandle, HANDLE, HWND, LPARAM, RECT};
use windows::Win32::Graphics::Dwm::{
    DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS,
};
use windows::Win32::Graphics::Gdi::{
    GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTOPRIMARY,
};
use windows::Win32::Storage::EnhancedStorage::PKEY_AppUserModel_ID;
use windows::Win32::Storage::Packaging::Appx::GetApplicationUserModelId;
use windows::Win32::System::Com::StructuredStorage::PropVariantToStringAlloc;
use windows::Win32::System::Threading::{
    GetCurrentProcessId, OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
    PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::Shell::PropertiesSystem::{IPropertyStore, SHGetPropertyStoreForWindow};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetClassNameW, GetForegroundWindow, GetWindow, GetWindowLongPtrW, GetWindowRect,
    GetWindowTextLengthW, GetWindowThreadProcessId, IsIconic, IsWindowVisible, GWL_EXSTYLE,
    GWL_STYLE, GW_OWNER, WS_CAPTION, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW,
};

use crate::apps::{find_app, App};
use crate::platform::text;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct RunningApp {
    pub id: String,
    pub name: String,
    /// Window handles, front to back.
    pub windows: Vec<isize>,
}

/// Groups the windows a user would see in Alt+Tab by application.
/// Expects COM to be initialised on the calling thread.
pub fn running_apps(catalog: &[App]) -> Vec<RunningApp> {
    let mut running: Vec<RunningApp> = Vec::new();
    for window in app_windows() {
        let Some((id, name)) = identify(window, catalog) else {
            continue;
        };
        let handle = window.0 as isize;
        match running.iter_mut().find(|app| app.id == id) {
            Some(app) => app.windows.push(handle),
            None => running.push(RunningApp {
                id,
                name,
                windows: vec![handle],
            }),
        }
    }
    running
}

/// Windows a user would see in Alt+Tab, front to back.
pub fn app_windows() -> Vec<HWND> {
    unsafe extern "system" fn collect(window: HWND, found: LPARAM) -> BOOL {
        // SAFETY: `found` is the vector passed to EnumWindows below, which
        // returns before the vector goes out of scope.
        let found = unsafe { &mut *(found.0 as *mut Vec<HWND>) };
        if unsafe { is_app_window(window) } {
            found.push(window);
        }
        true.into()
    }

    let mut found = Vec::new();
    // SAFETY: see `collect`.
    let _ = unsafe { EnumWindows(Some(collect), LPARAM(&raw mut found as isize)) };
    found
}

unsafe fn is_app_window(window: HWND) -> bool {
    if !IsWindowVisible(window).as_bool() || GetWindowTextLengthW(window) == 0 {
        return false;
    }
    let style = GetWindowLongPtrW(window, GWL_EXSTYLE) as u32;
    if style & WS_EX_TOOLWINDOW.0 != 0 {
        return false;
    }
    let owned = GetWindow(window, GW_OWNER).is_ok_and(|owner| !owner.is_invalid());
    if owned && style & WS_EX_APPWINDOW.0 == 0 {
        return false;
    }
    !is_cloaked(window) && process_id(window) != GetCurrentProcessId()
}

/// Suspended store apps and windows on other virtual desktops are "visible"
/// but cloaked by the compositor.
unsafe fn is_cloaked(window: HWND) -> bool {
    let mut cloaked = 0u32;
    let size = size_of::<u32>() as u32;
    DwmGetWindowAttribute(window, DWMWA_CLOAKED, (&raw mut cloaked).cast(), size).is_ok()
        && cloaked != 0
}

unsafe fn process_id(window: HWND) -> u32 {
    let mut id = 0;
    GetWindowThreadProcessId(window, Some(&mut id));
    id
}

fn identify(window: HWND, catalog: &[App]) -> Option<(String, String)> {
    // SAFETY: the window handle was just enumerated; failures become `None`.
    let (model_id, exe) = unsafe {
        let process = Process::open(process_id(window));
        let model_id = window_model_id(window)
            .or_else(|| process.as_ref().and_then(|process| process.model_id()));
        (model_id, process.and_then(|process| process.path()))
    };
    if let Some(app) = find_app(catalog, model_id.as_deref(), exe.as_deref()) {
        return Some((app.id.clone(), app.name.clone()));
    }
    let exe = exe?;
    let name = exe.file_stem()?.to_string_lossy().into_owned();
    Some((exe.to_string_lossy().into_owned(), name))
}

unsafe fn window_model_id(window: HWND) -> Option<String> {
    let store: IPropertyStore = SHGetPropertyStoreForWindow(window).ok()?;
    let value = store.GetValue(&PKEY_AppUserModel_ID).ok()?;
    text::take_shell_string(PropVariantToStringAlloc(&value).ok()?)
}

/// The identifier of a packaged application.
pub fn model_id_of(process: u32) -> Option<String> {
    // SAFETY: the process handle is valid while it is being asked.
    unsafe { Process::open(process)?.model_id() }
}

struct Process(HANDLE);

impl Process {
    unsafe fn open(id: u32) -> Option<Self> {
        OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, id)
            .ok()
            .map(Self)
    }

    unsafe fn path(&self) -> Option<PathBuf> {
        let mut buffer = [0u16; 1024];
        let mut length = buffer.len() as u32;
        let output = PWSTR(buffer.as_mut_ptr());
        QueryFullProcessImageNameW(self.0, PROCESS_NAME_WIN32, output, &mut length).ok()?;
        Some(PathBuf::from(text::from_wide(&buffer)))
    }

    /// Only packaged applications have one.
    unsafe fn model_id(&self) -> Option<String> {
        let mut buffer = [0u16; 256];
        let mut length = buffer.len() as u32;
        GetApplicationUserModelId(self.0, &mut length, Some(PWSTR(buffer.as_mut_ptr())))
            .is_ok()
            .then(|| text::from_wide(&buffer))
    }
}

impl Drop for Process {
    fn drop(&mut self) {
        // SAFETY: the handle came from OpenProcess and is closed once.
        let _ = unsafe { CloseHandle(self.0) };
    }
}

/// The window in front, unless it is ours or part of the shell.
pub fn foreground_window() -> Option<HWND> {
    // SAFETY: harmless on any window handle.
    unsafe {
        let window = GetForegroundWindow();
        (!window.is_invalid()
            && process_id(window) != GetCurrentProcessId()
            && !is_shell_window(window))
        .then_some(window)
    }
}

/// Identifier of the application a window belongs to, as in `RunningApp`.
pub fn app_id(window: HWND, catalog: &[App]) -> Option<String> {
    identify(window, catalog).map(|(id, _)| id)
}

pub fn executable(window: HWND) -> Option<PathBuf> {
    // SAFETY: failures become `None`.
    unsafe { Process::open(process_id(window))?.path() }
}

/// What the user sees of a window, without its invisible resize borders.
pub fn visible_bounds(window: HWND) -> Option<RECT> {
    let mut bounds = RECT::default();
    let size = size_of::<RECT>() as u32;
    // SAFETY: the pointer refers to a live local of the given size.
    unsafe {
        if IsIconic(window).as_bool() {
            return None;
        }
        DwmGetWindowAttribute(
            window,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            (&raw mut bounds).cast(),
            size,
        )
        .ok()?;
    }
    Some(bounds)
}

/// The monitor a window covers without a frame, as games and full-screen
/// video do. Maximised windows keep their caption.
pub fn fullscreen_monitor(window: HWND) -> Option<RECT> {
    // SAFETY: all out-pointers refer to live, correctly sized locals.
    unsafe {
        if GetWindowLongPtrW(window, GWL_STYLE) as u32 & WS_CAPTION.0 == WS_CAPTION.0 {
            return None;
        }
        let mut info = MONITORINFO {
            cbSize: size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };
        let mut bounds = RECT::default();
        let monitor = MonitorFromWindow(window, MONITOR_DEFAULTTOPRIMARY);
        (GetMonitorInfoW(monitor, &mut info).as_bool()
            && GetWindowRect(window, &mut bounds).is_ok()
            && covers(bounds, info.rcMonitor))
        .then_some(info.rcMonitor)
    }
}

/// The desktop, taskbar and shell flyouts cover the screen too.
unsafe fn is_shell_window(window: HWND) -> bool {
    let mut buffer = [0u16; 64];
    GetClassNameW(window, &mut buffer);
    matches!(
        text::from_wide(&buffer).as_str(),
        "Progman"
            | "WorkerW"
            | "Shell_TrayWnd"
            | "Windows.UI.Core.CoreWindow"
            | "XamlExplorerHostIslandWindow"
            | "ForegroundStaging"
    )
}

fn covers(outer: RECT, inner: RECT) -> bool {
    outer.left <= inner.left
        && outer.top <= inner.top
        && outer.right >= inner.right
        && outer.bottom >= inner.bottom
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn covers_requires_every_edge() {
        let rect = |left, top, right, bottom| RECT {
            left,
            top,
            right,
            bottom,
        };
        let screen = rect(0, 0, 100, 100);
        assert!(covers(screen, screen));
        assert!(covers(rect(-8, -8, 108, 108), screen));
        assert!(!covers(rect(0, 0, 100, 99), screen));
    }
}
