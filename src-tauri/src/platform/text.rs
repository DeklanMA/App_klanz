use windows::core::PWSTR;
use windows::Win32::System::Com::CoTaskMemFree;

/// Decodes a UTF-16 buffer up to its first NUL.
pub fn from_wide(buffer: &[u16]) -> String {
    let end = buffer
        .iter()
        .position(|&unit| unit == 0)
        .unwrap_or(buffer.len());
    String::from_utf16_lossy(&buffer[..end])
}

/// Converts and frees a string the shell allocated for us.
pub fn take_shell_string(text: PWSTR) -> Option<String> {
    if text.is_null() {
        return None;
    }
    // SAFETY: the shell returns NUL-terminated strings owned by the caller.
    unsafe {
        let value = text.to_string().ok();
        CoTaskMemFree(Some(text.as_ptr().cast()));
        value.filter(|value| !value.is_empty())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stops_at_the_first_nul() {
        assert_eq!(from_wide(&[72, 105, 0, 88]), "Hi");
        assert_eq!(from_wide(&[72, 105]), "Hi");
    }
}
