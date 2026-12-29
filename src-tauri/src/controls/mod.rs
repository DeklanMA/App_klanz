//! System switches and sliders behind the dock's panels.

pub mod audio;
mod brightness;
mod focus;
mod hotspot;
mod night_light;
mod radio;
pub mod wifi;

use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use crate::error::Result;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Switch {
    Wifi,
    Bluetooth,
    DoNotDisturb,
    NightLight,
    Hotspot,
}

/// `None` marks something this computer does not have.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Controls {
    pub wifi: Option<bool>,
    pub bluetooth: Option<bool>,
    /// The network that provides internet access.
    pub network: Option<String>,
    pub do_not_disturb: Option<bool>,
    pub night_light: Option<bool>,
    pub hotspot: Option<bool>,
}

#[tauri::command(async)]
pub fn controls_get() -> Controls {
    let radios = radio::read().unwrap_or_default();
    Controls {
        wifi: radios.wifi,
        bluetooth: radios.bluetooth,
        network: hotspot::network_name(),
        do_not_disturb: focus::is_on().ok(),
        night_light: night_light::is_on(),
        hotspot: hotspot::is_on().ok(),
    }
}

#[tauri::command(async)]
pub fn controls_set(switch: Switch, on: bool) -> Result<Controls> {
    match switch {
        Switch::Wifi => radio::set_wifi(on)?,
        Switch::Bluetooth => radio::set_bluetooth(on)?,
        Switch::DoNotDisturb => focus::set(on)?,
        Switch::NightLight => night_light::set(on)?,
        Switch::Hotspot => hotspot::set(on)?,
    }
    Ok(controls_get())
}

#[tauri::command(async)]
pub fn brightness_get(app: AppHandle) -> Option<brightness::Brightness> {
    brightness::read(&app)
}

#[tauri::command(async)]
pub fn brightness_set(app: AppHandle, level: u8) -> Result<()> {
    brightness::set(&app, level.min(100))
}
