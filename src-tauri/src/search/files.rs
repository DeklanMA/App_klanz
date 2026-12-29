use std::cmp::Reverse;
use std::collections::{HashSet, VecDeque};
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};

use super::score::score;
use super::{Hit, HitKind};

const MAX_AGE: Duration = Duration::from_secs(120);
/// Bounds memory on machines with enormous folders.
const MAX_ENTRIES: usize = 200_000;
/// Generated trees that would drown out the user's own files.
const IGNORED: [&str; 6] = [
    "node_modules",
    "target",
    "vendor",
    "__pycache__",
    "venv",
    "$RECYCLE.BIN",
];

struct Entry {
    path: Box<str>,
    is_folder: bool,
}

impl Entry {
    fn name(&self) -> &str {
        self.path.rsplit('\\').next().unwrap_or(&self.path)
    }

    fn hit(&self) -> Hit {
        let name = self.name();
        let parent = self.path[..self.path.len() - name.len()].trim_end_matches('\\');
        Hit {
            kind: if self.is_folder {
                HitKind::Folder
            } else {
                HitKind::File
            },
            id: self.path.to_string(),
            name: name.to_owned(),
            detail: parent.to_owned(),
        }
    }
}

#[derive(Default)]
struct State {
    entries: Arc<[Entry]>,
    refreshing: bool,
    built: Option<Instant>,
}

/// In-memory list of file names, rebuilt on demand rather than kept in sync.
#[derive(Default)]
pub struct FileIndex(Mutex<State>);

impl FileIndex {
    /// Claims the right to rebuild. `false` if fresh or already in progress.
    pub fn begin_refresh(&self) -> bool {
        let mut state = self.lock();
        let fresh = state.built.is_some_and(|built| built.elapsed() < MAX_AGE);
        if fresh || state.refreshing {
            return false;
        }
        state.refreshing = true;
        true
    }

    pub fn rebuild(&self, roots: &[PathBuf]) {
        let entries = walk(roots, MAX_ENTRIES).into();
        *self.lock() = State {
            entries,
            refreshing: false,
            built: Some(Instant::now()),
        };
    }

    pub fn search(&self, query: &str, limit: usize) -> Vec<Hit> {
        let entries = self.lock().entries.clone();
        let mut matches: Vec<_> = entries
            .iter()
            .filter_map(|entry| Some((score(query, entry.name())?, entry)))
            .collect();
        // Among equals, files closer to the root are likelier to be wanted.
        matches.sort_by_key(|(score, entry)| (Reverse(*score), entry.path.len()));
        matches
            .into_iter()
            .take(limit)
            .map(|(_, entry)| entry.hit())
            .collect()
    }

    fn lock(&self) -> MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Breadth first, so the limit drops the deepest files rather than whole roots.
fn walk(roots: &[PathBuf], limit: usize) -> Vec<Entry> {
    let mut entries = Vec::new();
    let mut visited = HashSet::new();
    let mut queue: VecDeque<PathBuf> = roots.iter().cloned().collect();
    while let Some(folder) = queue.pop_front() {
        // Roots can be nested in each other.
        if !visited.insert(folder.clone()) {
            continue;
        }
        let Ok(children) = fs::read_dir(&folder) else {
            continue;
        };
        for child in children.flatten() {
            if entries.len() >= limit {
                return entries;
            }
            let name = child.file_name();
            let name = name.to_string_lossy();
            let Ok(kind) = child.file_type() else {
                continue;
            };
            // Links and junctions can loop back to a parent.
            if kind.is_symlink()
                || name.starts_with(['.', '~'])
                || IGNORED.contains(&name.as_ref())
                || name.eq_ignore_ascii_case("desktop.ini")
            {
                continue;
            }
            let path = child.path();
            entries.push(Entry {
                path: path.to_string_lossy().into(),
                is_folder: kind.is_dir(),
            });
            if kind.is_dir() {
                queue.push_back(path);
            }
        }
    }
    entries
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn indexes_and_finds_files() {
        let root = tempfile::tempdir().unwrap();
        let nested = root.path().join("Invoices");
        fs::create_dir_all(nested.join("node_modules")).unwrap();
        fs::write(nested.join("invoice march.pdf"), "").unwrap();
        fs::write(nested.join("node_modules/invoice.js"), "").unwrap();
        fs::write(root.path().join(".hidden invoice"), "").unwrap();

        let index = FileIndex::default();
        assert!(index.begin_refresh());
        assert!(!index.begin_refresh());
        // The nested root must not produce duplicates.
        index.rebuild(&[root.path().to_path_buf(), nested]);
        assert!(!index.begin_refresh());

        let hits = index.search("invoice", 10);
        assert_eq!(hits.len(), 2);
        assert_eq!(hits[0].kind, HitKind::Folder);
        assert_eq!(hits[1].name, "invoice march.pdf");
        assert!(hits[1].detail.ends_with("Invoices"));
    }

    #[test]
    fn respects_the_limit() {
        let root = tempfile::tempdir().unwrap();
        for number in 0..5 {
            fs::write(root.path().join(format!("{number}.txt")), "").unwrap();
        }
        assert_eq!(walk(&[root.path().to_path_buf()], 3).len(), 3);
    }
}
