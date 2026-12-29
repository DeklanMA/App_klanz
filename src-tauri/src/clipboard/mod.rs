//! Clipboard history. Nothing is recorded until the user turns it on, and
//! what password managers mark as private is always left out.

mod store;
mod system;

use std::path::Path;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

use crate::error::{Error, Result};
use crate::feed::Feed;
use crate::settings::model::Clipboard as Preferences;
use store::Store;

const MAX_ITEMS: usize = 60;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Text,
    Link,
    Image,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    pub id: String,
    pub kind: Kind,
    /// Empty for images.
    pub text: String,
    pub pinned: bool,
    /// Unix time in milliseconds.
    pub at: u64,
}

/// What was just copied.
#[derive(Debug, Clone, PartialEq)]
pub enum Content {
    Text(String),
    /// PNG
    Image(Arc<[u8]>),
}

struct Entry {
    item: Item,
    image: Option<Arc<[u8]>>,
}

pub type ClipboardFeed = Feed<Vec<Item>>;

pub fn feed() -> ClipboardFeed {
    Feed::new("clipboard:changed", Vec::new())
}

#[derive(Default)]
struct Memory {
    entries: Vec<Entry>,
    store: Option<Store>,
    saving: bool,
}

#[derive(Default)]
pub struct History(Mutex<Memory>);

impl History {
    fn lock(&self) -> MutexGuard<'_, Memory> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn open(&self, folder: &Path) {
        self.lock().store = Some(Store::new(folder.join("clipboard")));
    }

    pub fn image(&self, id: &str) -> Result<Arc<[u8]>> {
        self.lock()
            .entries
            .iter()
            .find(|entry| entry.item.id == id)
            .and_then(|entry| entry.image.clone())
            .ok_or_else(|| Error::message("this image is no longer in the history"))
    }

    fn items(&self) -> Vec<Item> {
        let state = self.lock();
        state
            .entries
            .iter()
            .map(|entry| entry.item.clone())
            .collect()
    }

    /// Runs a change, saves the result if wanted and tells every window.
    fn change(&self, app: &AppHandle, change: impl FnOnce(&mut Vec<Entry>)) {
        {
            let mut state = self.lock();
            change(&mut state.entries);
            if state.saving {
                state.save();
            }
        }
        app.state::<ClipboardFeed>().publish(app, self.items());
    }

    fn add(&self, app: &AppHandle, content: Content) {
        self.change(app, |entries| insert(entries, content, store::now()));
    }
}

impl Memory {
    fn save(&self) {
        let Some(store) = &self.store else { return };
        let entries = self.entries.iter();
        let result = store.save(entries.map(|entry| (&entry.item, entry.image.as_deref())));
        if let Err(error) = result {
            eprintln!("clipboard: could not be saved: {error}");
        }
    }
}

/// Puts the newest first; copying something again only moves it up.
fn insert(entries: &mut Vec<Entry>, content: Content, now: u64) {
    let known = entries.iter().position(|entry| match &content {
        Content::Text(text) => entry.item.text == *text && entry.image.is_none(),
        Content::Image(image) => entry.image.as_ref() == Some(image),
    });
    let entry = match known {
        Some(index) => {
            let mut entry = entries.remove(index);
            entry.item.at = now;
            entry
        }
        None => {
            let (kind, text, image) = match content {
                Content::Text(text) if is_link(&text) => (Kind::Link, text, None),
                Content::Text(text) => (Kind::Text, text, None),
                Content::Image(image) => (Kind::Image, String::new(), Some(image)),
            };
            // Two things cannot be copied within the same millisecond, but
            // a test may try.
            let mut id = now;
            while entries.iter().any(|entry| entry.item.id == id.to_string()) {
                id += 1;
            }
            Entry {
                item: Item {
                    id: id.to_string(),
                    kind,
                    text,
                    pinned: false,
                    at: now,
                },
                image,
            }
        }
    };
    entries.insert(0, entry);
    while entries.len() > MAX_ITEMS {
        let oldest = entries.iter().rposition(|entry| !entry.item.pinned);
        entries.remove(oldest.unwrap_or(entries.len() - 1));
    }
}

