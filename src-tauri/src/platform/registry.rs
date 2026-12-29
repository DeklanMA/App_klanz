use windows::core::{HSTRING, PWSTR};
use windows::Win32::System::Registry::{
    RegCloseKey, RegEnumKeyExW, RegGetValueW, RegOpenKeyExW, RegSetKeyValueW, HKEY,
    HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, REG_BINARY, RRF_RT_REG_BINARY,
    RRF_RT_REG_DWORD, RRF_RT_REG_SZ,
};

/// Reads a string value from `HKEY_LOCAL_MACHINE`.
pub fn machine_string(key: &str, name: &str) -> Option<String> {
    let mut buffer = [0u16; 256];
    let mut bytes = size_of_val(&buffer) as u32;
    // SAFETY: `bytes` describes the exact capacity of `buffer`.
    let status = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            &HSTRING::from(key),
            &HSTRING::from(name),
            RRF_RT_REG_SZ,
            None,
            Some(buffer.as_mut_ptr().cast()),
            Some(&mut bytes),
        )
    };
    status
        .is_ok()
        .then(|| super::text::from_wide(&buffer).trim().to_owned())
}

/// Reads a binary value from `HKEY_CURRENT_USER`.
pub fn user_binary(key: &str, name: &str) -> Option<Vec<u8>> {
    let (key, name) = (HSTRING::from(key), HSTRING::from(name));
    let read = |buffer: Option<*mut core::ffi::c_void>, bytes: &mut u32| {
        // SAFETY: `bytes` holds the capacity of `buffer`, or there is none.
        unsafe {
            RegGetValueW(
                HKEY_CURRENT_USER,
                &key,
                &name,
                RRF_RT_REG_BINARY,
                None,
                buffer,
                Some(bytes),
            )
        }
    };
    let mut bytes = 0;
    read(None, &mut bytes).ok().ok()?;
    let mut data = vec![0u8; bytes as usize];
    read(Some(data.as_mut_ptr().cast()), &mut bytes).ok().ok()?;
    data.truncate(bytes as usize);
    Some(data)
}

/// Overwrites a binary value in `HKEY_CURRENT_USER`.
pub fn set_user_binary(key: &str, name: &str, data: &[u8]) -> windows::core::Result<()> {
    // SAFETY: pointer and length describe `data`.
    unsafe {
        RegSetKeyValueW(
            HKEY_CURRENT_USER,
            &HSTRING::from(key),
            &HSTRING::from(name),
            REG_BINARY.0,
            Some(data.as_ptr().cast()),
            data.len() as u32,
        )
        .ok()
    }
}

/// Reads a string value from `HKEY_CURRENT_USER`.
pub fn user_string(key: &str, name: &str) -> Option<String> {
    let mut buffer = [0u16; 1024];
    let mut bytes = size_of_val(&buffer) as u32;
    // SAFETY: `bytes` describes the exact capacity of `buffer`.
    unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            &HSTRING::from(key),
            &HSTRING::from(name),
            RRF_RT_REG_SZ,
            None,
            Some(buffer.as_mut_ptr().cast()),
            Some(&mut bytes),
        )
    }
    .is_ok()
    .then(|| super::text::from_wide(&buffer))
}

/// Names of the keys directly below one in `HKEY_CURRENT_USER`.
pub fn user_subkeys(key: &str) -> Vec<String> {
    let mut handle = HKEY::default();
    let mut names = Vec::new();
    // SAFETY: the key is closed after enumeration; `length` is the capacity.
    unsafe {
        let path = HSTRING::from(key);
        if RegOpenKeyExW(HKEY_CURRENT_USER, &path, None, KEY_READ, &mut handle).is_err() {
            return names;
        }
        loop {
            let mut buffer = [0u16; 256];
            let mut length = buffer.len() as u32;
            let name = Some(PWSTR(buffer.as_mut_ptr()));
            let index = names.len() as u32;
            if RegEnumKeyExW(handle, index, name, &mut length, None, None, None, None).is_err() {
                break;
            }
            names.push(super::text::from_wide(&buffer));
        }
        let _ = RegCloseKey(handle);
    }
    names
}

/// Reads a number from `HKEY_CURRENT_USER`.
pub fn user_dword(key: &str, name: &str) -> Option<u32> {
    let mut value = 0u32;
    let mut bytes = size_of::<u32>() as u32;
    // SAFETY: `bytes` is the exact size of `value`.
    unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            &HSTRING::from(key),
            &HSTRING::from(name),
            RRF_RT_REG_DWORD,
            None,
            Some((&raw mut value).cast()),
            Some(&mut bytes),
        )
    }
    .is_ok()
    .then_some(value)
}
