//! "Do not disturb". Windows has no public API to change it; this is the
//! interface its own settings page uses, unchanged since Windows 10.

use windows::core::{interface, IUnknown, IUnknown_Vtbl, GUID, HRESULT, HSTRING, PCWSTR, PWSTR};
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_LOCAL_SERVER};

use crate::error::Result;
use crate::platform::{com::Apartment, text};

const QUIET_HOURS_SETTINGS: GUID = GUID::from_u128(0xf53321fa_34f8_4b7f_b9a3_361877cb94cf);
const OFF: &str = "Microsoft.QuietHoursProfile.Unrestricted";
const ON: &str = "Microsoft.QuietHoursProfile.PriorityOnly";

#[interface("6bff4732-81ec-4ffb-ae67-b6c1bc29631f")]
unsafe trait IQuietHoursSettings: IUnknown {
    fn user_selected_profile(&self, profile: *mut PWSTR) -> HRESULT;
    fn set_user_selected_profile(&self, profile: PCWSTR) -> HRESULT;
}

pub fn is_on() -> Result<bool> {
    let _apartment = Apartment::enter();
    let mut profile = PWSTR::null();
    // SAFETY: COM is initialised, and the returned string is freed below.
    unsafe { settings()?.user_selected_profile(&mut profile).ok()? };
    Ok(text::take_shell_string(profile).is_some_and(|profile| profile != OFF))
}

pub fn set(on: bool) -> Result<()> {
    let _apartment = Apartment::enter();
    let profile = HSTRING::from(if on { ON } else { OFF });
    // SAFETY: COM is initialised and `profile` outlives the call.
    unsafe {
        settings()?
            .set_user_selected_profile(PCWSTR(profile.as_ptr()))
            .ok()?;
    }
    Ok(())
}

unsafe fn settings() -> Result<IQuietHoursSettings> {
    Ok(CoCreateInstance(
        &QUIET_HOURS_SETTINGS,
        None,
        CLSCTX_LOCAL_SERVER,
    )?)
}
