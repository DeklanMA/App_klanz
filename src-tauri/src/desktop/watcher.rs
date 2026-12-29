//! Reacts to window events instead of polling the window list.

use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};
use std::sync::mpsc::{sync_channel, Receiver, RecvTimeoutError, SyncSender};
use std::sync::OnceLock;
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager};
use windows::Win32::Foundation::HWND;
use windows::Win32::UI::Accessibility::{SetWinEventHook, UnhookWinEvent, HWINEVENTHOOK};
use windows::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, GetMessageW, GetWindowThreadProcessId, CHILDID_SELF, EVENT_OBJECT_CLOAKED,
    EVENT_OBJECT_DESTROY, EVENT_OBJECT_HIDE, EVENT_OBJECT_LOCATIONCHANGE, EVENT_OBJECT_NAMECHANGE,
    EVENT_OBJECT_SHOW, EVENT_OBJECT_UNCLOAKED, EVENT_SYSTEM_FOREGROUND, EVENT_SYSTEM_MINIMIZEEND,
    EVENT_SYSTEM_MINIMIZESTART, MSG, OBJID_WINDOW, WINEVENT_OUTOFCONTEXT, WINEVENT_SKIPOWNPROCESS,
};

use super::running::running_apps;
use super::{Desktop, DesktopFeed};
use crate::apps::Catalog;
use crate::overlay::displays::connected;
use crate::overlay::visibility::Visibility;
use crate::platform::com::Apartment;
use crate::shell::taskbar::Taskbar;
use crate::system::volume;
use crate::{overlay, wallpaper};

/// Lets a burst of events (an app opening) settle into one refresh.
const SETTLE: Duration = Duration::from_millis(120);
/// Full-screen toggles, wallpaper and resolution changes raise no window event.
const IDLE_CHECK: Duration = Duration::from_secs(2);

static WAKE: OnceLock<SyncSender<()>> = OnceLock::new();
/// Whether windows came or went, and not just moved, since the last refresh.
static CHANGED: AtomicBool = AtomicBool::new(false);
/// The hook that follows the active program's windows as they move.
static FOLLOWING: AtomicIsize = AtomicIsize::new(0);

/// Asks for what depends on the windows to be worked out again.
pub fn wake() {
    if let Some(wake) = WAKE.get() {
        let _ = wake.try_send(());
    }
}

pub fn watch(app: AppHandle) {
    // One pending wake-up is enough: a refresh always reads the full state.
    let (sender, receiver) = sync_channel(1);
    if WAKE.set(sender).is_err() {
        return;
    }
    thread::spawn(listen);
    thread::spawn(move || refresh_loop(&app, &receiver));
}

fn listen() {
    const RANGES: [(u32, u32); 4] = [
        (EVENT_SYSTEM_FOREGROUND, EVENT_SYSTEM_FOREGROUND),
        (EVENT_SYSTEM_MINIMIZESTART, EVENT_SYSTEM_MINIMIZEEND),
        (EVENT_OBJECT_DESTROY, EVENT_OBJECT_HIDE),
        (EVENT_OBJECT_CLOAKED, EVENT_OBJECT_UNCLOAKED),
    ];
    const _: () =
        assert!(EVENT_OBJECT_DESTROY < EVENT_OBJECT_SHOW && EVENT_OBJECT_SHOW < EVENT_OBJECT_HIDE);
    // SAFETY: the callback is a plain function, and the message loop that
    // out-of-context hooks require runs on this same thread.
    unsafe {
        for (first, last) in RANGES {
            SetWinEventHook(
                first,
                last,
                None,
                Some(on_event),
                0,
                0,
                WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS,
            );
        }
        follow(GetForegroundWindow());
        let mut message = MSG::default();
        while GetMessageW(&mut message, None, 0, 0).as_bool() {}
    }
}

unsafe extern "system" fn on_event(
    _hook: HWINEVENTHOOK,
    event: u32,
    window: HWND,
    object: i32,
    child: i32,
    _thread: u32,
    _time: u32,
) {
    // Controls and carets raise the same events; only whole windows matter.
    if object == OBJID_WINDOW.0 && child == CHILDID_SELF as i32 {
        if event == EVENT_SYSTEM_FOREGROUND {
            unsafe { follow(window) };
        }
        if !(EVENT_OBJECT_LOCATIONCHANGE..=EVENT_OBJECT_NAMECHANGE).contains(&event) {
            CHANGED.store(true, Ordering::Relaxed);
        }
        wake();
    }
}

/// Moves and new titles are only reported for the program in use. Asking for
/// everyone's would also bring an event for every step of the pointer.
unsafe fn follow(window: HWND) {
    let previous = FOLLOWING.swap(0, Ordering::Relaxed);
    if previous != 0 {
        let _ = UnhookWinEvent(HWINEVENTHOOK(previous as *mut _));
    }
    let mut process = 0;
    GetWindowThreadProcessId(window, Some(&mut process));
    if process == 0 {
        return;
    }
    let hook = SetWinEventHook(
        EVENT_OBJECT_LOCATIONCHANGE,
        EVENT_OBJECT_NAMECHANGE,
        None,
        Some(on_event),
        process,
        0,
        WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS,
    );
    FOLLOWING.store(hook.0 as isize, Ordering::Relaxed);
}

fn refresh_loop(app: &AppHandle, events: &Receiver<()>) {
    let _apartment = Apartment::enter();
    let mut visibility = Visibility::default();
    let mut screens = None;
    refresh_apps(app);
    volume::check(app);
    visibility.refresh(app);
    loop {
        match events.recv_timeout(IDLE_CHECK) {
            Ok(()) => {
                thread::sleep(SETTLE);
                let _ = events.try_recv();
                if CHANGED.swap(false, Ordering::Relaxed) {
                    refresh_apps(app);
                }
            }
            Err(RecvTimeoutError::Timeout) => {
                wallpaper::check(app);
                volume::check(app);
                let next = connected(app).ok();
                if next.is_some() && next != screens {
                    if screens.is_some() {
                        if let Err(error) = overlay::sync(app) {
                            eprintln!("desktop: could not adapt to the new screen: {error}");
                        }
                    }
                    screens = next;
                }
            }
            Err(RecvTimeoutError::Disconnected) => return,
        }
        app.state::<Taskbar>().enforce();
        visibility.refresh(app);
    }
}

fn refresh_apps(app: &AppHandle) {
    let apps = running_apps(&app.state::<Catalog>().apps());
    app.state::<DesktopFeed>().publish(app, Desktop { apps });
}
