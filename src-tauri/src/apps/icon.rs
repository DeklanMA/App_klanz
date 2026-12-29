use std::collections::HashMap;
use std::io::Cursor;
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;
use std::time::Duration;

use image::{ImageFormat, RgbaImage};
use windows::core::HSTRING;
use windows::Win32::Foundation::SIZE;
use windows::Win32::Graphics::Gdi::{
    DeleteObject, GetDC, GetDIBits, GetObjectW, ReleaseDC, BITMAP, BITMAPINFO, BITMAPINFOHEADER,
    DIB_RGB_COLORS, HBITMAP,
};
use windows::Win32::UI::Shell::{
    IShellItemImageFactory, SHCreateItemFromParsingName, SIIGBF_ICONONLY,
};

use super::launch::shell_name;
use crate::error::{Error, Result};
use crate::platform::com::Apartment;

/// Sharp at the largest magnified dock size on common scale factors.
const SIZE_PX: i32 = 128;
const RETRY_DELAY: Duration = Duration::from_millis(250);
const CACHE_LIMIT: usize = 512;

/// PNG icons by item id.
#[derive(Default)]
pub struct IconCache(Mutex<HashMap<String, Arc<[u8]>>>);

impl IconCache {
    pub fn get(&self, id: &str) -> Result<Arc<[u8]>> {
        if let Some(icon) = self.lock().get(id) {
            return Ok(icon.clone());
        }
        let name = shell_name(id);
        // The shell occasionally fails when asked for many icons at once.
        let icon = render(&name).or_else(|_| {
            thread::sleep(RETRY_DELAY);
            render(&name)
        })?;
        let icon: Arc<[u8]> = icon.into();
        let mut cache = self.lock();
        if cache.len() >= CACHE_LIMIT {
            cache.clear();
        }
        cache.insert(id.to_owned(), icon.clone());
        Ok(icon)
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<String, Arc<[u8]>>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn render(shell_name: &str) -> Result<Vec<u8>> {
    let _apartment = Apartment::enter();
    // SAFETY: the bitmap belongs to us and is deleted after being read.
    let image = unsafe {
        let factory: IShellItemImageFactory =
            SHCreateItemFromParsingName(&HSTRING::from(shell_name), None)?;
        let size = SIZE {
            cx: SIZE_PX,
            cy: SIZE_PX,
        };
        let bitmap = factory.GetImage(size, SIIGBF_ICONONLY)?;
        let image = read_bitmap(bitmap);
        let _ = DeleteObject(bitmap.into());
        image?
    };
    let mut png = Vec::new();
    image.write_to(&mut Cursor::new(&mut png), ImageFormat::Png)?;
    Ok(png)
}

unsafe fn read_bitmap(handle: HBITMAP) -> Result<RgbaImage> {
    let mut bitmap = BITMAP::default();
    GetObjectW(
        handle.into(),
        size_of::<BITMAP>() as i32,
        Some((&raw mut bitmap).cast()),
    );
    let (width, height) = (bitmap.bmWidth, bitmap.bmHeight.abs());
    let mut info = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: width,
            biHeight: -height, // Negative means rows run top to bottom.
            biPlanes: 1,
            biBitCount: 32,
            ..Default::default()
        },
        ..Default::default()
    };
    let mut pixels = vec![0u8; width as usize * height as usize * 4];
    let screen = GetDC(None);
    let rows = GetDIBits(
        screen,
        handle,
        0,
        height as u32,
        Some(pixels.as_mut_ptr().cast()),
        &mut info,
        DIB_RGB_COLORS,
    );
    ReleaseDC(None, screen);
    if rows == 0 {
        return Err(Error::message("the icon could not be read"));
    }
    premultiplied_bgra_to_rgba(&mut pixels);
    RgbaImage::from_raw(width as u32, height as u32, pixels)
        .ok_or_else(|| Error::message("the icon has an unexpected size"))
}

fn premultiplied_bgra_to_rgba(pixels: &mut [u8]) {
    // Legacy icons leave the alpha channel empty altogether.
    let opaque = pixels.chunks_exact(4).all(|pixel| pixel[3] == 0);
    for pixel in pixels.chunks_exact_mut(4) {
        pixel.swap(0, 2);
        if opaque {
            pixel[3] = 255;
        } else if pixel[3] > 0 {
            let alpha = u32::from(pixel[3]);
            for channel in &mut pixel[..3] {
                *channel = (u32::from(*channel) * 255 / alpha).min(255) as u8;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_pixels() {
        let mut pixels = [10, 20, 30, 128, 0, 0, 0, 0];
        premultiplied_bgra_to_rgba(&mut pixels);
        assert_eq!(pixels, [59, 39, 19, 128, 0, 0, 0, 0]);

        let mut legacy = [1, 2, 3, 0];
        premultiplied_bgra_to_rgba(&mut legacy);
        assert_eq!(legacy, [3, 2, 1, 255]);
    }

    #[test]
    fn renders_a_real_icon() {
        let cache = IconCache::default();
        let png = cache.get("Microsoft.Windows.Explorer").unwrap();
        let icon = image::load_from_memory(&png).unwrap().into_rgba8();
        assert!(icon.pixels().any(|pixel| pixel[3] == 255));
        assert!(cache.get(r"C:\definitely\missing.exe").is_err());
    }
}
