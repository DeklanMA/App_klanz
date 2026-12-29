//! Nearby Wi-Fi networks.

use serde::Serialize;
use windows::core::{GUID, HSTRING};
use windows::Win32::Foundation::{ERROR_ACCESS_DENIED, HANDLE, WIN32_ERROR};
use windows::Win32::NetworkManagement::WiFi::{
    dot11_BSS_type_infrastructure, wlan_connection_mode_profile, WlanCloseHandle, WlanConnect,
    WlanDisconnect, WlanEnumInterfaces, WlanFreeMemory, WlanGetAvailableNetworkList,
    WlanOpenHandle, WlanScan, WlanSetProfile, WLAN_AVAILABLE_NETWORK,
    WLAN_AVAILABLE_NETWORK_CONNECTED, WLAN_AVAILABLE_NETWORK_LIST, WLAN_CONNECTION_PARAMETERS,
    WLAN_INTERFACE_INFO_LIST,
};

use crate::error::{Error, Result};
use crate::platform::text::from_wide;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Network {
    pub name: String,
    /// 0 to 100.
    pub signal: u32,
    pub secured: bool,
    pub connected: bool,
    /// Windows knows the password.
    pub saved: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum Wifi {
    NoAdapter,
    /// Windows treats nearby networks as location data.
    LocationDenied,
    Ready {
        networks: Vec<Network>,
    },
}

#[tauri::command(async)]
pub fn wifi_get(scan: bool) -> Result<Wifi> {
    let Some(client) = Client::open() else {
        return Ok(Wifi::NoAdapter);
    };
    if scan {
        // Results arrive over the next seconds; the UI asks again.
        // SAFETY: handle and interface are valid while `client` lives.
        unsafe { WlanScan(client.handle, &client.interface, None, None, None) };
    }
    match client.networks() {
        Ok(networks) => Ok(Wifi::Ready { networks }),
        Err(ERROR_ACCESS_DENIED) => Ok(Wifi::LocationDenied),
        Err(error) => Err(Error::Windows(error.into())),
    }
}

/// Joins a saved network, or an unknown one with its password.
#[tauri::command(async)]
pub fn wifi_connect(name: String, password: Option<String>) -> Result<()> {
    let client = client()?;
    if let Some(password) = password {
        client.save(&name, &password)?;
    }
    let profile = HSTRING::from(name);
    let parameters = WLAN_CONNECTION_PARAMETERS {
        wlanConnectionMode: wlan_connection_mode_profile,
        strProfile: windows::core::PCWSTR(profile.as_ptr()),
        dot11BssType: dot11_BSS_type_infrastructure,
        ..Default::default()
    };
    // SAFETY: `profile` outlives the call.
    check(unsafe { WlanConnect(client.handle, &client.interface, &parameters, None) })
}

#[tauri::command(async)]
pub fn wifi_disconnect() -> Result<()> {
    let client = client()?;
    // SAFETY: handle and interface are valid while `client` lives.
    check(unsafe { WlanDisconnect(client.handle, &client.interface, None) })
}

struct Client {
    handle: HANDLE,
    interface: GUID,
}

fn client() -> Result<Client> {
    Client::open().ok_or_else(|| Error::message("no Wi-Fi adapter was found"))
}

impl Client {
    fn open() -> Option<Self> {
        const VERSION: u32 = 2;
        let (mut negotiated, mut handle) = (0, HANDLE::default());
        // SAFETY: the list is freed after its first entry was copied.
        unsafe {
            if WlanOpenHandle(VERSION, None, &mut negotiated, &mut handle) != 0 {
                return None;
            }
            let mut client = Self {
                handle,
                interface: GUID::zeroed(),
            };
            let mut list: *mut WLAN_INTERFACE_INFO_LIST = std::ptr::null_mut();
            if WlanEnumInterfaces(handle, None, &mut list) != 0 || list.is_null() {
                return None;
            }
            let found = (*list).dwNumberOfItems > 0;
            if found {
                client.interface = (*list).InterfaceInfo[0].InterfaceGuid;
            }
            WlanFreeMemory(list.cast());
            found.then_some(client)
        }
    }

    fn networks(&self) -> std::result::Result<Vec<Network>, WIN32_ERROR> {
        let mut list: *mut WLAN_AVAILABLE_NETWORK_LIST = std::ptr::null_mut();
        // SAFETY: the list holds `dwNumberOfItems` entries and is freed once.
        unsafe {
            let status =
                WlanGetAvailableNetworkList(self.handle, &self.interface, 0, None, &mut list);
            if status != 0 {
                return Err(WIN32_ERROR(status));
            }
            let entries = std::slice::from_raw_parts(
                (&raw const (*list).Network).cast::<WLAN_AVAILABLE_NETWORK>(),
                (*list).dwNumberOfItems as usize,
            );
            let networks = merge(entries.iter().filter_map(describe));
            WlanFreeMemory(list.cast());
            Ok(networks)
        }
    }

    fn save(&self, name: &str, password: &str) -> Result<()> {
        let xml = HSTRING::from(profile_xml(name, password));
        let mut reason = 0;
        // SAFETY: `xml` outlives the call.
        let status = unsafe {
            WlanSetProfile(
                self.handle,
                &self.interface,
                0,
                &xml,
                None,
                true,
                None,
                &mut reason,
            )
        };
        check(status).map_err(|_| Error::message("Windows did not accept this password"))
    }
}

impl Drop for Client {
    fn drop(&mut self) {
        // SAFETY: the handle came from WlanOpenHandle and is closed once.
        unsafe { WlanCloseHandle(self.handle, None) };
    }
}

fn check(status: u32) -> Result<()> {
    WIN32_ERROR(status).ok().map_err(Error::Windows)
}

fn describe(network: &WLAN_AVAILABLE_NETWORK) -> Option<Network> {
    let ssid = &network.dot11Ssid;
    let name = ssid.ucSSID.get(..ssid.uSSIDLength as usize)?;
    // Hidden networks have an empty name.
    (!name.is_empty()).then(|| Network {
        name: String::from_utf8_lossy(name).into_owned(),
        signal: network.wlanSignalQuality,
        secured: network.bSecurityEnabled.as_bool(),
        connected: network.dwFlags & WLAN_AVAILABLE_NETWORK_CONNECTED != 0,
        saved: !from_wide(&network.strProfileName).is_empty(),
    })
}

/// A saved network is listed twice: with and without its profile.
fn merge(networks: impl Iterator<Item = Network>) -> Vec<Network> {
    let mut merged: Vec<Network> = Vec::new();
    for network in networks {
        match merged.iter_mut().find(|known| known.name == network.name) {
            Some(known) => {
                known.signal = known.signal.max(network.signal);
                known.connected |= network.connected;
                known.saved |= network.saved;
            }
            None => merged.push(network),
        }
    }
    merged.sort_by_key(|network| (!network.connected, std::cmp::Reverse(network.signal)));
    merged
}

fn profile_xml(name: &str, password: &str) -> String {
    let (name, password) = (escape(name), escape(password));
    format!(
        r#"<?xml version="1.0"?>
<WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1">
<name>{name}</name><SSIDConfig><SSID><name>{name}</name></SSID></SSIDConfig>
<connectionType>ESS</connectionType><connectionMode>auto</connectionMode>
<MSM><security>
<authEncryption><authentication>WPA2PSK</authentication><encryption>AES</encryption><useOneX>false</useOneX></authEncryption>
<sharedKey><keyType>passPhrase</keyType><protected>false</protected><keyMaterial>{password}</keyMaterial></sharedKey>
</security></MSM></WLANProfile>"#
    )
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn merges_duplicates_and_puts_the_current_network_first() {
        let network = |name: &str, signal, connected, saved| Network {
            name: name.into(),
            signal,
            secured: true,
            connected,
            saved,
        };
        let merged = merge(
            [
                network("Near", 90, false, false),
                network("Home", 50, true, true),
                network("Home", 60, false, false),
            ]
            .into_iter(),
        );
        assert_eq!(
            merged,
            [
                network("Home", 60, true, true),
                network("Near", 90, false, false)
            ]
        );
    }

    #[test]
    fn profiles_escape_markup() {
        let xml = profile_xml("A&B", "<pass>");
        assert!(xml.contains("<name>A&amp;B</name>"));
        assert!(xml.contains("<keyMaterial>&lt;pass&gt;</keyMaterial>"));
    }
}
