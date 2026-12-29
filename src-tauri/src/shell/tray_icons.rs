//! The notification-area icons that go missing together with the taskbar.
//!
//! Windows remembers every icon (picture and tooltip) in the registry, which
//! is enough to list those of running programs. Clicking one means sending
//! its program the message it registered, and only the taskbar is told which.
//! So, when an icon is first needed, a stand-in taskbar window exists for a
//! moment, and the program is asked to register again, exactly as it is after
//! Explorer restarts. Everything received is passed on to the real taskbar.

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::State;
use windows::core::{w, BOOL, GUID, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, POINT, WPARAM};
use windows::Win32::System::DataExchange::COPYDATASTRUCT;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Shell::{SHGetKnownFolderPath, KF_FLAG_DEFAULT};
use windows::Win32::UI::WindowsAndMessaging::{
    AllowSetForegroundWindow, CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW,
    EnumWindows, GetCursorPos, GetWindowThreadProcessId, IsWindow, PeekMessageW, PostMessageW,
    RegisterClassW, RegisterWindowMessageW, SendMessageTimeoutW, SendNotifyMessageW, SetWindowPos,
    HWND_TOPMOST, MSG, PM_REMOVE, SMTO_ABORTIFHUNG, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    WM_CONTEXTMENU, WM_COPYDATA, WM_LBUTTONDBLCLK, WM_LBUTTONDOWN, WM_LBUTTONUP, WM_RBUTTONDOWN,
    WM_RBUTTONUP, WNDCLASSW, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_POPUP,
};

use super::taskbar;
use crate::apps::launch;
use crate::desktop;
use crate::error::{Error, Result};
use crate::platform::{executable, input, registry, text};

const KEY: &str = r"Control Panel\NotifyIconSettings";
const TASKBAR: PCWSTR = w!("Shell_TrayWnd");
/// Long enough for programs to answer, short enough not to be noticed.
const LISTEN: Duration = Duration::from_millis(900);
const FORWARD_TIMEOUT_MS: u32 = 500;
const NIN_SELECT: u32 = 0x400;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct TrayIcon {
    /// Name of the registry key.
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Click {
    Left,
    Double,
    Right,
}

/// Where a program wants to hear about clicks on its icon.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Registration {
    window: isize,
    icon: u32,
    message: u32,
    version: u32,
    guid: Option<GUID>,
}

/// Registrations by lower-case program path.
#[derive(Default)]
pub struct Registrations(Mutex<HashMap<String, Vec<Registration>>>);

#[tauri::command(async)]
pub fn tray_get() -> Vec<TrayIcon> {
    let running = running_programs();
    let mut icons: Vec<TrayIcon> = registry::user_subkeys(KEY)
        .into_iter()
        .filter_map(|id| {
            let program = program(&id)?;
            let path = program.to_string_lossy().to_lowercase();
            // The shell's own icons (volume, network) have panels already.
            if !running.contains(&path) || path.ends_with(r"\explorer.exe") {
                return None;
            }
            snapshot(&id)?;
            let name = registry::user_string(&key(&id), "InitialTooltip")
                .filter(|name| !name.trim().is_empty())
                .unwrap_or_else(|| executable::display_name(&program));
            Some(TrayIcon { id, name })
        })
        .collect();
    icons.sort_by_key(|icon| icon.name.to_lowercase());
    icons.dedup_by(|a, b| a.name == b.name && program(&a.id) == program(&b.id));
    icons
}

/// The icon's picture as PNG.
pub fn snapshot(id: &str) -> Option<Arc<[u8]>> {
    registry::user_binary(&key(id), "IconSnapshot")
        .filter(|bytes| bytes.starts_with(b"\x89PNG"))
        .map(Into::into)
}

#[tauri::command(async)]
pub fn tray_click(registrations: State<'_, Registrations>, id: String, click: Click) -> Result<()> {
    let program = program(&id).ok_or_else(|| Error::message("this icon no longer exists"))?;
    let path = program.to_string_lossy().to_lowercase();
    let wanted = Wanted {
        guid: registry::user_string(&key(&id), "IconGuid").and_then(|guid| parse_guid(&guid)),
        icon: registry::user_dword(&key(&id), "UID"),
    };

    let mut known = registrations
        .0
        .lock()
        .unwrap_or_else(PoisonError::into_inner);
    let mut target = known.get(&path).and_then(|list| wanted.find(list));
    // Asking again is pointless if the program did not answer the first time.
    if target.is_none() && known.get(&path).is_none_or(|list| !list.is_empty()) {
        known.insert(path.clone(), listen(&path)?);
        target = known.get(&path).and_then(|list| wanted.find(list));
    }
    drop(known);
    match target {
        Some(registration) => registration.send(click),
        None => show_program(&program),
    }
}

