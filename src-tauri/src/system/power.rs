//! Locking, sleeping and shutting down.
//!
//! A command of its own rather than a `klanz:` action, so that imported quick
//! actions can never turn the computer off.

use std::os::windows::process::CommandExt;
use std::process::Command;

use serde::Deserialize;
use windows::Win32::System::Power::SetSuspendState;
use windows::Win32::System::Shutdown::LockWorkStation;
use windows::Win32::System::Threading::CREATE_NO_WINDOW;

use crate::error::{Error, Result};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PowerAction {
    Lock,
    Sleep,
    SignOut,
    Restart,
    ShutDown,
}

#[tauri::command(async)]
pub fn power_run(action: PowerAction) -> Result<()> {
    match action {
        // SAFETY: takes no arguments.
        PowerAction::Lock => unsafe { LockWorkStation()? },
        PowerAction::Sleep => {
            // SAFETY: plain flags; returns once the computer wakes up again.
            if !unsafe { SetSuspendState(false, false, false) } {
                return Err(windows::core::Error::from_thread().into());
            }
        }
        PowerAction::SignOut => shutdown(&["/l"])?,
        PowerAction::Restart => shutdown(&["/r", "/t", "0"])?,
        PowerAction::ShutDown => shutdown(&["/s", "/hybrid", "/t", "0"])?,
    }
    Ok(())
}

/// Without a delay Windows does not force programs to close, so those with
/// unsaved work can still ask about it.
fn shutdown(arguments: &[&str]) -> Result<()> {
    let root = std::env::var("SystemRoot").map_err(Error::message)?;
    let status = Command::new(format!(r"{root}\System32\shutdown.exe"))
        .args(arguments)
        .creation_flags(CREATE_NO_WINDOW.0)
        .status()?;
    if status.success() {
        Ok(())
    } else {
        Err(Error::message(format!("Windows refused: {status}")))
    }
}
