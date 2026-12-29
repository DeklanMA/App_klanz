//! The wallpaper, blurred, for glass surfaces to show behind themselves.
//!
//! Web content cannot blur what is behind its own window, and the system
//! effects offer neither an adjustable radius nor arbitrary shapes. Rendering
//! a small blurred copy once costs nothing per frame and works on Windows 10.

use std::fs;
use std::io::Cursor;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, PoisonError};
use std::time::UNIX_EPOCH;

use image::imageops::{self, FilterType};
use image::{ImageFormat, ImageReader, RgbImage};
use tauri::{AppHandle, Manager, State};
use windows::Win32::UI::WindowsAndMessaging::{
    SystemParametersInfoW, SPI_GETDESKWALLPAPER, SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS,
};

use crate::error::{Error, Result};
use crate::feed::Feed;
use crate::platform::text;

const WIDTH: u32 = 384;
const MAX_SIGMA: f32 = 16.0;

/// Identifies the current wallpaper file; `None` for a plain colour.
pub type WallpaperFeed = Feed<Option<u64>>;

pub fn feed() -> WallpaperFeed {
    Feed::new("wallpaper:changed", version())
}

pub fn check(app: &AppHandle) {
    app.state::<WallpaperFeed>().publish(app, version());
}

#[tauri::command]
pub fn wallpaper_get(feed: State<'_, WallpaperFeed>) -> Option<u64> {
    feed.current()
}

type CacheKey = (Option<u64>, u8, u32);

/// The last render; every window asks for the same one.
#[derive(Default)]
pub struct WallpaperCache(Mutex<Option<(CacheKey, Arc<[u8]>)>>);

impl WallpaperCache {
    /// `aspect` is the screen's height relative to its width.
    pub fn get(&self, blur: u8, aspect: f64) -> Result<Arc<[u8]>> {
        let height = (f64::from(WIDTH) * aspect.clamp(0.2, 5.0)).round() as u32;
        let key = (version(), blur, height);
        // Held while rendering so simultaneous requests share the work.
        let mut cache = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some((_, image)) = cache.as_ref().filter(|(cached, _)| *cached == key) {
            return Ok(image.clone());
        }
        let image: Arc<[u8]> = render(blur, height)?.into();
        *cache = Some((key, image.clone()));
        Ok(image)
    }
}

fn render(blur: u8, height: u32) -> Result<Vec<u8>> {
    let path = path().ok_or_else(|| Error::message("there is no wallpaper"))?;
    // Windows' transcoded copy has no extension, so sniff the content.
    let source = ImageReader::open(path)?.with_guessed_format()?.decode()?;
    // Matches the default "Fill" placement.
    let small = source.resize_to_fill(WIDTH, height, FilterType::Triangle);
    let blurred = blur_image(&small.into_rgb8(), blur);
    let mut bytes = Vec::new();
    blurred.write_to(&mut Cursor::new(&mut bytes), ImageFormat::Png)?;
    Ok(bytes)
}

fn blur_image(image: &RgbImage, blur: u8) -> RgbImage {
    let sigma = MAX_SIGMA * f32::from(blur.min(100)) / 100.0;
    if sigma < 0.1 {
        return image.clone();
    }
    imageops::fast_blur(image, sigma)
}

fn version() -> Option<u64> {
    let modified = fs::metadata(path()?).ok()?.modified().ok()?;
    Some(modified.duration_since(UNIX_EPOCH).ok()?.as_millis() as u64)
}

/// The transcoded copy follows slideshows; the setting covers custom shells.
fn path() -> Option<PathBuf> {
    let configured = configured_path()?;
    let transcoded = std::env::var_os("APPDATA")
        .map(PathBuf::from)?
        .join(r"Microsoft\Windows\Themes\TranscodedWallpaper");
    Some(if transcoded.is_file() {
        transcoded
    } else {
        configured
    })
}

fn configured_path() -> Option<PathBuf> {
    let mut buffer = [0u16; 512];
    // SAFETY: the length passed matches the buffer.
    unsafe {
        SystemParametersInfoW(
            SPI_GETDESKWALLPAPER,
            buffer.len() as u32,
            Some(buffer.as_mut_ptr().cast()),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        )
        .ok()?;
    }
    let path = text::from_wide(&buffer);
    (!path.is_empty()).then(|| PathBuf::from(path))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blur_softens_edges_and_zero_keeps_them() {
        let edge = RgbImage::from_fn(32, 32, |x, _| image::Rgb([if x < 16 { 0 } else { 255 }; 3]));
        assert_eq!(blur_image(&edge, 0), edge);
        let blurred = blur_image(&edge, 50);
        assert!((1..255).contains(&blurred.get_pixel(16, 16)[0]));
    }
}
