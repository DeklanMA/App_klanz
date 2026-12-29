//! Virtual desktops. Windows publishes them in the registry but offers no
//! stable API to manage them, so changes go through its own shortcuts.

use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use windows::core::GUID;
use windows::Win32::UI::Input::KeyboardAndMouse::{
    VIRTUAL_KEY, VK_CONTROL, VK_D, VK_F4, VK_LEFT, VK_LWIN, VK_RIGHT, VK_TAB,
};

use crate::error::{Error, Result};
use crate::platform::{input, registry};

const KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\VirtualDesktops";
const ID_LENGTH: usize = 16;
/// Upper bound for the switching animation to be under way.
const TIMEOUT: Duration = Duration::from_millis(1500);
const POLL: Duration = Duration::from_millis(30);

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Space {
    pub name: String,
    pub active: bool,
}

#[tauri::command(async)]
pub fn spaces_get() -> Vec<Space> {
    let (ids, current) = read();
    ids.iter()
        .enumerate()
        .map(|(index, id)| Space {
            name: name(id).unwrap_or_else(|| format!("Desktop {}", index + 1)),
            active: Some(index) == current,
        })
        .collect()
}

#[tauri::command(async)]
pub fn space_switch(index: usize) -> Result<()> {
    go_to(index)
}

/// Creates a desktop and moves to it.
#[tauri::command(async)]
pub fn space_create() {
    let before = read().0.len();
    input::press(&[VK_LWIN, VK_CONTROL, VK_D]);
    wait_until(|| read().0.len() > before);
}

/// Windows moves the desktop's windows to its neighbour.
#[tauri::command(async)]
pub fn space_close(index: usize) -> Result<()> {
    let (ids, current) = read();
    if ids.len() < 2 || index >= ids.len() {
        return Err(Error::message("this desktop cannot be closed"));
    }
    go_to(index)?;
    input::press(&[VK_LWIN, VK_CONTROL, VK_F4]);
    if !wait_until(|| read().0.len() < ids.len()) {
        return Err(Error::message("Windows did not close the desktop"));
    }
    // Return to where the user was, whose position may have shifted.
    match current {
        Some(current) if current != index => go_to(current - usize::from(current > index)),
        _ => Ok(()),
    }
}

#[tauri::command(async)]
pub fn task_view() {
    input::press(&[VK_LWIN, VK_TAB]);
}

fn go_to(target: usize) -> Result<()> {
    loop {
        let (ids, current) = read();
        let current = current.ok_or_else(|| Error::message("the current desktop is unknown"))?;
        let (key, next): (VIRTUAL_KEY, usize) = match target.min(ids.len() - 1) {
            target if target == current => return Ok(()),
            target if target > current => (VK_RIGHT, current + 1),
            _ => (VK_LEFT, current - 1),
        };
        input::press(&[VK_LWIN, VK_CONTROL, key]);
        if !wait_until(|| read().1 == Some(next)) {
            return Err(Error::message("Windows did not switch desktops"));
        }
    }
}

fn wait_until(condition: impl Fn() -> bool) -> bool {
    let start = Instant::now();
    while start.elapsed() < TIMEOUT {
        if condition() {
            return true;
        }
        thread::sleep(POLL);
    }
    false
}

/// All desktops from left to right, and the position of the current one.
fn read() -> (Vec<Vec<u8>>, Option<usize>) {
    let ids = registry::user_binary(KEY, "VirtualDesktopIDs").unwrap_or_default();
    let ids: Vec<Vec<u8>> = ids.chunks_exact(ID_LENGTH).map(<[u8]>::to_vec).collect();
    if ids.is_empty() {
        // Nothing is recorded until a second desktop has been created.
        return (vec![Vec::new()], Some(0));
    }
    let current = registry::user_binary(KEY, "CurrentVirtualDesktop");
    let position = ids.iter().position(|id| Some(id) == current.as_ref());
    (ids, position)
}

/// Only desktops the user renamed have one.
fn name(id: &[u8]) -> Option<String> {
    let bytes: [u8; ID_LENGTH] = id.try_into().ok()?;
    let id = GUID {
        data1: u32::from_le_bytes(bytes[..4].try_into().ok()?),
        data2: u16::from_le_bytes(bytes[4..6].try_into().ok()?),
        data3: u16::from_le_bytes(bytes[6..8].try_into().ok()?),
        data4: bytes[8..].try_into().ok()?,
    };
    registry::user_string(&format!(r"{KEY}\Desktops\{{{id:?}}}"), "Name")
        .filter(|name| !name.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_space_is_always_active() {
        let spaces = spaces_get();
        assert_eq!(spaces.iter().filter(|space| space.active).count(), 1);
    }
}
