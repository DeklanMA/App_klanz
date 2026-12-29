//! Master volume of the default playback device.

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
use windows::Win32::Media::Audio::{eConsole, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};

use crate::error::Result;
use crate::feed::Feed;
use crate::platform::com::Apartment;

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Volume {
    /// 0 to 100.
    pub level: u8,
    pub muted: bool,
}

/// Tells the island to show the volume, unlike changes made elsewhere.
const SHOWN: &str = "volume:shown";

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Change {
    Step(i8),
    ToggleMute,
}

impl Volume {
    /// Turning it up also ends the silence, as Windows does.
    fn after(self, change: Change) -> Self {
        match change {
            Change::Step(step) => Self {
                level: self.level.saturating_add_signed(step).min(100),
                muted: self.muted && step < 0,
            },
            Change::ToggleMute => Self {
                muted: !self.muted,
                ..self
            },
        }
    }
}

/// `None` when no playback device is connected.
pub type VolumeFeed = Feed<Option<Volume>>;

pub fn feed() -> VolumeFeed {
    Feed::new("volume:changed", None)
}

pub fn check(app: &AppHandle) {
    app.state::<VolumeFeed>().publish(app, read().ok());
}

fn read() -> Result<Volume> {
    let _apartment = Apartment::enter();
    // SAFETY: COM is initialised for the duration of the calls.
    unsafe {
        let endpoint = endpoint()?;
        Ok(Volume {
            level: (endpoint.GetMasterVolumeLevelScalar()? * 100.0).round() as u8,
            muted: endpoint.GetMute()?.as_bool(),
        })
    }
}

unsafe fn endpoint() -> Result<IAudioEndpointVolume> {
    let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
    let device = devices.GetDefaultAudioEndpoint(eRender, eConsole)?;
    Ok(device.Activate(CLSCTX_ALL, None)?)
}

/// Changes the volume and has the island show it.
pub fn adjust(app: &AppHandle, change: Change) -> Result<()> {
    let before = read()?;
    let after = before.after(change);
    write(
        (after.level != before.level).then_some(after.level),
        (after.muted != before.muted).then_some(after.muted),
    )?;
    app.state::<VolumeFeed>().publish(app, Some(after));
    app.emit(SHOWN, after)?;
    Ok(())
}

/// Scrolling over the island.
#[tauri::command(async)]
pub fn volume_nudge(app: AppHandle, step: i8) -> Result<()> {
    adjust(&app, Change::Step(step))
}

#[tauri::command]
pub fn volume_get(feed: State<'_, VolumeFeed>) -> Option<Volume> {
    feed.current()
}

/// Changes whichever of the two is given.
#[tauri::command(async)]
pub fn volume_set(app: AppHandle, level: Option<u8>, muted: Option<bool>) -> Result<()> {
    write(level, muted)?;
    check(&app);
    Ok(())
}

fn write(level: Option<u8>, muted: Option<bool>) -> Result<()> {
    let _apartment = Apartment::enter();
    // SAFETY: COM is initialised, and a null event context is allowed.
    unsafe {
        let endpoint = endpoint()?;
        if let Some(level) = level {
            let scalar = f32::from(level.min(100)) / 100.0;
            endpoint.SetMasterVolumeLevelScalar(scalar, std::ptr::null())?;
        }
        if let Some(muted) = muted {
            endpoint.SetMute(muted, std::ptr::null())?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn steps_stay_in_range_and_turning_up_unmutes() {
        let volume = |level, muted| Volume { level, muted };
        assert_eq!(volume(99, true).after(Change::Step(2)), volume(100, false));
        assert_eq!(volume(1, true).after(Change::Step(-2)), volume(0, true));
        assert_eq!(
            volume(40, false).after(Change::ToggleMute),
            volume(40, true)
        );
    }
}
