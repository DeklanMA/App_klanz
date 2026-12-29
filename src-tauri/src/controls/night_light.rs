//! Night light has no API. Its state is a small serialised record in the
//! registry, which Windows watches and applies as soon as it changes.

use crate::error::{Error, Result};
use crate::platform::registry;

const KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default$windows.data.bluelightreduction.bluelightreductionstate\windows.data.bluelightreduction.bluelightreductionstate";
const VALUE: &str = "Data";

const TIMESTAMP: std::ops::Range<usize> = 10..15;
/// Length of the inner record, which is longer by `MARKER` when on.
const LENGTH: usize = 18;
const LENGTH_OFF: u8 = 0x13;
const LENGTH_ON: u8 = 0x15;
const MARKER_AT: usize = 23;
const MARKER: [u8; 2] = [0x10, 0x00];

/// `None` when the record is missing or has a layout we do not know.
pub fn is_on() -> Option<bool> {
    parse(&registry::user_binary(KEY, VALUE)?)
}

pub fn set(on: bool) -> Result<()> {
    let unsupported = || Error::message("night light is not available");
    let mut record = registry::user_binary(KEY, VALUE).ok_or_else(unsupported)?;
    if parse(&record).ok_or_else(unsupported)? != on {
        switch(&mut record, on);
        registry::set_user_binary(KEY, VALUE, &record)?;
    }
    Ok(())
}

fn parse(record: &[u8]) -> Option<bool> {
    if record.len() < MARKER_AT + MARKER.len() || !record.starts_with(b"CB\x01\0") {
        return None;
    }
    let marked = record[MARKER_AT..].starts_with(&MARKER);
    match record[LENGTH] {
        LENGTH_ON if marked => Some(true),
        LENGTH_OFF if !marked => Some(false),
        _ => None,
    }
}

fn switch(record: &mut Vec<u8>, on: bool) {
    let marker_end = MARKER_AT + MARKER.len();
    if on {
        record[LENGTH] = LENGTH_ON;
        record.splice(MARKER_AT..MARKER_AT, MARKER);
    } else {
        record[LENGTH] = LENGTH_OFF;
        record.drain(MARKER_AT..marker_end);
    }
    // Windows ignores records that are not newer than the one it knows.
    if let Some(byte) = record[TIMESTAMP]
        .iter_mut()
        .find(|byte| **byte & 0x7f != 0x7f)
    {
        *byte += 1;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const OFF: [u8; 41] = [
        0x43, 0x42, 1, 0, 0x0a, 2, 1, 0, 0x2a, 6, 0xe3, 0xb3, 0xbe, 0xd8, 6, 0x2a, 0x2b, 0x0e,
        0x13, 0x43, 0x42, 1, 0, 0xd0, 0x0a, 2, 0xc6, 0x14, 0xfc, 0xbe, 0xfd, 0x83, 0xae, 0xc2,
        0xe0, 0xee, 1, 0, 0, 0, 0,
    ];

    #[test]
    fn switches_there_and_back() {
        let mut record = OFF.to_vec();
        assert_eq!(parse(&record), Some(false));
        switch(&mut record, true);
        assert_eq!(parse(&record), Some(true));
        assert_eq!(record.len(), OFF.len() + 2);
        switch(&mut record, false);
        assert_eq!(parse(&record), Some(false));
        assert_eq!(record[LENGTH..], OFF[LENGTH..]);
        assert_eq!(record[10], 0xe5);
    }

    #[test]
    fn rejects_unknown_layouts() {
        assert_eq!(parse(&[]), None);
        let mut record = OFF;
        record[LENGTH] = 0x20;
        assert_eq!(parse(&record), None);
    }
}
