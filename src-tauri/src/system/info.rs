use serde::Serialize;
use windows::core::w;
use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
use windows::Win32::System::SystemInformation::GetTickCount64;

use super::metrics;
use crate::platform::registry::machine_string;

const VERSION_KEY: &str = r"SOFTWARE\Microsoft\Windows NT\CurrentVersion";
const CPU_KEY: &str = r"HARDWARE\DESCRIPTION\System\CentralProcessor\0";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemInfo {
    pub host: String,
    pub os: String,
    pub cpu: String,
    pub memory: u64,
    pub disk_used: u64,
    pub disk_total: u64,
    pub uptime_seconds: u64,
}

pub fn read() -> SystemInfo {
    let (disk_used, disk_total) = system_disk();
    SystemInfo {
        host: std::env::var("COMPUTERNAME").unwrap_or_default(),
        os: os_name(
            &machine_string(VERSION_KEY, "CurrentBuildNumber").unwrap_or_default(),
            &machine_string(VERSION_KEY, "DisplayVersion").unwrap_or_default(),
        ),
        cpu: machine_string(CPU_KEY, "ProcessorNameString").unwrap_or_default(),
        memory: metrics::memory().total,
        disk_used,
        disk_total,
        // SAFETY: takes no arguments and cannot fail.
        uptime_seconds: unsafe { GetTickCount64() } / 1000,
    }
}

/// The registry's product name still says "Windows 10" on Windows 11.
fn os_name(build: &str, release: &str) -> String {
    let version = match build.parse::<u32>() {
        Ok(build) if build >= 22_000 => "11",
        _ => "10",
    };
    format!("Windows {version} {release}").trim_end().to_owned()
}

fn system_disk() -> (u64, u64) {
    let (mut total, mut free) = (0, 0);
    // SAFETY: the pointers refer to live locals.
    let result =
        unsafe { GetDiskFreeSpaceExW(w!("C:\\"), None, Some(&mut total), Some(&mut free)) };
    match result {
        Ok(()) => (total - free, total),
        Err(_) => (0, 0),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recognises_windows_11_by_build() {
        assert_eq!(os_name("22631", "23H2"), "Windows 11 23H2");
        assert_eq!(os_name("19045", ""), "Windows 10");
    }

    #[test]
    fn reads_this_machine() {
        let info = read();
        assert!(!info.cpu.is_empty());
        assert!(info.disk_total > info.disk_used);
    }
}
