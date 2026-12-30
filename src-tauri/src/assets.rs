//! Serves binary images to the UI at `http://klanz.localhost/…`, which avoids
//! pushing them through JSON.

use std::borrow::Cow;
use std::sync::Arc;

use tauri::http::{header, Request, Response, StatusCode, Uri};
use tauri::{AppHandle, Manager, UriSchemeContext, UriSchemeResponder, Wry};

use crate::activity::media::Artwork;
use crate::apps::icon::{IconCache, Look};
use crate::clipboard;
use crate::error::{Error, Result};
use crate::shell::tray_icons;
use crate::wallpaper::WallpaperCache;

pub const SCHEME: &str = "klanz";

pub fn handle(
    context: UriSchemeContext<'_, Wry>,
    request: Request<Vec<u8>>,
    out: UriSchemeResponder,
) {
    let app = context.app_handle().clone();
    tauri::async_runtime::spawn_blocking(move || {
        out.respond(match load(&app, request.uri()) {
            Ok(bytes) => image_response(&bytes),
            Err(error) => not_found(&error),
        });
    });
}

fn load(app: &AppHandle, uri: &Uri) -> Result<Arc<[u8]>> {
    match uri.path() {
        "/icon" => app
            .state::<IconCache>()
            .get(&parameter(uri, "id")?, Look::Original),
        "/badge" => app
            .state::<IconCache>()
            .get(&parameter(uri, "id")?, Look::Badge),
        "/wallpaper" => {
            let blur = parameter(uri, "blur")?.parse().map_err(Error::message)?;
            let aspect = parameter(uri, "aspect")?.parse().map_err(Error::message)?;
            app.state::<WallpaperCache>().get(blur, aspect)
        }
        "/artwork" => app
            .state::<Artwork>()
            .get()
            .ok_or_else(|| Error::message("nothing is playing")),
        "/clip" => app
            .state::<clipboard::History>()
            .image(&parameter(uri, "id")?),
        "/tray" => tray_icons::snapshot(&parameter(uri, "id")?)
            .ok_or_else(|| Error::message("this icon no longer exists")),
        path => Err(Error::message(format!("unknown asset {path}"))),
    }
}

fn image_response(bytes: &[u8]) -> Response<Cow<'static, [u8]>> {
    let mime = image::guess_format(bytes)
        .map_or("application/octet-stream", |format| format.to_mime_type());
    Response::builder()
        .header(header::CONTENT_TYPE, mime)
        .header(header::CACHE_CONTROL, "max-age=3600")
        // Lets the UI sample the wallpaper's brightness.
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .body(Cow::Owned(bytes.to_vec()))
        .expect("static headers are valid")
}

fn not_found(error: &Error) -> Response<Cow<'static, [u8]>> {
    Response::builder()
        .status(StatusCode::NOT_FOUND)
        .body(Cow::Owned(error.to_string().into_bytes()))
        .expect("static headers are valid")
}

fn parameter(uri: &Uri, name: &str) -> Result<String> {
    uri.query()
        .unwrap_or_default()
        .split('&')
        .filter_map(|pair| pair.split_once('='))
        .find(|(key, _)| *key == name)
        .map(|(_, value)| percent_decode(value))
        .ok_or_else(|| Error::message(format!("missing parameter {name}")))
}

/// Reverses JavaScript's `encodeURIComponent`.
fn percent_decode(value: &str) -> String {
    let mut bytes = Vec::with_capacity(value.len());
    let mut rest = value.as_bytes();
    while let [first, tail @ ..] = rest {
        let escaped = (*first == b'%')
            .then(|| tail.get(..2))
            .flatten()
            .and_then(|hex| u8::from_str_radix(std::str::from_utf8(hex).ok()?, 16).ok());
        bytes.push(escaped.unwrap_or(*first));
        rest = if escaped.is_some() { &tail[2..] } else { tail };
    }
    String::from_utf8_lossy(&bytes).into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_parameters() {
        let uri: Uri = "http://klanz.localhost/icon?v=1&id=C%3A%5CCaf%C3%A9%20%26%20co.exe"
            .parse()
            .unwrap();
        assert_eq!(parameter(&uri, "id").unwrap(), r"C:\Café & co.exe");
        assert!(parameter(&uri, "size").is_err());
        assert_eq!(percent_decode("100%"), "100%");
    }
}
