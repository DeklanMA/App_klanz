use std::path::Path;

use windows::core::{w, HSTRING};
use windows::Win32::UI::Shell::{
    ILCreateFromPathW, ILFree, SHOpenFolderAndSelectItems, ShellExecuteW,
};
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

use crate::error::{Error, Result};
use crate::platform::{com::Apartment, input};

/// Shell name for an item: absolute paths and `shell:` locations stand for
/// themselves, anything else is an `AppsFolder` identifier.
pub fn shell_name(id: &str) -> String {
    if Path::new(id).is_absolute() || id.starts_with("shell:") {
        id.to_owned()
    } else {
        format!(r"shell:AppsFolder\{id}")
    }
}

/// Opens an application, file or folder.
pub fn open(id: &str) -> Result<()> {
    execute(&shell_name(id))
}

/// Opens anything the Run dialog understands, including `ms-settings:` links.
pub fn execute(target: &str) -> Result<()> {
    let _apartment = Apartment::enter();
    input::claim_foreground_rights();
    // SAFETY: all strings outlive the call.
    let code = unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            &HSTRING::from(target),
            None,
            None,
            SW_SHOWNORMAL,
        )
    };
    // Documented contract: values above 32 mean success.
    if code.0 as usize > 32 {
        Ok(())
    } else {
        Err(Error::message(format!("Windows could not open {target}")))
    }
}

/// Selects the item in File Explorer.
pub fn reveal(path: &Path) -> Result<()> {
    let _apartment = Apartment::enter();
    input::claim_foreground_rights();
    // SAFETY: the item list is freed after use.
    unsafe {
        let item = ILCreateFromPathW(&HSTRING::from(path));
        if item.is_null() {
            return Err(Error::message(format!("{} was not found", path.display())));
        }
        let result = SHOpenFolderAndSelectItems(item, None, 0);
        ILFree(Some(item));
        Ok(result?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tells_paths_from_identifiers() {
        assert_eq!(shell_name(r"C:\a b.txt"), r"C:\a b.txt");
        assert_eq!(shell_name("shell:Downloads"), "shell:Downloads");
        assert_eq!(shell_name("Chrome"), r"shell:AppsFolder\Chrome");
    }
}
