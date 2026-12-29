use std::path::{Path, PathBuf};

use windows::core::{w, HSTRING, PWSTR};
use windows::Win32::Foundation::CloseHandle;
use windows::Win32::Storage::FileSystem::{
    GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW,
};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
};

use super::text::from_wide;

pub fn path_of(process: u32) -> Option<PathBuf> {
    let mut buffer = [0u16; 1024];
    let mut length = buffer.len() as u32;
    // SAFETY: the handle is closed before returning; `length` is the capacity.
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, process).ok()?;
        let result = QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            PWSTR(buffer.as_mut_ptr()),
            &mut length,
        );
        let _ = CloseHandle(handle);
        result.ok()?;
    }
    Some(PathBuf::from(from_wide(&buffer)))
}

/// The product's own name, such as "Visual Studio Code" for `Code.exe`.
pub fn display_name(path: &Path) -> String {
    description(path)
        .map(|name| name.trim().trim_end_matches(".exe").to_owned())
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| {
            path.file_stem()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned()
        })
}

fn description(path: &Path) -> Option<String> {
    let file = HSTRING::from(path);
    // SAFETY: every pointer returned by VerQueryValueW points into `data`,
    // which outlives its use, and the reported lengths are respected.
    unsafe {
        let size = GetFileVersionInfoSizeW(&file, None);
        if size == 0 {
            return None;
        }
        let mut data = vec![0u8; size as usize];
        GetFileVersionInfoW(&file, None, size, data.as_mut_ptr().cast()).ok()?;

        let (mut value, mut length) = (std::ptr::null_mut(), 0);
        let translation = w!(r"\VarFileInfo\Translation");
        VerQueryValueW(data.as_ptr().cast(), translation, &mut value, &mut length)
            .as_bool()
            .then_some(())?;
        if length < 4 {
            return None;
        }
        let [language, codepage] = value.cast::<[u16; 2]>().read_unaligned();
        let query = HSTRING::from(format!(
            r"\StringFileInfo\{language:04x}{codepage:04x}\FileDescription"
        ));
        VerQueryValueW(data.as_ptr().cast(), &query, &mut value, &mut length)
            .as_bool()
            .then_some(())?;
        let text = std::slice::from_raw_parts(value.cast::<u16>(), length as usize);
        Some(from_wide(text))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_programs() {
        let explorer = Path::new(r"C:\Windows\explorer.exe");
        assert!(display_name(explorer).contains("Explorer"));
        assert_eq!(display_name(Path::new(r"C:\none\Tool.exe")), "Tool");
        assert!(path_of(std::process::id()).is_some());
    }
}
