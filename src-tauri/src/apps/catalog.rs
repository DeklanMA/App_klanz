use std::path::{Path, PathBuf};
use std::sync::{Arc, PoisonError, RwLock};

use serde::Serialize;
use windows::core::{w, Interface};
use windows::Win32::Storage::EnhancedStorage::PKEY_Link_TargetParsingPath;
use windows::Win32::UI::Shell::{
    BHID_EnumItems, IEnumShellItems, IShellItem, IShellItem2, SHCreateItemFromParsingName,
    SIGDN_NORMALDISPLAY, SIGDN_PARENTRELATIVEPARSING,
};

use crate::error::Result;
use crate::platform::{com::Apartment, text};

pub const EXPLORER_ID: &str = "Microsoft.Windows.Explorer";
const EXPLORER_PATH: &str = r"C:\Windows\explorer.exe";

#[derive(Debug, Clone, Serialize)]
pub struct App {
    /// Identifier inside the shell's `AppsFolder`.
    pub id: String,
    pub name: String,
    /// Executable behind the entry, when it is a classic application.
    #[serde(skip)]
    pub target: Option<PathBuf>,
}

/// Snapshot of installed applications, both classic and packaged.
#[derive(Default)]
pub struct Catalog(RwLock<Arc<[App]>>);

impl Catalog {
    pub fn apps(&self) -> Arc<[App]> {
        self.0
            .read()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    pub fn refresh(&self) -> Result<()> {
        let apps = enumerate()?;
        *self.0.write().unwrap_or_else(PoisonError::into_inner) = apps.into();
        Ok(())
    }
}

/// Finds the app a window belongs to: by identifier first, then executable.
pub fn find<'a>(apps: &'a [App], id: Option<&str>, exe: Option<&Path>) -> Option<&'a App> {
    let by_id = id.and_then(|id| apps.iter().find(|app| app.id.eq_ignore_ascii_case(id)));
    by_id.or_else(|| {
        let exe = exe?.as_os_str();
        // Folder windows carry no identifier, and Explorer's own entry has no
        // target, yet other entries may point at the same executable.
        if exe.eq_ignore_ascii_case(EXPLORER_PATH) {
            return find(apps, Some(EXPLORER_ID), None);
        }
        apps.iter().find(|app| {
            app.target
                .as_ref()
                .is_some_and(|target| target.as_os_str().eq_ignore_ascii_case(exe))
        })
    })
}

fn enumerate() -> Result<Vec<App>> {
    let _apartment = Apartment::enter();
    let mut apps = Vec::new();
    // SAFETY: COM is initialised and every returned string is freed once.
    unsafe {
        let folder: IShellItem = SHCreateItemFromParsingName(w!("shell:AppsFolder"), None)?;
        let items: IEnumShellItems = folder.BindToHandler(None, &BHID_EnumItems)?;
        loop {
            let mut next = [None];
            if items.Next(&mut next, None).is_err() {
                break;
            }
            let [Some(item)] = next else { break };
            apps.extend(describe(&item));
        }
    }
    apps.sort_by_cached_key(|app| app.name.to_lowercase());
    Ok(apps)
}

unsafe fn describe(item: &IShellItem) -> Option<App> {
    let name = text::take_shell_string(item.GetDisplayName(SIGDN_NORMALDISPLAY).ok()?)?;
    let id = text::take_shell_string(item.GetDisplayName(SIGDN_PARENTRELATIVEPARSING).ok()?)?;
    let target = item
        .cast::<IShellItem2>()
        .and_then(|item| item.GetString(&PKEY_Link_TargetParsingPath))
        .ok()
        .and_then(text::take_shell_string)
        .map(PathBuf::from);
    is_application(&name, &id, target.as_deref()).then_some(App { id, name, target })
}

/// The Start menu also lists manuals, websites and uninstallers.
fn is_application(name: &str, id: &str, target: Option<&Path>) -> bool {
    const DOCUMENTS: [&str; 9] = [
        "txt", "chm", "url", "htm", "html", "pdf", "rtf", "md", "hlp",
    ];
    let is_document = |path: &Path| {
        path.extension().is_some_and(|ext| {
            DOCUMENTS
                .iter()
                .any(|known| ext.eq_ignore_ascii_case(known))
        })
    };
    !name.to_lowercase().starts_with("uninstall")
        && !id.starts_with("http")
        && !target.is_some_and(is_document)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn app(id: &str, target: Option<&str>) -> App {
        App {
            id: id.into(),
            name: id.into(),
            target: target.map(PathBuf::from),
        }
    }

    #[test]
    fn matches_by_id_before_executable() {
        let apps = [
            app("Chrome", Some(r"C:\Apps\chrome.exe")),
            app("Mail", Some(r"C:\Apps\mail.exe")),
        ];
        let exe = Path::new(r"c:\apps\CHROME.exe");
        assert_eq!(find(&apps, Some("mail"), Some(exe)).unwrap().id, "Mail");
        assert_eq!(find(&apps, Some("other"), Some(exe)).unwrap().id, "Chrome");
        assert!(find(&apps, None, None).is_none());
    }

    #[test]
    fn skips_documents_and_uninstallers() {
        assert!(is_application("Git", "git", Some(Path::new("git.exe"))));
        assert!(!is_application("Uninstall Git", "u", None));
        assert!(!is_application("Site", "https://a.b", None));
        assert!(!is_application("Help", "h", Some(Path::new("help.CHM"))));
    }

    #[test]
    fn finds_installed_applications() {
        let apps = enumerate().unwrap();
        assert!(apps.iter().any(|app| app.id == EXPLORER_ID));
    }

    #[test]
    fn folder_windows_belong_to_explorer() {
        let apps = [app("Shortcut", Some(EXPLORER_PATH)), app(EXPLORER_ID, None)];
        let exe = Path::new(r"C:\WINDOWS\Explorer.EXE");
        assert_eq!(find(&apps, None, Some(exe)).unwrap().id, EXPLORER_ID);
    }
}
