//! Handles the volume keys, so that the island shows the change and the
//! panel of Windows stays away.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Sender};
use std::sync::OnceLock;
use std::thread;

use tauri::AppHandle;
use windows::Win32::UI::Input::KeyboardAndMouse::{VK_VOLUME_DOWN, VK_VOLUME_MUTE, VK_VOLUME_UP};

use super::keyboard::{self, Key};
use crate::system::volume::{self, Change};

/// The step Windows takes.
const STEP: i8 = 2;

static ACTIVE: AtomicBool = AtomicBool::new(false);
static CHANGES: OnceLock<Sender<Change>> = OnceLock::new();

/// Only active while an island is there to show the result. Otherwise the
/// keys do what they always did.
pub fn set_active(app: &AppHandle, active: bool) {
    ACTIVE.store(active, Ordering::Relaxed);
    if !active || CHANGES.get().is_some() {
        return;
    }
    let (sender, changes) = channel();
    if CHANGES.set(sender).is_err() {
        return;
    }
    let app = app.clone();
    // Talking to the sound device inside the hook would delay every key.
    thread::spawn(move || {
        while let Ok(change) = changes.recv() {
            if let Err(error) = volume::adjust(&app, change) {
                eprintln!("volume keys: {error}");
            }
        }
    });
    keyboard::install();
}

/// Returns whether the key has been dealt with.
pub fn handle(key: &Key) -> bool {
    let change = match key.code {
        VK_VOLUME_UP => Change::Step(STEP),
        VK_VOLUME_DOWN => Change::Step(-STEP),
        VK_VOLUME_MUTE => Change::ToggleMute,
        _ => return false,
    };
    if !ACTIVE.load(Ordering::Relaxed) {
        return false;
    }
    if key.pressed {
        if let Some(changes) = CHANGES.get() {
            let _ = changes.send(change);
        }
    }
    true
}