fn is_link(text: &str) -> bool {
    let text = text.trim();
    (text.starts_with("https://") || text.starts_with("http://"))
        && !text.contains(char::is_whitespace)
}

/// Safe to call after any change of the settings.
pub fn apply(app: &AppHandle, preferences: &Preferences) {
    let history = app.state::<History>();
    let saving = preferences.enabled && preferences.save;
    {
        let mut state = history.lock();
        if saving != state.saving {
            state.saving = saving;
            if saving {
                let saved = state.store.as_ref().map(Store::load).unwrap_or_default();
                for (item, image) in saved {
                    if !state.entries.iter().any(|entry| entry.item.id == item.id) {
                        state.entries.push(Entry { item, image });
                    }
                }
                state.save();
            }
        }
        // Whatever was saved before must not outlive the wish to save it.
        if !saving {
            if let Some(store) = &state.store {
                store.clear();
            }
        }
    }
    app.state::<ClipboardFeed>().publish(app, history.items());
    system::listen(app, preferences.enabled);
}

#[tauri::command]
pub fn clipboard_get(history: State<'_, History>) -> Vec<Item> {
    history.items()
}

/// Puts an item back on the clipboard.
#[tauri::command(async)]
pub fn clipboard_copy(app: AppHandle, history: State<'_, History>, id: String) -> Result<()> {
    let content = {
        let state = history.lock();
        let entry = state
            .entries
            .iter()
            .find(|entry| entry.item.id == id)
            .ok_or_else(|| Error::message("this item is no longer in the history"))?;
        match &entry.image {
            Some(image) => Content::Image(image.clone()),
            None => Content::Text(entry.item.text.clone()),
        }
    };
    system::write(&content)?;
    history.add(&app, content);
    Ok(())
}

#[tauri::command(async)]
pub fn clipboard_pin(app: AppHandle, history: State<'_, History>, id: String, pinned: bool) {
    history.change(&app, |entries| {
        for entry in entries.iter_mut().filter(|entry| entry.item.id == id) {
            entry.item.pinned = pinned;
        }
    });
}

#[tauri::command(async)]
pub fn clipboard_remove(app: AppHandle, history: State<'_, History>, id: String) {
    history.change(&app, |entries| entries.retain(|entry| entry.item.id != id));
}

/// Forgets everything, on disk too.
#[tauri::command(async)]
pub fn clipboard_clear(app: AppHandle, history: State<'_, History>) {
    history.change(&app, Vec::clear);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text(value: &str) -> Content {
        Content::Text(value.into())
    }

    #[test]
    fn copying_again_moves_up_and_keeps_the_pin() {
        let mut entries = Vec::new();
        insert(&mut entries, text("one"), 1);
        insert(&mut entries, text("https://klanz.app"), 2);
        entries[1].item.pinned = true;
        insert(&mut entries, text("one"), 3);
        assert_eq!(entries.len(), 2);
        assert_eq!(entries[0].item.text, "one");
        assert!(entries[0].item.pinned);
        assert_eq!(entries[1].item.kind, Kind::Link);
    }

    #[test]
    fn drops_the_oldest_unpinned_item() {
        let mut entries = Vec::new();
        for index in 0..MAX_ITEMS {
            insert(&mut entries, text(&index.to_string()), 1);
        }
        entries.last_mut().unwrap().item.pinned = true;
        insert(&mut entries, text("new"), 1);
        assert_eq!(entries.len(), MAX_ITEMS);
        assert_eq!(entries.last().unwrap().item.text, "0");
        assert!(!entries.iter().any(|entry| entry.item.text == "1"));
    }

    #[test]
    fn only_single_addresses_are_links() {
        assert!(is_link(" https://a.b/c "));
        assert!(!is_link("see https://a.b"));
        assert!(!is_link("https://a.b and more"));
    }
}
