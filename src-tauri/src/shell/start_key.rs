//! Opens Spotlight when the Windows key is tapped on its own.
//!
//! Windows does not get to see the key until another one joins it; only then
//! is it handed over, so combinations such as Win+E keep working. Hiding just
//! the release is not enough, as Start may react to the press. This only
//! looks at whether a key is the Windows key and nothing else.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Mutex, OnceLock, PoisonError};
use std::thread;
use std::time::Duration;

use tauri::AppHandle;
use windows::Win32::System::Shutdown::LockWorkStation;
use windows::Win32::UI::Input::KeyboardAndMouse::{VIRTUAL_KEY, VK_L, VK_LWIN, VK_RWIN};

use super::keyboard::{self, Key};
use crate::overlay;
use crate::platform::input;

/// Other programs send whole combinations at once, which must not be taken
/// apart. Automated tests of debug builds have no other way to press keys.
const IGNORE_INJECTED: bool = !cfg!(debug_assertions);
/// A held key repeats well within this time. Anything older was released
/// where the hook could not see it, such as on the lock screen.
const STALE_MS: u32 = 1500;

const SETTLE: Duration = Duration::from_millis(30);

static ENABLED: AtomicBool = AtomicBool::new(false);
static TRACKER: Mutex<Tracker> = Mutex::new(Tracker::Idle);
static TAPS: OnceLock<Sender<()>> = OnceLock::new();

pub fn set_enabled(app: &AppHandle, enabled: bool) {
    if ENABLED.swap(enabled, Ordering::Relaxed) != enabled {
        *TRACKER.lock().unwrap_or_else(PoisonError::into_inner) = Tracker::Idle;
    }
    if !enabled || TAPS.get().is_some() {
        return;
    }
    let (sender, taps) = channel();
    if TAPS.set(sender).is_err() {
        return;
    }
    let app = app.clone();
    // Opening a window inside the hook would delay every key press.
    thread::spawn(move || {
        while taps.recv().is_ok() {
            // Windows refuses focus changes until the key event is over.
            thread::sleep(SETTLE);
            overlay::spotlight::toggle(&app);
        }
    });
    keyboard::install();
}

/// Returns whether the key has been dealt with.
pub fn handle(event: &Key) -> bool {
    if !ENABLED.load(Ordering::Relaxed) || (event.injected && IGNORE_INJECTED) {
        return false;
    }
    let response = TRACKER
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .follow(event.code, event.pressed, event.time);
    match response {
        Response::Pass => return false,
        Response::Swallow => {}
        Response::Tap => {
            if let Some(taps) = TAPS.get() {
                let _ = taps.send(());
            }
        }
        Response::Replay(windows_key) => input::hold(&[windows_key, event.code]),
        // Windows refuses to lock in response to replayed keys.
        // SAFETY: takes no arguments and has no preconditions.
        Response::Lock => {
            let _ = unsafe { LockWorkStation() };
        }
    }
    true
}

#[derive(Debug, Clone, Copy, PartialEq)]
enum Tracker {
    Idle,
    /// The Windows key is down, which only we know.
    Waiting {
        key: VIRTUAL_KEY,
        since: u32,
    },
    /// It is part of a combination and Windows knows about it.
    Shared,
    /// The combination has been dealt with; the release is still to come.
    Done,
}

#[derive(Debug, PartialEq)]
enum Response {
    Pass,
    Swallow,
    Tap,
    /// Hand over the given Windows key together with the current one.
    Replay(VIRTUAL_KEY),
    Lock,
}

impl Tracker {
    fn follow(&mut self, key: VIRTUAL_KEY, pressed: bool, now: u32) -> Response {
        if let Self::Waiting { since, .. } = *self {
            if now.wrapping_sub(since) > STALE_MS {
                *self = Self::Idle;
            }
        }
        let is_windows_key = key == VK_LWIN || key == VK_RWIN;
        match (*self, is_windows_key, pressed) {
            // Repeats of a held key end up here too and keep it fresh.
            (Self::Idle | Self::Waiting { .. }, true, true) => {
                *self = Self::Waiting { key, since: now };
                Response::Swallow
            }
            (Self::Waiting { .. }, true, false) => {
                *self = Self::Idle;
                Response::Tap
            }
            (Self::Waiting { .. }, false, true) if key == VK_L => {
                *self = Self::Done;
                Response::Lock
            }
            (Self::Waiting { key, .. }, false, true) => {
                *self = Self::Shared;
                Response::Replay(key)
            }
            (Self::Done, true, pressed) => {
                if !pressed {
                    *self = Self::Idle;
                }
                Response::Swallow
            }
            (Self::Shared, true, false) => {
                *self = Self::Idle;
                Response::Pass
            }
            _ => Response::Pass,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const E: VIRTUAL_KEY = VIRTUAL_KEY(0x45);

    #[test]
    fn a_lone_key_is_a_tap_that_windows_never_sees() {
        let mut tracker = Tracker::Idle;
        assert_eq!(tracker.follow(VK_LWIN, true, 0), Response::Swallow);
        assert_eq!(tracker.follow(VK_LWIN, true, 500), Response::Swallow);
        assert_eq!(tracker.follow(VK_LWIN, false, 600), Response::Tap);
        assert_eq!(tracker.follow(E, true, 700), Response::Pass);
    }

    #[test]
    fn combinations_are_handed_over_once() {
        let mut tracker = Tracker::Idle;
        tracker.follow(VK_LWIN, true, 0);
        assert_eq!(tracker.follow(E, true, 100), Response::Replay(VK_LWIN));
        assert_eq!(tracker.follow(E, false, 150), Response::Pass);
        assert_eq!(tracker.follow(E, true, 200), Response::Pass);
        assert_eq!(tracker.follow(VK_LWIN, false, 250), Response::Pass);
        assert_eq!(tracker, Tracker::Idle);
    }

    #[test]
    fn locking_does_not_open_spotlight() {
        let mut tracker = Tracker::Idle;
        tracker.follow(VK_LWIN, true, 0);
        assert_eq!(tracker.follow(VK_L, true, 50), Response::Lock);
        assert_eq!(tracker.follow(VK_LWIN, false, 90), Response::Swallow);
        assert_eq!(tracker, Tracker::Idle);
    }

    #[test]
    fn a_missed_release_does_not_turn_typing_into_shortcuts() {
        let mut tracker = Tracker::Idle;
        tracker.follow(VK_LWIN, true, 0);
        assert_eq!(tracker.follow(E, true, 5000), Response::Pass);
    }
}
