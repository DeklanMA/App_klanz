//! Hides the Windows taskbar, and makes sure it always comes back.
//!
//! A hidden taskbar outlives the process that hid it, so a small guard process
//! waits for this one to end, however that happens, and restores it. The
//! original auto-hide state is also kept on disk, because Windows saves that
//! setting and a reboot would otherwise make our change look like the user's.

use std::fs;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command};
use std::sync::{Mutex, PoisonError};

use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM};
use windows::Win32::System::Threading::{
    OpenProcess, WaitForSingleObject, CREATE_NO_WINDOW, INFINITE, PROCESS_SYNCHRONIZE,
};
use windows::Win32::UI::Shell::{
    SHAppBarMessage, ABM_GETSTATE, ABM_SETSTATE, ABS_AUTOHIDE, APPBARDATA,
};
use windows::Win32::UI::WindowsAndMessaging::{
    FindWindowExW, GetWindowThreadProcessId, IsWindowVisible, ShowWindow, SW_HIDE, SW_SHOWNA,
};

use crate::error::Result;
use crate::settings::model::TaskbarMode;

const GUARD_FLAG: &str = "--taskbar-guard";
const PRIMARY: PCWSTR = w!("Shell_TrayWnd");
const SECONDARY: PCWSTR = w!("Shell_SecondaryTrayWnd");

pub struct Taskbar {
    /// Holds the original state for as long as it is changed.
    record: PathBuf,
    change: Mutex<Option<Change>>,
}

struct Change {
    guard: Child,
    hidden: bool,
}

impl Taskbar {
    pub fn new(folder: &Path) -> Self {
        Self {
            record: folder.join("taskbar-state"),
            change: Mutex::new(None),
        }
    }

    pub fn set_mode(&self, mode: TaskbarMode) -> Result<()> {
        let mut change = self.change.lock().unwrap_or_else(PoisonError::into_inner);
        if mode == TaskbarMode::Normal {
            if let Some(mut change) = change.take() {
                let _ = change.guard.kill();
                let _ = change.guard.wait();
                restore(&self.record);
            }
            return Ok(());
        }
        let hidden = mode == TaskbarMode::Hidden;
        match &mut *change {
            Some(change) if change.hidden == hidden => return Ok(()),
            Some(change) => change.hidden = hidden,
            None => {
                if read_record(&self.record).is_none() {
                    if let Some(folder) = self.record.parent() {
                        fs::create_dir_all(folder)?;
                    }
                    fs::write(&self.record, state().to_string())?;
                }
                // Without a guard nothing may be changed, so it comes first.
                *change = Some(Change {
                    guard: spawn_guard(&self.record)?,
                    hidden,
                });
            }
        }
        // Auto-hide gives the taskbar's space back to other windows.
        set_state(ABS_AUTOHIDE);
        show(!hidden);
        Ok(())
    }

    /// Explorer shows the taskbar again on its own, for example when it restarts.
    pub fn enforce(&self) {
        let change = self.change.lock().unwrap_or_else(PoisonError::into_inner);
        // SAFETY: harmless on any window handle.
        let visible = || windows().any(|window| unsafe { IsWindowVisible(window) }.as_bool());
        if change.as_ref().is_some_and(|change| change.hidden) && visible() {
            if state() != ABS_AUTOHIDE {
                set_state(ABS_AUTOHIDE);
            }
            show(false);
        }
    }

    /// Puts things right if a previous run could not, guard included.
    pub fn recover(&self) {
        let change = self.change.lock().unwrap_or_else(PoisonError::into_inner);
        if change.is_none() && self.record.exists() {
            restore(&self.record);
        }
    }
}

fn spawn_guard(record: &Path) -> Result<Child> {
    Ok(Command::new(std::env::current_exe()?)
        .arg(GUARD_FLAG)
        .arg(std::process::id().to_string())
        .arg(record)
        .creation_flags(CREATE_NO_WINDOW.0)
        .spawn()?)
}

/// Runs the guard if this process was started as one. Returns whether it was.
pub fn run_guard() -> bool {
    let mut arguments = std::env::args_os().skip(1);
    if arguments.next().is_none_or(|flag| flag != GUARD_FLAG) {
        return false;
    }
    let process = arguments
        .next()
        .and_then(|id| id.to_str()?.parse::<u32>().ok());
    if let (Some(process), Some(record)) = (process, arguments.next()) {
        wait_for_exit(process);
        restore(Path::new(&record));
    }
    true
}

fn wait_for_exit(process: u32) {
    // SAFETY: the handle is valid until closed below. If the process is
    // already gone there is nothing to wait for.
    unsafe {
        if let Ok(handle) = OpenProcess(PROCESS_SYNCHRONIZE, false, process) {
            WaitForSingleObject(handle, INFINITE);
            let _ = CloseHandle(handle);
        }
    }
}

fn restore(record: &Path) {
    set_state(read_record(record).unwrap_or(0));
    show(true);
    let _ = fs::remove_file(record);
}

fn read_record(record: &Path) -> Option<u32> {
    fs::read_to_string(record).ok()?.trim().parse().ok()
}

fn state() -> u32 {
    let mut data = app_bar_data(0);
    // SAFETY: `data` is initialised with its size.
    unsafe { SHAppBarMessage(ABM_GETSTATE, &mut data) as u32 }
}

fn set_state(state: u32) {
    let mut data = app_bar_data(state);
    // SAFETY: `data` is initialised with its size and the taskbar's handle.
    unsafe { SHAppBarMessage(ABM_SETSTATE, &mut data) };
}

fn app_bar_data(state: u32) -> APPBARDATA {
    APPBARDATA {
        cbSize: size_of::<APPBARDATA>() as u32,
        hWnd: primary().unwrap_or_default(),
        lParam: LPARAM(state as isize),
        ..Default::default()
    }
}

fn show(visible: bool) {
    for window in windows() {
        // SAFETY: harmless on any window handle.
        let _ = unsafe { ShowWindow(window, if visible { SW_SHOWNA } else { SW_HIDE }) };
    }
}

/// The taskbars of all monitors.
fn windows() -> impl Iterator<Item = HWND> {
    primary().into_iter().chain(all(SECONDARY))
}

/// Explorer's taskbar, as opposed to the stand-in of `tray_icons`.
pub fn primary() -> Option<HWND> {
    all(PRIMARY).find(|&window| {
        let mut process = 0;
        // SAFETY: the pointer refers to a live local.
        unsafe { GetWindowThreadProcessId(window, Some(&mut process)) };
        process != std::process::id()
    })
}

fn all(class: PCWSTR) -> impl Iterator<Item = HWND> {
    // SAFETY: enumerates top-level windows by static class names.
    let next = move |after| unsafe { FindWindowExW(None, after, class, None) }.ok();
    std::iter::successors(next(None), move |&previous| next(Some(previous)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_only_valid_records() {
        let folder = tempfile::tempdir().unwrap();
        let record = folder.path().join("state");
        assert_eq!(read_record(&record), None);
        fs::write(&record, "1\n").unwrap();
        assert_eq!(read_record(&record), Some(1));
        fs::write(&record, "?").unwrap();
        assert_eq!(read_record(&record), None);
    }
}