/// For programs that do not register again. Showing their window is what a
/// click on nearly all of these icons does.
fn show_program(program: &Path) -> Result<()> {
    let path = program.to_string_lossy().to_lowercase();
    let processes = processes_of(&path);
    let handles: Vec<isize> = desktop::app_windows()
        .into_iter()
        .filter(|&window| processes.contains(&owner(window)))
        .map(|window| window.0 as isize)
        .collect();
    if !handles.is_empty() {
        desktop::show_window(handles[0]);
        return Ok(());
    }
    // Packaged programs can only be started by their identifier.
    let packaged = processes.iter().find_map(|&id| desktop::model_id_of(id));
    launch::open(&packaged.unwrap_or_else(|| program.to_string_lossy().into_owned()))
}

fn processes_of(path: &str) -> HashSet<u32> {
    let owners: HashSet<u32> = top_level_windows().into_iter().map(owner).collect();
    owners
        .into_iter()
        .filter(|&process| {
            executable::path_of(process)
                .is_some_and(|program| program.to_string_lossy().to_lowercase() == path)
        })
        .collect()
}

struct Wanted {
    guid: Option<GUID>,
    icon: Option<u32>,
}

impl Wanted {
    /// The exact icon, or the program's only live one.
    fn find(&self, list: &[Registration]) -> Option<Registration> {
        // SAFETY: accepts any handle.
        let alive = |item: &&Registration| unsafe { IsWindow(Some(item.hwnd())) }.as_bool();
        let live: Vec<_> = list.iter().filter(alive).copied().collect();
        live.iter()
            .find(|item| match (self.guid, item.guid) {
                (Some(wanted), Some(guid)) => wanted == guid,
                _ => Some(item.icon) == self.icon,
            })
            .or(live.first())
            .copied()
    }
}

impl Registration {
    fn hwnd(&self) -> HWND {
        HWND(self.window as *mut _)
    }

    fn send(&self, click: Click) -> Result<()> {
        let mut cursor = POINT::default();
        // SAFETY: posting to a window that is gone fails harmlessly.
        unsafe {
            let _ = GetCursorPos(&mut cursor);
            let mut process = 0;
            GetWindowThreadProcessId(self.hwnd(), Some(&mut process));
            // Lets the program bring its window or menu to the front.
            input::claim_foreground_rights();
            let _ = AllowSetForegroundWindow(process);
            for &event in self.events(click) {
                let (wparam, lparam) = self.encode(event, cursor);
                PostMessageW(Some(self.hwnd()), self.message, wparam, lparam)?;
            }
        }
        Ok(())
    }

    fn events(&self, click: Click) -> &'static [u32] {
        let modern = self.version >= 3;
        match click {
            Click::Left if modern => &[WM_LBUTTONDOWN, WM_LBUTTONUP, NIN_SELECT],
            Click::Left => &[WM_LBUTTONDOWN, WM_LBUTTONUP],
            Click::Double => &[WM_LBUTTONDBLCLK, WM_LBUTTONUP],
            Click::Right if modern => &[WM_RBUTTONDOWN, WM_RBUTTONUP, WM_CONTEXTMENU],
            Click::Right => &[WM_RBUTTONDOWN, WM_RBUTTONUP],
        }
    }

    /// Version 4 moved the icon's number to make room for the position.
    fn encode(&self, event: u32, at: POINT) -> (WPARAM, LPARAM) {
        let pack = |low: u32, high: u32| (low & 0xffff) | (high & 0xffff) << 16;
        if self.version >= 4 {
            (
                WPARAM(pack(at.x as u32, at.y as u32) as usize),
                LPARAM(pack(event, self.icon) as i32 as isize),
            )
        } else {
            (WPARAM(self.icon as usize), LPARAM(event as isize))
        }
    }
}

fn key(id: &str) -> String {
    format!(r"{KEY}\{id}")
}

