use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

use serde_json::Value;

use super::model::Settings;
use super::validate::sanitize;
use crate::error::Result;

/// Owns the settings file. All windows go through this single writer.
pub struct SettingsStore {
    path: PathBuf,
    current: Mutex<Settings>,
}

impl SettingsStore {
    /// Loads the file, or returns `None` alongside defaults on first run.
    pub fn open(path: PathBuf) -> (Self, bool) {
        let loaded = read(&path);
        let first_run = loaded.is_none();
        let store = Self {
            path,
            current: Mutex::new(sanitize(loaded.unwrap_or_default())),
        };
        (store, first_run)
    }

    pub fn get(&self) -> Settings {
        self.current
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// Applies a JSON merge patch (RFC 7396) and returns `(previous, next)`.
    pub fn patch(&self, patch: &Value) -> Result<(Settings, Settings)> {
        let mut current = self.current.lock().unwrap_or_else(PoisonError::into_inner);
        let mut document = serde_json::to_value(&*current)?;
        merge(&mut document, patch);
        let next = sanitize(serde_json::from_value(document)?);
        if next != *current {
            write(&self.path, &next)?;
        }
        let previous = std::mem::replace(&mut *current, next.clone());
        Ok((previous, next))
    }
}

fn read(path: &Path) -> Option<Settings> {
    let text = fs::read_to_string(path).ok()?;
    match serde_json::from_str(&text) {
        Ok(settings) => Some(settings),
        Err(error) => {
            eprintln!("settings: ignoring unreadable file: {error}");
            // Keep the original so a manual edit gone wrong can be recovered.
            let _ = fs::copy(path, path.with_extension("invalid.json"));
            None
        }
    }
}

/// Writes through a temporary file so a crash never leaves half a document.
fn write(path: &Path, settings: &Settings) -> Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let temporary = path.with_extension("tmp");
    fs::write(&temporary, serde_json::to_vec_pretty(settings)?)?;
    fs::rename(&temporary, path)?;
    Ok(())
}

fn merge(target: &mut Value, patch: &Value) {
    let (Value::Object(target), Value::Object(patch)) = (&mut *target, patch) else {
        *target = patch.clone();
        return;
    };
    for (key, value) in patch {
        if value.is_null() {
            target.remove(key);
        } else {
            merge(target.entry(key.clone()).or_insert(Value::Null), value);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn patches_only_what_is_given_and_persists() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("nested/settings.json");
        let (store, first_run) = SettingsStore::open(path.clone());
        assert!(first_run);

        let (previous, next) = store
            .patch(&json!({ "dock": { "iconSize": 64 }, "widgets": { "locked": true } }))
            .unwrap();
        assert_eq!(previous.dock.icon_size, 48);
        assert_eq!(next.dock.icon_size, 64);
        assert_eq!(next.dock.magnification, previous.dock.magnification);

        let (reopened, first_run) = SettingsStore::open(path);
        assert!(!first_run);
        assert_eq!(reopened.get(), next);
    }

    #[test]
    fn rejects_patches_of_the_wrong_type() {
        let directory = tempfile::tempdir().unwrap();
        let (store, _) = SettingsStore::open(directory.path().join("settings.json"));
        assert!(store
            .patch(&json!({ "dock": { "iconSize": "big" } }))
            .is_err());
        assert_eq!(store.get(), Settings::default());
    }

    #[test]
    fn null_restores_the_default() {
        let directory = tempfile::tempdir().unwrap();
        let (store, _) = SettingsStore::open(directory.path().join("settings.json"));
        store
            .patch(&json!({ "appearance": { "blur": 10 } }))
            .unwrap();
        let (_, next) = store.patch(&json!({ "appearance": null })).unwrap();
        assert_eq!(next.appearance, Settings::default().appearance);
    }

    #[test]
    fn backs_up_a_corrupt_file() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("settings.json");
        fs::write(&path, "{ nope").unwrap();
        let (store, first_run) = SettingsStore::open(path.clone());
        assert!(first_run);
        assert_eq!(store.get(), Settings::default());
        assert!(path.with_extension("invalid.json").exists());
    }
}
