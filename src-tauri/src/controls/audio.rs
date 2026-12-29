//! Per-app volume and the choice of playback device.

use std::collections::BTreeMap;

use serde::Serialize;
use windows::core::{
    interface, IUnknown, IUnknown_Vtbl, Interface, BOOL, GUID, HRESULT, HSTRING, PCWSTR,
};
use windows::Win32::Devices::FunctionDiscovery::{
    PKEY_DeviceInterface_FriendlyName, PKEY_Device_DeviceDesc,
};
use windows::Win32::Media::Audio::{
    eCommunications, eConsole, eMultimedia, eRender, AudioSessionStateExpired, ERole,
    IAudioSessionControl2, IAudioSessionManager2, IMMDevice, IMMDeviceEnumerator,
    ISimpleAudioVolume, MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
};
use windows::Win32::System::Com::StructuredStorage::PropVariantToStringAlloc;
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL, STGM_READ};
use windows::Win32::UI::Shell::PropertiesSystem::IPropertyStore;

use crate::error::Result;
use crate::platform::{com::Apartment, executable, text};

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Mixer {
    pub apps: Vec<AppVolume>,
    pub outputs: Vec<Output>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct AppVolume {
    /// Path of the program; an app may own several audio sessions.
    pub id: String,
    pub name: String,
    /// 0 to 100.
    pub level: u8,
    pub muted: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Output {
    pub id: String,
    pub name: String,
    pub device: String,
    pub active: bool,
}

#[tauri::command(async)]
pub fn mixer_get() -> Result<Mixer> {
    let _apartment = Apartment::enter();
    // SAFETY: COM is initialised for the duration of the calls.
    unsafe {
        let devices = devices()?;
        Ok(Mixer {
            apps: apps(&devices)?,
            outputs: outputs(&devices)?,
        })
    }
}

/// Changes whichever of the two is given, for all sessions of the app.
#[tauri::command(async)]
pub fn mixer_set(id: String, level: Option<u8>, muted: Option<bool>) -> Result<()> {
    let _apartment = Apartment::enter();
    // SAFETY: COM is initialised; a null event context is allowed.
    unsafe {
        for (path, volume) in sessions(&devices()?)? {
            if path != id {
                continue;
            }
            if let Some(level) = level {
                volume.SetMasterVolume(f32::from(level.min(100)) / 100.0, std::ptr::null())?;
            }
            if let Some(muted) = muted {
                volume.SetMute(muted, std::ptr::null())?;
            }
        }
    }
    Ok(())
}

#[tauri::command(async)]
pub fn output_select(id: String) -> Result<()> {
    let _apartment = Apartment::enter();
    let id = HSTRING::from(id);
    // SAFETY: COM is initialised and `id` outlives the calls.
    unsafe {
        let policy: IPolicyConfig = CoCreateInstance(&POLICY_CONFIG, None, CLSCTX_ALL)?;
        for role in [eConsole, eMultimedia, eCommunications] {
            policy
                .set_default_endpoint(PCWSTR(id.as_ptr()), role)
                .ok()?;
        }
    }
    Ok(())
}

unsafe fn devices() -> Result<IMMDeviceEnumerator> {
    Ok(CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?)
}

unsafe fn apps(devices: &IMMDeviceEnumerator) -> Result<Vec<AppVolume>> {
    let mut apps = BTreeMap::new();
    for (id, volume) in sessions(devices)? {
        let level = (volume.GetMasterVolume()? * 100.0).round() as u8;
        let muted = volume.GetMute()?.as_bool();
        apps.entry(id.clone()).or_insert_with(|| AppVolume {
            name: executable::display_name(id.as_ref()),
            id,
            level,
            muted,
        });
    }
    Ok(apps.into_values().collect())
}

/// Sessions of ordinary programs on the default device, by program path.
unsafe fn sessions(devices: &IMMDeviceEnumerator) -> Result<Vec<(String, ISimpleAudioVolume)>> {
    let device = devices.GetDefaultAudioEndpoint(eRender, eConsole)?;
    let manager: IAudioSessionManager2 = device.Activate(CLSCTX_ALL, None)?;
    let list = manager.GetSessionEnumerator()?;
    let mut found = Vec::new();
    for index in 0..list.GetCount()? {
        let session: IAudioSessionControl2 = list.GetSession(index)?.cast()?;
        // S_OK means yes here, S_FALSE no.
        let is_system = session.IsSystemSoundsSession().0 == 0;
        if is_system || session.GetState()? == AudioSessionStateExpired {
            continue;
        }
        if let Some(path) = executable::path_of(session.GetProcessId()?) {
            found.push((path.to_string_lossy().into_owned(), session.cast()?));
        }
    }
    Ok(found)
}

unsafe fn outputs(devices: &IMMDeviceEnumerator) -> Result<Vec<Output>> {
    let current = device_id(&devices.GetDefaultAudioEndpoint(eRender, eConsole)?);
    let list = devices.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)?;
    let mut outputs = Vec::new();
    for index in 0..list.GetCount()? {
        let device = list.Item(index)?;
        let Some(id) = device_id(&device) else {
            continue;
        };
        let properties = device.OpenPropertyStore(STGM_READ)?;
        outputs.push(Output {
            active: current.as_ref() == Some(&id),
            id,
            name: string(&properties, &PKEY_Device_DeviceDesc),
            device: string(&properties, &PKEY_DeviceInterface_FriendlyName),
        });
    }
    Ok(outputs)
}

unsafe fn device_id(device: &IMMDevice) -> Option<String> {
    text::take_shell_string(device.GetId().ok()?)
}

unsafe fn string(
    properties: &IPropertyStore,
    key: &windows::Win32::Foundation::PROPERTYKEY,
) -> String {
    properties
        .GetValue(key)
        .and_then(|value| PropVariantToStringAlloc(&value))
        .ok()
        .and_then(text::take_shell_string)
        .unwrap_or_default()
}

const POLICY_CONFIG: GUID = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);

