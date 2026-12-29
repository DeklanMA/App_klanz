use windows::Devices::Radios::{Radio, RadioAccessStatus, RadioKind, RadioState};

use crate::error::{Error, Result};

#[derive(Debug, Default)]
pub struct Radios {
    pub wifi: Option<bool>,
    pub bluetooth: Option<bool>,
}

pub fn read() -> Result<Radios> {
    let mut radios = Radios::default();
    for radio in Radio::GetRadiosAsync()?.join()? {
        let on = Some(radio.State()? == RadioState::On);
        match radio.Kind()? {
            RadioKind::WiFi => radios.wifi = on,
            RadioKind::Bluetooth => radios.bluetooth = on,
            _ => {}
        }
    }
    Ok(radios)
}

pub fn set_wifi(on: bool) -> Result<()> {
    set(RadioKind::WiFi, on)
}

pub fn set_bluetooth(on: bool) -> Result<()> {
    set(RadioKind::Bluetooth, on)
}

fn set(kind: RadioKind, on: bool) -> Result<()> {
    let state = if on { RadioState::On } else { RadioState::Off };
    for radio in Radio::GetRadiosAsync()?.join()? {
        if radio.Kind()? == kind
            && radio.SetStateAsync(state)?.join()? != RadioAccessStatus::Allowed
        {
            return Err(Error::message("Windows did not allow changing this radio"));
        }
    }
    Ok(())
}
