//! Follows browser downloads by watching for their partial files. Browsers do
//! not publish a total size, so progress is reported as bytes and speed.

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::mpsc::channel;
use std::thread;
use std::time::{Duration, Instant};

use notify::{RecursiveMode, Watcher};
use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use crate::error::{Error, Result};
use crate::feed::Feed;

const PARTIAL_EXTENSIONS: [&str; 4] = ["crdownload", "part", "partial", "opdownload"];
const INTERVAL: Duration = Duration::from_secs(1);
/// Paused and abandoned downloads stop being reported after this long.
const STALLED: Duration = Duration::from_secs(20);

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Download {
    /// Absent while the browser still uses a placeholder name.
    pub name: Option<String>,
    pub bytes: u64,
    pub bytes_per_second: u64,
}

pub type DownloadFeed = Feed<Vec<Download>>;

pub fn feed() -> DownloadFeed {
    Feed::new("downloads:changed", Vec::new())
}

#[tauri::command]
pub fn downloads_get(feed: State<'_, DownloadFeed>) -> Vec<Download> {
    feed.current()
}

pub fn start(app: AppHandle) {
    thread::spawn(move || {
        if let Err(error) = watch(&app) {
            eprintln!("downloads: not available: {error}");
        }
    });
}

fn watch(app: &AppHandle) -> Result<()> {
    let folder = app.path().download_dir()?;
    let (sender, events) = channel();
    let mut watcher = notify::recommended_watcher(move |_| {
        let _ = sender.send(());
    })
    .map_err(Error::message)?;
    watcher
        .watch(&folder, RecursiveMode::NonRecursive)
        .map_err(Error::message)?;

    let feed = app.state::<DownloadFeed>();
    let mut tracker = Tracker::default();
    // Blocks for free until something changes in the folder.
    while events.recv().is_ok() {
        loop {
            while events.try_recv().is_ok() {}
            let active = tracker.update(partial_files(&folder), Instant::now());
            let idle = active.is_empty();
            feed.publish(app, active);
            if idle {
                break;
            }
            thread::sleep(INTERVAL);
        }
    }
    Ok(())
}

fn partial_files(folder: &Path) -> Vec<(PathBuf, u64)> {
    let Ok(entries) = fs::read_dir(folder) else {
        return Vec::new();
    };
    entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| {
            path.extension()
                .and_then(|extension| extension.to_str())
                .is_some_and(|extension| PARTIAL_EXTENSIONS.contains(&extension))
        })
        // Directory listings report stale sizes for files being written.
        .filter_map(|path| {
            let size = fs::metadata(&path).ok()?.len();
            Some((path, size))
        })
        .collect()
}

struct Progress {
    bytes: u64,
    sampled: Instant,
    grew: Instant,
}

#[derive(Default)]
struct Tracker(HashMap<PathBuf, Progress>);

impl Tracker {
    fn update(&mut self, files: Vec<(PathBuf, u64)>, now: Instant) -> Vec<Download> {
        self.0
            .retain(|path, _| files.iter().any(|(file, _)| file == path));
        let mut active = Vec::new();
        for (path, bytes) in files {
            let progress = self.0.entry(path.clone()).or_insert(Progress {
                bytes,
                sampled: now,
                grew: now,
            });
            let elapsed = now.duration_since(progress.sampled).as_secs_f64();
            let gained = bytes.saturating_sub(progress.bytes);
            if gained > 0 {
                progress.grew = now;
            }
            progress.bytes = bytes;
            progress.sampled = now;
            if now.duration_since(progress.grew) < STALLED {
                active.push(Download {
                    name: display_name(&path),
                    bytes,
                    bytes_per_second: if elapsed > 0.0 {
                        (gained as f64 / elapsed) as u64
                    } else {
                        0
                    },
                });
            }
        }
        active
    }
}

/// `report.pdf.crdownload` is `report.pdf`; Chrome's "Unconfirmed 123" is not
/// a name worth showing.
fn display_name(path: &Path) -> Option<String> {
    let name = path.file_stem()?.to_str()?;
    Path::new(name).extension()?;
    Some(name.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hides_placeholder_names() {
        let name = |path| display_name(Path::new(path));
        assert_eq!(name("a/report.pdf.crdownload"), Some("report.pdf".into()));
        assert_eq!(name("a/Unconfirmed 42.crdownload"), None);
    }

    #[test]
    fn measures_speed_and_drops_stalled_downloads() {
        let mut tracker = Tracker::default();
        let file = |bytes| vec![(PathBuf::from("a.zip.part"), bytes)];
        let start = Instant::now();

        assert_eq!(tracker.update(file(100), start)[0].bytes_per_second, 0);
        let second = start + Duration::from_secs(1);
        assert_eq!(tracker.update(file(600), second)[0].bytes_per_second, 500);
        assert!(tracker.update(file(600), second + STALLED).is_empty());
        assert!(tracker.update(Vec::new(), second).is_empty());
        assert!(tracker.0.is_empty());
    }

    #[test]
    fn finds_only_partial_files() {
        let folder = tempfile::tempdir().unwrap();
        fs::write(folder.path().join("done.zip"), "x").unwrap();
        fs::write(folder.path().join("busy.zip.crdownload"), "abc").unwrap();
        let files = partial_files(folder.path());
        assert_eq!(files.len(), 1);
        assert_eq!(files[0].1, 3);
    }
}
