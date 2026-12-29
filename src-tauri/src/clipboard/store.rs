//! Keeps the history on disk, encrypted for the current Windows account.

use std::collections::HashSet;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use windows::Win32::Foundation::{LocalFree, HLOCAL};
use windows::Win32::Security::Cryptography::{
    CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
};

use super::Item;
use crate::error::Result;

const INDEX: &str = "items";

pub struct Store {
    folder: PathBuf,
}

impl Store {
    pub fn new(folder: PathBuf) -> Self {
        Self { folder }
    }

    pub fn load(&self) -> Vec<(Item, Option<Arc<[u8]>>)> {
        let read = |name: &str| unprotect(&fs::read(self.folder.join(name)).ok()?);
        let items: Vec<Item> = read(INDEX)
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default();
        items
            .into_iter()
            .filter_map(|item| {
                if item.kind != super::Kind::Image {
                    return Some((item, None));
                }
                let image = read(&item.id)?;
                Some((item, Some(image.into())))
            })
            .collect()
    }

    pub fn save<'a>(
        &self,
        entries: impl Iterator<Item = (&'a Item, Option<&'a [u8]>)>,
    ) -> Result<()> {
        fs::create_dir_all(&self.folder)?;
        let mut items = Vec::new();
        let mut wanted = HashSet::from([INDEX.to_owned()]);
        for (item, image) in entries {
            if let Some(image) = image {
                // An image never changes, so it is only written once.
                let path = self.folder.join(&item.id);
                if !path.exists() {
                    fs::write(path, protect(image)?)?;
                }
                wanted.insert(item.id.clone());
            }
            items.push(item);
        }
        fs::write(
            self.folder.join(INDEX),
            protect(&serde_json::to_vec(&items)?)?,
        )?;
        for file in fs::read_dir(&self.folder)?.flatten() {
            if !wanted.contains(file.file_name().to_string_lossy().as_ref()) {
                fs::remove_file(file.path())?;
            }
        }
        Ok(())
    }

    pub fn clear(&self) {
        if self.folder.exists() {
            if let Err(error) = fs::remove_dir_all(&self.folder) {
                eprintln!("clipboard: could not remove the saved history: {error}");
            }
        }
    }
}

pub fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as u64)
}

fn protect(data: &[u8]) -> Result<Vec<u8>> {
    let mut output = CRYPT_INTEGER_BLOB::default();
    // SAFETY: `blob` only borrows `data`, which the call does not modify.
    unsafe {
        CryptProtectData(
            &blob(data),
            None,
            None,
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut output,
        )?;
        Ok(take(output))
    }
}

fn unprotect(data: &[u8]) -> Option<Vec<u8>> {
    let mut output = CRYPT_INTEGER_BLOB::default();
    // SAFETY: as in `protect`.
    unsafe {
        CryptUnprotectData(
            &blob(data),
            None,
            None,
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut output,
        )
        .ok()?;
        Some(take(output))
    }
}

fn blob(data: &[u8]) -> CRYPT_INTEGER_BLOB {
    CRYPT_INTEGER_BLOB {
        cbData: data.len() as u32,
        pbData: data.as_ptr().cast_mut(),
    }
}

/// Copies and frees a buffer the system allocated for us.
unsafe fn take(output: CRYPT_INTEGER_BLOB) -> Vec<u8> {
    let data = std::slice::from_raw_parts(output.pbData, output.cbData as usize).to_vec();
    LocalFree(Some(HLOCAL(output.pbData.cast())));
    data
}

#[cfg(test)]
mod tests {
    use super::super::Kind;
    use super::*;

    #[test]
    fn survives_a_restart_without_plain_text_on_disk() {
        let folder = tempfile::tempdir().unwrap();
        let store = Store::new(folder.path().join("clipboard"));
        let item = |id: &str, kind, text: &str| Item {
            id: id.into(),
            kind,
            text: text.into(),
            pinned: false,
            at: 1,
        };
        let note = item("1", Kind::Text, "very secret");
        let picture = item("2", Kind::Image, "");
        store
            .save([(&note, None), (&picture, Some(&b"png"[..]))].into_iter())
            .unwrap();
        let raw = fs::read(store.folder.join(INDEX)).unwrap();
        assert!(!raw.windows(6).any(|part| part == b"secret"));

        let loaded = store.load();
        assert_eq!(loaded[0].0, note);
        assert_eq!(loaded[1].1.as_deref(), Some(&b"png"[..]));

        store.save([(&note, None)].into_iter()).unwrap();
        assert!(!store.folder.join("2").exists());
        store.clear();
        assert!(store.load().is_empty());
    }
}
