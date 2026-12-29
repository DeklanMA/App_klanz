//! The programs using the most memory.

use std::collections::HashMap;
use std::path::PathBuf;

use serde::Serialize;
use windows::Wdk::System::SystemInformation::{NtQuerySystemInformation, SystemProcessInformation};
use windows::Win32::Foundation::STATUS_INFO_LENGTH_MISMATCH;
use windows::Win32::System::WindowsProgramming::SYSTEM_PROCESS_INFORMATION;

use crate::platform::executable;

const LIMIT: usize = 5;
/// `WorkingSetPrivateSize`, which the public definition calls reserved. It is
/// the figure Task Manager shows.
const PRIVATE_MEMORY_OFFSET: usize = 8;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Program {
    /// Path of the program, which also identifies its icon.
    pub id: String,
    pub name: String,
    pub processes: usize,
    pub memory: u64,
}

struct Usage {
    process: u32,
    processes: usize,
    memory: u64,
}

#[tauri::command(async)]
pub fn programs_get() -> Vec<Program> {
    let mut usages: Vec<Usage> = usage_by_image().into_values().collect();
    usages.sort_by_key(|usage| std::cmp::Reverse(usage.memory));
    usages
        .into_iter()
        // System processes do not reveal their path.
        .filter_map(|usage| Some((executable::path_of(usage.process)?, usage)))
        .take(LIMIT)
        .map(|(path, usage): (PathBuf, Usage)| Program {
            name: executable::display_name(&path),
            id: path.to_string_lossy().into_owned(),
            processes: usage.processes,
            memory: usage.memory,
        })
        .collect()
}

fn usage_by_image() -> HashMap<String, Usage> {
    let mut usages: HashMap<String, Usage> = HashMap::new();
    let snapshot = snapshot();
    let mut offset = 0;
    while offset + size_of::<SYSTEM_PROCESS_INFORMATION>() <= snapshot.len() * size_of::<u64>() {
        // SAFETY: the kernel wrote a chain of these structures into the
        // buffer, whose image names point into the same buffer.
        let (next, process, memory, name) = unsafe {
            let entry = snapshot.as_ptr().cast::<u8>().add(offset);
            let memory = entry
                .add(PRIVATE_MEMORY_OFFSET)
                .cast::<u64>()
                .read_unaligned();
            let info = &*entry.cast::<SYSTEM_PROCESS_INFORMATION>();
            let name = if info.ImageName.Buffer.is_null() {
                String::new()
            } else {
                info.ImageName.Buffer.to_string().unwrap_or_default()
            };
            (
                info.NextEntryOffset as usize,
                info.UniqueProcessId.0 as u32,
                memory,
                name.to_lowercase(),
            )
        };
        if !name.is_empty() {
            let usage = usages.entry(name).or_insert(Usage {
                process,
                processes: 0,
                memory: 0,
            });
            usage.processes += 1;
            usage.memory += memory;
        }
        if next == 0 {
            break;
        }
        offset += next;
    }
    usages
}

/// `u64` elements keep the structures aligned.
fn snapshot() -> Vec<u64> {
    let mut buffer = vec![0u64; 64 * 1024];
    loop {
        let bytes = (buffer.len() * size_of::<u64>()) as u32;
        // SAFETY: pointer and length describe `buffer`.
        let status = unsafe {
            NtQuerySystemInformation(
                SystemProcessInformation,
                buffer.as_mut_ptr().cast(),
                bytes,
                std::ptr::null_mut(),
            )
        };
        if status == STATUS_INFO_LENGTH_MISMATCH {
            buffer.resize(buffer.len() * 2, 0);
        } else if status.is_ok() {
            return buffer;
        } else {
            return Vec::new();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lists_programs_by_memory() {
        let programs = programs_get();
        assert!(!programs.is_empty());
        assert!(programs.is_sorted_by(|a, b| a.memory >= b.memory));
        assert!(programs[0].memory > 1024 * 1024);
    }
}