/// Undocumented, but the only way to change the default device; stable since
/// Windows 7. Only the position of the last method matters here.
#[interface("f8679f50-850a-41cf-9c72-430f290290c8")]
unsafe trait IPolicyConfig: IUnknown {
    fn get_mix_format(&self, id: PCWSTR, format: *mut *mut u8) -> HRESULT;
    fn get_device_format(&self, id: PCWSTR, default: BOOL, format: *mut *mut u8) -> HRESULT;
    fn reset_device_format(&self, id: PCWSTR) -> HRESULT;
    fn set_device_format(&self, id: PCWSTR, endpoint: *mut u8, mix: *mut u8) -> HRESULT;
    fn get_processing_period(&self, id: PCWSTR, default: BOOL, a: *mut i64, b: *mut i64)
        -> HRESULT;
    fn set_processing_period(&self, id: PCWSTR, period: *mut i64) -> HRESULT;
    fn get_share_mode(&self, id: PCWSTR, mode: *mut u8) -> HRESULT;
    fn set_share_mode(&self, id: PCWSTR, mode: *mut u8) -> HRESULT;
    fn get_property_value(
        &self,
        id: PCWSTR,
        store: BOOL,
        key: *const u8,
        value: *mut u8,
    ) -> HRESULT;
    fn set_property_value(
        &self,
        id: PCWSTR,
        store: BOOL,
        key: *const u8,
        value: *mut u8,
    ) -> HRESULT;
    fn set_default_endpoint(&self, id: PCWSTR, role: ERole) -> HRESULT;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn at_most_one_output_is_active() {
        // Build machines may have no audio device at all.
        if let Ok(mixer) = mixer_get() {
            let active = mixer.outputs.iter().filter(|output| output.active);
            assert_eq!(active.count(), 1);
            assert!(mixer.outputs.iter().all(|output| !output.name.is_empty()));
        }
    }
}
