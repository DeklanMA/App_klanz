use windows::Networking::Connectivity::{ConnectionProfile, NetworkInformation};
use windows::Networking::NetworkOperators::{
    NetworkOperatorTetheringManager as Manager, TetheringCapability, TetheringOperationStatus,
    TetheringOperationalState,
};

use crate::error::{Error, Result};

pub fn network_name() -> Option<String> {
    let name = internet().ok()?.ProfileName().ok()?.to_string();
    (!name.is_empty()).then_some(name)
}

/// Fails when this computer cannot share its connection.
pub fn is_on() -> Result<bool> {
    Ok(manager()?.TetheringOperationalState()? == TetheringOperationalState::On)
}

pub fn set(on: bool) -> Result<()> {
    let manager = manager()?;
    let result = if on {
        manager.StartTetheringAsync()?.join()?
    } else {
        manager.StopTetheringAsync()?.join()?
    };
    match result.Status()? {
        TetheringOperationStatus::Success => Ok(()),
        _ => Err(Error::message("Windows could not switch the hotspot")),
    }
}

fn manager() -> Result<Manager> {
    let profile = internet()?;
    if Manager::GetTetheringCapabilityFromConnectionProfile(&profile)?
        != TetheringCapability::Enabled
    {
        return Err(Error::message("a hotspot is not available"));
    }
    Ok(Manager::CreateFromConnectionProfile(&profile)?)
}

/// Windows reports "not connected" as an error.
fn internet() -> Result<ConnectionProfile> {
    Ok(NetworkInformation::GetInternetConnectionProfile()?)
}