/// Paths may begin with the identifier of a known folder.
fn program(id: &str) -> Option<PathBuf> {
    let path = registry::user_string(&key(id), "ExecutablePath")?;
    let Some((folder, rest)) = path
        .strip_prefix('{')
        .and_then(|rest| rest.split_once(r"}\"))
    else {
        return Some(PathBuf::from(path));
    };
    let folder = parse_guid(folder)?;
    // SAFETY: the returned string is freed by `take_shell_string`.
    let root = unsafe { SHGetKnownFolderPath(&folder, KF_FLAG_DEFAULT, None) }.ok()?;
    Some(PathBuf::from(text::take_shell_string(root)?).join(rest))
}

fn parse_guid(text: &str) -> Option<GUID> {
    let digits: String = text.chars().filter(char::is_ascii_hexdigit).collect();
    (digits.len() == 32)
        .then(|| u128::from_str_radix(&digits, 16).ok())
        .flatten()
        .map(GUID::from_u128)
}

fn running_programs() -> HashSet<String> {
    let mut processes = HashSet::new();
    for window in top_level_windows() {
        processes.insert(owner(window));
    }
    processes
        .into_iter()
        .filter_map(executable::path_of)
        .map(|path| path.to_string_lossy().to_lowercase())
        .collect()
}

/// Every icon belongs to a window, visible or not.
fn top_level_windows() -> Vec<HWND> {
    unsafe extern "system" fn collect(window: HWND, found: LPARAM) -> BOOL {
        // SAFETY: `found` is the vector passed to EnumWindows below.
        unsafe { &mut *(found.0 as *mut Vec<HWND>) }.push(window);
        true.into()
    }
    let mut found = Vec::new();
    // SAFETY: see `collect`; the vector outlives the call.
    let _ = unsafe { EnumWindows(Some(collect), LPARAM(&raw mut found as isize)) };
    found
}

fn owner(window: HWND) -> u32 {
    let mut process = 0;
    // SAFETY: the pointer refers to a live local.
    unsafe { GetWindowThreadProcessId(window, Some(&mut process)) };
    process
}

thread_local! {
    static HEARD: std::cell::RefCell<Vec<Registration>> = const { std::cell::RefCell::new(Vec::new()) };
}

/// Asks one program to register its icons again and records what it says.
fn listen(path: &str) -> Result<Vec<Registration>> {
    let path = path.to_owned();
    // The stand-in needs a thread that does nothing but answer messages.
    thread::spawn(move || {
        let processes = processes_of(&path);
        let windows = top_level_windows()
            .into_iter()
            .filter(|&window| processes.contains(&owner(window)));
        // SAFETY: the window is created, used and destroyed on this thread.
        unsafe {
            let stand_in = create_stand_in()?;
            let created = RegisterWindowMessageW(w!("TaskbarCreated"));
            for window in windows {
                let _ = SendNotifyMessageW(window, created, WPARAM(0), LPARAM(0));
            }
            let start = Instant::now();
            while start.elapsed() < LISTEN {
                let mut message = MSG::default();
                while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                    DispatchMessageW(&message);
                }
                thread::sleep(Duration::from_millis(5));
            }
            let _ = DestroyWindow(stand_in);
        }
        Ok(HEARD.take())
    })
    .join()
    .map_err(|_| Error::message("the notification area could not be read"))?
}

unsafe fn create_stand_in() -> Result<HWND> {
    let instance = GetModuleHandleW(None)?.into();
    // Registering twice fails, which is fine.
    RegisterClassW(&WNDCLASSW {
        lpfnWndProc: Some(on_message),
        hInstance: instance,
        lpszClassName: TASKBAR,
        ..Default::default()
    });
    let window = CreateWindowExW(
        WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
        TASKBAR,
        None,
        WS_POPUP,
        0,
        0,
        0,
        0,
        None,
        None,
        Some(instance),
        None,
    )?;
    // Programs look for the first window of this class.
    SetWindowPos(
        window,
        Some(HWND_TOPMOST),
        0,
        0,
        0,
        0,
        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
    )?;
    Ok(window)
}

unsafe extern "system" fn on_message(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    if message != WM_COPYDATA {
        return unsafe { DefWindowProcW(window, message, wparam, lparam) };
    }
    // SAFETY: for WM_COPYDATA the system guarantees a readable structure
    // whose data has the stated length.
    let bytes = unsafe {
        let data = &*(lparam.0 as *const COPYDATASTRUCT);
        const TRAY_NOTIFICATION: usize = 1;
        if data.dwData == TRAY_NOTIFICATION && !data.lpData.is_null() {
            std::slice::from_raw_parts(data.lpData.cast::<u8>(), data.cbData as usize)
        } else {
            &[]
        }
    };
    if let Some(change) = parse(bytes) {
        HEARD.with_borrow_mut(|heard| record(heard, change));
    }
    let Some(taskbar) = taskbar::primary() else {
        return LRESULT(0);
    };
    let mut result = 0;
    unsafe {
        SendMessageTimeoutW(
            taskbar,
            message,
            wparam,
            lparam,
            SMTO_ABORTIFHUNG,
            FORWARD_TIMEOUT_MS,
            Some(&mut result),
        );
    }
    LRESULT(result as isize)
}

#[derive(Debug, PartialEq)]
enum Change {
    Set(Registration),
    Version(Registration),
}

/// Reads what `Shell_NotifyIcon` sends: a signature, the operation and the
/// 32-bit layout of `NOTIFYICONDATAW`, whatever the sender's architecture.
fn parse(bytes: &[u8]) -> Option<Change> {
    const SIGNATURE: u32 = 0x3475_3423;
    const DATA: usize = 8;
    const HAS_MESSAGE: u32 = 0x01;
    const HAS_GUID: u32 = 0x20;
    let number = |at: usize| {
        let bytes = bytes.get(at..at + 4)?;
        Some(u32::from_le_bytes(bytes.try_into().ok()?))
    };
    if number(0)? != SIGNATURE {
        return None;
    }
    let flags = number(DATA + 12)?;
    let guid = (flags & HAS_GUID != 0)
        .then(|| {
            let bytes = bytes.get(DATA + 936..DATA + 952)?;
            Some(GUID {
                data1: u32::from_le_bytes(bytes[..4].try_into().ok()?),
                data2: u16::from_le_bytes(bytes[4..6].try_into().ok()?),
                data3: u16::from_le_bytes(bytes[6..8].try_into().ok()?),
                data4: bytes[8..].try_into().ok()?,
            })
        })
        .flatten();
    let registration = Registration {
        window: number(DATA + 4)? as i32 as isize,
        icon: number(DATA + 8)?,
        message: number(DATA + 16)?,
        version: 0,
        guid,
    };
    const ADD: u32 = 0;
    const MODIFY: u32 = 1;
    const SET_VERSION: u32 = 4;
    match number(4)? {
        ADD | MODIFY if flags & HAS_MESSAGE != 0 => Some(Change::Set(registration)),
        SET_VERSION => Some(Change::Version(Registration {
            version: number(DATA + 800)?,
            ..registration
        })),
        _ => None,
    }
}

fn record(heard: &mut Vec<Registration>, change: Change) {
    let same = |a: &Registration, b: &Registration| match (a.guid, b.guid) {
        (Some(a), Some(b)) => a == b,
        _ => a.window == b.window && a.icon == b.icon,
    };
    match change {
        Change::Set(new) => match heard.iter_mut().find(|known| same(known, &new)) {
            Some(known) => known.message = new.message,
            None => heard.push(new),
        },
        Change::Version(new) => {
            if let Some(known) = heard.iter_mut().find(|known| same(known, &new)) {
                known.version = new.version;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn message(operation: u32, flags: u32, version: u32) -> Vec<u8> {
        let mut bytes = vec![0u8; 8 + 956];
        let mut put = |at: usize, value: u32| {
            bytes[at..at + 4].copy_from_slice(&value.to_le_bytes());
        };
        put(0, 0x3475_3423);
        put(4, operation);
        put(12, 77);
        put(16, 5);
        put(20, flags);
        put(24, 0x8001);
        put(808, version);
        bytes
    }

    #[test]
    fn follows_registrations() {
        let mut heard = Vec::new();
        record(&mut heard, parse(&message(0, 1, 0)).unwrap());
        record(&mut heard, parse(&message(4, 0, 4)).unwrap());
        let [icon] = heard[..] else { panic!() };
        assert_eq!(
            (icon.window, icon.icon, icon.message, icon.version),
            (77, 5, 0x8001, 4)
        );

        // A tooltip update carries no message and must not erase it.
        assert_eq!(parse(&message(1, 4, 0)), None);
        assert_eq!(parse(&[1, 2, 3]), None);
    }

    #[test]
    fn encodes_clicks_per_version() {
        let mut icon = Registration {
            window: 1,
            icon: 5,
            message: 0x8001,
            version: 0,
            guid: None,
        };
        let at = POINT { x: 10, y: 20 };
        assert_eq!(icon.encode(WM_LBUTTONUP, at), (WPARAM(5), LPARAM(0x202)));
        icon.version = 4;
        assert_eq!(
            icon.encode(WM_LBUTTONUP, at),
            (WPARAM(20 << 16 | 10), LPARAM(5 << 16 | 0x202))
        );
    }

    #[test]
    fn parses_identifiers() {
        let guid = parse_guid("{6D809377-6AF0-444B-8957-A3773F02200E}").unwrap();
        assert_eq!(guid.data1, 0x6d80_9377);
        assert_eq!(parse_guid("nope"), None);
    }
}
