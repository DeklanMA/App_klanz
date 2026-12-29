//! What the island's shelf and converter do with files.

use std::path::{Path, PathBuf};

use image::ImageFormat;
use serde::Deserialize;
use tauri::{AppHandle, WebviewWindow};
use windows::core::HSTRING;
use windows::Win32::System::Com::{IBindCtx, IDataObject};
use windows::Win32::System::Ole::{DROPEFFECT_COPY, DROPEFFECT_LINK, DROPEFFECT_MOVE};
use windows::Win32::UI::Shell::Common::ITEMIDLIST;
use windows::Win32::UI::Shell::{
    BHID_DataObject, ILCreateFromPathW, ILFree, SHCreateShellItemArrayFromIDLists, SHDoDragDrop,
};

use crate::error::{Error, Result};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PictureFormat {
    Png,
    Jpeg,
    Webp,
    Bmp,
}

impl PictureFormat {
    fn describe(self) -> (ImageFormat, &'static str) {
        match self {
            Self::Png => (ImageFormat::Png, "png"),
            Self::Jpeg => (ImageFormat::Jpeg, "jpg"),
            Self::Webp => (ImageFormat::WebP, "webp"),
            Self::Bmp => (ImageFormat::Bmp, "bmp"),
        }
    }
}

/// Lets the user drop files into another program. Must be called while the
/// mouse button is down.
#[tauri::command]
pub fn files_drag(app: AppHandle, window: WebviewWindow, paths: Vec<String>) -> Result<()> {
    // The thread that owns the window also owns the pointer.
    app.run_on_main_thread(move || {
        if let Err(error) = drag(&window, &paths) {
            eprintln!("files: could not be dragged: {error}");
        }
    })?;
    Ok(())
}

fn drag(window: &WebviewWindow, paths: &[String]) -> Result<()> {
    // SAFETY: every item list is freed after its last use.
    unsafe {
        let items: Vec<*const ITEMIDLIST> = paths
            .iter()
            .map(|path| ILCreateFromPathW(&HSTRING::from(path.as_str())).cast_const())
            .filter(|item| !item.is_null())
            .collect();
        if items.is_empty() {
            return Err(Error::message("The files no longer exist"));
        }
        let data = SHCreateShellItemArrayFromIDLists(&items).and_then(|array| {
            array.BindToHandler::<Option<&IBindCtx>, IDataObject>(None, &BHID_DataObject)
        });
        for item in items {
            ILFree(Some(item));
        }
        let effects = DROPEFFECT_COPY | DROPEFFECT_MOVE | DROPEFFECT_LINK;
        SHDoDragDrop(Some(window.hwnd()?), &data?, None, effects)?;
    }
    Ok(())
}

/// Saves copies in another format next to the originals.
#[tauri::command(async)]
pub fn images_convert(paths: Vec<PathBuf>, format: PictureFormat) -> Result<Vec<PathBuf>> {
    paths.iter().map(|path| convert(path, format)).collect()
}

fn convert(path: &Path, format: PictureFormat) -> Result<PathBuf> {
    let (format, extension) = format.describe();
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    let picture = image::ImageReader::open(path)?
        .with_guessed_format()?
        .decode()
        .map_err(|error| Error::message(format!("{name}: {error}")))?;
    // Only some formats know transparency or more than eight bits.
    let picture = match format {
        ImageFormat::Jpeg | ImageFormat::Bmp => on_white(&picture).into(),
        _ => image::DynamicImage::from(picture.to_rgba8()),
    };
    let target = free_name(path, extension);
    picture.save_with_format(&target, format)?;
    Ok(target)
}

fn on_white(picture: &image::DynamicImage) -> image::RgbImage {
    let picture = picture.to_rgba8();
    image::RgbImage::from_fn(picture.width(), picture.height(), |x, y| {
        let [red, green, blue, alpha] = picture.get_pixel(x, y).0;
        let blend = |value: u8| {
            let alpha = u32::from(alpha);
            ((u32::from(value) * alpha + 255 * (255 - alpha)) / 255) as u8
        };
        image::Rgb([blend(red), blend(green), blend(blue)])
    })
}

/// Never replaces a file that is already there.
fn free_name(path: &Path, extension: &str) -> PathBuf {
    let stem = path.file_stem().unwrap_or_default().to_string_lossy();
    let mut target = path.with_file_name(format!("{stem}.{extension}"));
    let mut number = 2;
    while target.exists() {
        target = path.with_file_name(format!("{stem} ({number}).{extension}"));
        number += 1;
    }
    target
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_without_replacing_anything() {
        let folder = tempfile::tempdir().unwrap();
        let source = folder.path().join("photo.png");
        image::RgbaImage::from_pixel(4, 4, image::Rgba([0, 0, 0, 0]))
            .save(&source)
            .unwrap();
        for format in [PictureFormat::Jpeg, PictureFormat::Webp, PictureFormat::Bmp] {
            let target = convert(&source, format).unwrap();
            let expected = format.describe().0;
            let bytes = std::fs::read(&target).unwrap();
            assert_eq!(image::guess_format(&bytes).unwrap(), expected);
        }
        let jpeg = image::open(folder.path().join("photo.jpg"))
            .unwrap()
            .to_rgb8();
        assert!(jpeg.get_pixel(1, 1).0.iter().all(|&value| value > 250));
        let again = convert(&source, PictureFormat::Png).unwrap();
        assert_eq!(again, folder.path().join("photo (2).png"));
        std::fs::write(&source, "text").unwrap();
        assert!(convert(&source, PictureFormat::Png).is_err());
    }
}
