use std::time::Instant;

use serde::Serialize;
use windows::Win32::Foundation::FILETIME;
use windows::Win32::NetworkManagement::IpHelper::{FreeMibTable, GetIfTable2, MIB_IF_TABLE2};
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
use windows::Win32::System::Threading::GetSystemTimes;

#[derive(Debug, Clone, Copy, Serialize)]
pub struct Metrics {
    /// 0 to 100.
    pub cpu: f64,
    pub memory: Memory,
    pub network: Network,
    /// Absent on desktops.
    pub battery: Option<Battery>,
}

#[derive(Debug, Clone, Copy, Default, Serialize)]
pub struct Memory {
    pub used: u64,
    pub total: u64,
}

/// Bytes per second.
#[derive(Debug, Clone, Copy, Default, Serialize)]
pub struct Network {
    pub down: f64,
    pub up: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct Battery {
    pub percent: u8,
    pub charging: bool,
}

#[derive(Debug, Clone, Copy, Default)]
struct CpuTimes {
    idle: u64,
    /// Includes idle time, as the kernel reports it.
    total: u64,
}

#[derive(Debug, Clone, Copy, Default)]
struct Traffic {
    received: u64,
    sent: u64,
}

/// CPU and network are rates, so each sample is relative to the previous one.
pub struct Sampler {
    cpu: CpuTimes,
    traffic: Traffic,
    at: Instant,
}

impl Sampler {
    pub fn new() -> Self {
        Self {
            cpu: cpu_times(),
            traffic: traffic(),
            at: Instant::now(),
        }
    }

    pub fn sample(&mut self) -> Metrics {
        let next = Self::new();
        let seconds = next.at.duration_since(self.at).as_secs_f64();
        let metrics = Metrics {
            cpu: cpu_percent(self.cpu, next.cpu),
            memory: memory(),
            network: Network {
                down: rate(self.traffic.received, next.traffic.received, seconds),
                up: rate(self.traffic.sent, next.traffic.sent, seconds),
            },
            battery: battery(),
        };
        *self = next;
        metrics
    }
}

fn cpu_percent(previous: CpuTimes, next: CpuTimes) -> f64 {
    let total = next.total.saturating_sub(previous.total);
    let idle = next.idle.saturating_sub(previous.idle);
    if total == 0 {
        return 0.0;
    }
    (1.0 - idle as f64 / total as f64).clamp(0.0, 1.0) * 100.0
}

fn rate(previous: u64, next: u64, seconds: f64) -> f64 {
    if seconds <= 0.0 {
        return 0.0;
    }
    next.saturating_sub(previous) as f64 / seconds
}

fn cpu_times() -> CpuTimes {
    let ticks =
        |time: FILETIME| u64::from(time.dwHighDateTime) << 32 | u64::from(time.dwLowDateTime);
    let (mut idle, mut kernel, mut user) = Default::default();
    // SAFETY: the pointers refer to live locals.
    let result = unsafe { GetSystemTimes(Some(&mut idle), Some(&mut kernel), Some(&mut user)) };
    if result.is_err() {
        return CpuTimes::default();
    }
    CpuTimes {
        idle: ticks(idle),
        total: ticks(kernel) + ticks(user),
    }
}

pub fn memory() -> Memory {
    let mut status = MEMORYSTATUSEX {
        dwLength: size_of::<MEMORYSTATUSEX>() as u32,
        ..Default::default()
    };
    // SAFETY: `dwLength` is set as the API requires.
    if unsafe { GlobalMemoryStatusEx(&mut status) }.is_err() {
        return Memory::default();
    }
    Memory {
        used: status.ullTotalPhys - status.ullAvailPhys,
        total: status.ullTotalPhys,
    }
}

/// Totals over physical adapters. Virtual ones would count traffic twice.
fn traffic() -> Traffic {
    const HARDWARE: u8 = 1;
    let mut table: *mut MIB_IF_TABLE2 = std::ptr::null_mut();
    let mut total = Traffic::default();
    // SAFETY: on success the table holds `NumEntries` rows and is freed once.
    unsafe {
        if GetIfTable2(&mut table).is_err() || table.is_null() {
            return total;
        }
        let rows = std::slice::from_raw_parts(
            (&raw const (*table).Table).cast(),
            (*table).NumEntries as usize,
        );
        let rows: &[windows::Win32::NetworkManagement::IpHelper::MIB_IF_ROW2] = rows;
        for row in rows {
            if row.InterfaceAndOperStatusFlags._bitfield & HARDWARE != 0 {
                total.received += row.InOctets;
                total.sent += row.OutOctets;
            }
        }
        FreeMibTable(table.cast());
    }
    total
}

fn battery() -> Option<Battery> {
    const NO_BATTERY: u8 = 128;
    const UNKNOWN: u8 = 255;
    let mut status = SYSTEM_POWER_STATUS::default();
    // SAFETY: the pointer refers to a live local.
    unsafe { GetSystemPowerStatus(&mut status) }.ok()?;
    let missing = status.BatteryFlag == UNKNOWN
        || status.BatteryFlag & NO_BATTERY != 0
        || status.BatteryLifePercent == UNKNOWN;
    (!missing).then_some(Battery {
        percent: status.BatteryLifePercent.min(100),
        charging: status.ACLineStatus == 1,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cpu_is_the_busy_share_of_elapsed_time() {
        let times = |idle, total| CpuTimes { idle, total };
        assert_eq!(cpu_percent(times(0, 0), times(75, 100)), 25.0);
        assert_eq!(cpu_percent(times(5, 5), times(5, 5)), 0.0);
    }

    #[test]
    fn rate_survives_counter_resets() {
        assert_eq!(rate(0, 100, 2.0), 50.0);
        assert_eq!(rate(100, 0, 2.0), 0.0);
        assert_eq!(rate(0, 100, 0.0), 0.0);
    }

    #[test]
    fn samples_this_machine() {
        let mut sampler = Sampler::new();
        std::thread::sleep(std::time::Duration::from_millis(100));
        let metrics = sampler.sample();
        assert!((0.0..=100.0).contains(&metrics.cpu));
        assert!(metrics.memory.used > 0 && metrics.memory.used < metrics.memory.total);
    }
}
