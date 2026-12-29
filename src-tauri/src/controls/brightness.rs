//! Brightness of the primary display: DDC/CI for monitors, the panel driver
//! for laptops.

use serde::Serialize;
use tauri::AppHandle;
use windows::core::w;
use windows::Win32::Devices::Display::{
    DestroyPhysicalMonitors, GetMonitorBrightness, GetNumberOfPhysicalMonitorsFromHMONITOR,
    GetPhysicalMonitorsFromHMONITOR, SetMonitorBrightness, PHYSICAL_MONITOR,
};
use windows::Win32::Foundation::{CloseHandle, GENERIC_READ, GENERIC_WRITE, HANDLE, POINT};
use windows::Win32::Graphics::Gdi::{MonitorFromPoint, MONITOR_DEFAULTTOPRIMARY};
use windows::Win32::Storage::FileSystem::{
    CreateFileW, FILE_FLAGS_AND_ATTRIBUTES, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
};
use windows::Win32::System::IO::DeviceIoControl;

use crate::error::{Error, Result};

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Brightness {
    /// 0 to 100.
    pub level: u8,
    pub display: String,
}

pub fn read(app: &AppHandle) -> Option<Brightness> {
    let level = External::open()
        .and_then(|monitor| monitor.level())
        .or_else(|_| Panel::open()?.level())
        .ok()?;
    Some(Brightness {
        level,
        display: crate::platform::display::primary_name()
            .or_else(|| app.primary_monitor().ok()??.name().cloned())
            .unwrap_or_else(|| "Display".into()),
    })
}

pub fn set(_app: &AppHandle, level: u8) -> Result<()> {
    External::open()
        .and_then(|monitor| monitor.set(level))
        .or_else(|_| Panel::open()?.set(level))
}

struct External(Vec<PHYSICAL_MONITOR>);

impl External {
    fn open() -> Result<Self> {
        // SAFETY: the buffer has the length the API asked for.
        unsafe {
            let monitor = MonitorFromPoint(POINT::default(), MONITOR_DEFAULTTOPRIMARY);
            let mut count = 0;
            GetNumberOfPhysicalMonitorsFromHMONITOR(monitor, &mut count)?;
            let mut monitors = vec![PHYSICAL_MONITOR::default(); count as usize];
            GetPhysicalMonitorsFromHMONITOR(monitor, &mut monitors)?;
            Ok(Self(monitors))
        }
    }

    fn handle(&self) -> Result<HANDLE> {
        self.0
            .first()
            .map(|monitor| monitor.hPhysicalMonitor)
            .ok_or_else(|| Error::message("the display cannot be controlled"))
    }

    fn range(&self) -> Result<(u32, u32, u32)> {
        let (mut min, mut current, mut max) = (0, 0, 0);
        // SAFETY: the pointers refer to live locals.
        let read =
            unsafe { GetMonitorBrightness(self.handle()?, &mut min, &mut current, &mut max) };
        if read == 0 || max <= min {
            return Err(Error::message("the display does not report its brightness"));
        }
        Ok((min, current, max))
    }

    fn level(&self) -> Result<u8> {
        let (min, current, max) = self.range()?;
        Ok((current.saturating_sub(min) * 100 / (max - min)).min(100) as u8)
    }

    fn set(&self, level: u8) -> Result<()> {
        let (min, _, max) = self.range()?;
        let value = min + (max - min) * u32::from(level) / 100;
        // SAFETY: the handle is valid while `self` lives.
        if unsafe { SetMonitorBrightness(self.handle()?, value) } == 0 {
            return Err(Error::message("the display refused the new brightness"));
        }
        Ok(())
    }
}

impl Drop for External {
    fn drop(&mut self) {
        // SAFETY: the handles came from GetPhysicalMonitorsFromHMONITOR.
        let _ = unsafe { DestroyPhysicalMonitors(&self.0) };
    }
}

/// Built-in panels answer to the display driver instead.
struct Panel(HANDLE);

const QUERY: u32 = 0x0023_0498;
const SET: u32 = 0x0023_049C;
const BOTH_POWER_SOURCES: u8 = 3;

impl Panel {
    fn open() -> Result<Self> {
        // SAFETY: opens a device by a static name; closed on drop.
        let handle = unsafe {
            CreateFileW(
                w!(r"\\.\LCD"),
                (GENERIC_READ | GENERIC_WRITE).0,
                FILE_SHARE_READ | FILE_SHARE_WRITE,
                None,
                OPEN_EXISTING,
                FILE_FLAGS_AND_ATTRIBUTES(0),
                None,
            )?
        };
        Ok(Self(handle))
    }

    fn level(&self) -> Result<u8> {
        let mut state = [0u8; 3];
        let mut returned = 0;
        // SAFETY: buffer and length match.
        unsafe {
            DeviceIoControl(
                self.0,
                QUERY,
                None,
                0,
                Some(state.as_mut_ptr().cast()),
                state.len() as u32,
                Some(&mut returned),
                None,
            )?;
        }
        if returned < 3 {
            return Err(Error::message("the display does not report its brightness"));
        }
        let [_, on_mains, _] = state;
        Ok(on_mains.min(100))
    }

    fn set(&self, level: u8) -> Result<()> {
        let state = [BOTH_POWER_SOURCES, level, level];
        // SAFETY: buffer and length match.
        unsafe {
            DeviceIoControl(
                self.0,
                SET,
                Some(state.as_ptr().cast()),
                state.len() as u32,
                None,
                0,
                None,
                None,
            )?;
        }
        Ok(())
    }
}

impl Drop for Panel {
    fn drop(&mut self) {
        // SAFETY: the handle came from CreateFileW and is closed once.
        let _ = unsafe { CloseHandle(self.0) };
    }
}
