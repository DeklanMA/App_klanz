//! Downloads subscribed calendars. The page reads them; this module exists
//! because calendar servers do not allow web pages to ask.

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use tauri::State;
use windows::core::HSTRING;
use windows::Foundation::Uri;
use windows::Web::Http::HttpClient;

use crate::error::{Error, Result};

const FRESH: Duration = Duration::from_secs(30 * 60);
const MAX_LENGTH: usize = 8 << 20;

/// Shared by all windows, so that each calendar is only downloaded once.
#[derive(Default)]
pub struct Cache(Mutex<HashMap<String, (Instant, String)>>);

/// `refresh` skips the cache.
#[tauri::command(async)]
pub fn calendar_fetch(cache: State<'_, Cache>, url: String, refresh: bool) -> Result<String> {
    let url = secure(&url)?;
    let lock = || cache.0.lock().unwrap_or_else(PoisonError::into_inner);
    let known = lock().get(&url).cloned();
    if let Some((at, text)) = &known {
        if !refresh && at.elapsed() < FRESH {
            return Ok(text.clone());
        }
    }
    match download(&url) {
        Ok(text) => {
            lock().insert(url, (Instant::now(), text.clone()));
            Ok(text)
        }
        // An older copy beats none while the computer is offline.
        Err(error) => match known {
            Some((_, text)) if !refresh => Ok(text),
            _ => Err(error),
        },
    }
}

/// Calendars can be private, so they are never requested in the clear.
fn secure(url: &str) -> Result<String> {
    let url = url.trim();
    let rest = ["https://", "webcal://"]
        .iter()
        .find_map(|scheme| {
            let start = url.get(..scheme.len())?;
            start
                .eq_ignore_ascii_case(scheme)
                .then(|| &url[scheme.len()..])
        })
        .filter(|rest| !rest.is_empty())
        .ok_or_else(|| Error::message("A calendar address starts with https:// or webcal://"))?;
    Ok(format!("https://{rest}"))
}

fn download(url: &str) -> Result<String> {
    let client = HttpClient::new()?;
    let response = client
        .GetAsync(&Uri::CreateUri(&HSTRING::from(url))?)?
        .join()?;
    if !response.IsSuccessStatusCode()? {
        let code = response.StatusCode()?.0;
        return Err(Error::message(format!("The server answered {code}")));
    }
    let text = response.Content()?.ReadAsStringAsync()?.join()?.to_string();
    if text.len() > MAX_LENGTH || !text.trim_start().starts_with("BEGIN:VCALENDAR") {
        return Err(Error::message("This address does not lead to a calendar"));
    }
    Ok(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_secure_addresses_are_used() {
        assert_eq!(secure(" webcal://a.b/c.ics ").unwrap(), "https://a.b/c.ics");
        assert_eq!(secure("HTTPS://a.b").unwrap(), "https://a.b");
        for bad in ["http://a.b", "file:///c:/x", "https://", "é", ""] {
            assert!(secure(bad).is_err(), "{bad}");
        }
    }
}
