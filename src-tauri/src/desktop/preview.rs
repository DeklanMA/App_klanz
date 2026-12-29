//! Live window previews, drawn by the compositor on top of the dock's window.

use std::sync::{Mutex, PoisonError};

use serde::{Deserialize, Serialize};
use tauri::WebviewWindow;
use windows::Win32::Foundation::{HWND, RECT, SIZE};
use windows::Win32::Graphics::Dwm::{
    DwmQueryThumbnailSourceSize, DwmRegisterThumbnail, DwmUnregisterThumbnail,
    DwmUpdateThumbnailProperties, DWM_THUMBNAIL_PROPERTIES, DWM_TNP_RECTDESTINATION,
    DWM_TNP_SOURCECLIENTAREAONLY, DWM_TNP_VISIBLE,
};
use windows::Win32::UI::WindowsAndMessaging::{GetWindowTextW, IsIconic, IsWindow};

use crate::error::Result;
use crate::platform::text;

#[derive(Debug, Serialize)]
pub struct WindowDetails {
    pub handle: isize,
    pub title: String,
    pub minimized: bool,
}

/// Where to draw one window, in logical pixels relative to the dock's window.
#[derive(Debug, Clone, Copy, Deserialize)]
pub struct Preview {
    handle: isize,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

/// Registered thumbnails; releasing one removes it from the screen.
#[derive(Default)]
pub struct Previews(Mutex<Vec<isize>>);

pub fn describe(handles: &[isize]) -> Vec<WindowDetails> {
    handles
        .iter()
        .filter_map(|&handle| {
            let window = HWND(handle as *mut _);
            // SAFETY: stale handles are filtered out or yield empty titles.
            unsafe {
                IsWindow(Some(window)).as_bool().then(|| {
                    let mut buffer = [0u16; 256];
                    GetWindowTextW(window, &mut buffer);
                    WindowDetails {
                        handle,
                        title: text::from_wide(&buffer),
                        minimized: IsIconic(window).as_bool(),
                    }
                })
            }
        })
        .collect()
}

impl Previews {
    /// Replaces everything currently shown.
    pub fn show(&self, target: &WebviewWindow, previews: &[Preview]) -> Result<()> {
        let hwnd = target.hwnd()?;
        let scale = target.scale_factor()?;
        let mut shown = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        // SAFETY: each identifier was registered here and is released once.
        unsafe {
            for thumbnail in shown.drain(..) {
                let _ = DwmUnregisterThumbnail(thumbnail);
            }
            for preview in previews {
                // A window may close at any moment; the others still show.
                if let Ok(thumbnail) = DwmRegisterThumbnail(hwnd, HWND(preview.handle as *mut _)) {
                    shown.push(thumbnail);
                    draw(thumbnail, preview, scale)?;
                }
            }
        }
        Ok(())
    }
}

unsafe fn draw(thumbnail: isize, preview: &Preview, scale: f64) -> Result<()> {
    let source = DwmQueryThumbnailSourceSize(thumbnail)?;
    let properties = DWM_THUMBNAIL_PROPERTIES {
        dwFlags: DWM_TNP_RECTDESTINATION | DWM_TNP_VISIBLE | DWM_TNP_SOURCECLIENTAREAONLY,
        rcDestination: fit(source, preview, scale),
        fVisible: true.into(),
        fSourceClientAreaOnly: false.into(),
        ..Default::default()
    };
    Ok(DwmUpdateThumbnailProperties(thumbnail, &properties)?)
}

/// Centres the source inside the preview without distorting it.
fn fit(source: SIZE, preview: &Preview, scale: f64) -> RECT {
    let (width, height) = (preview.width * scale, preview.height * scale);
    let source = (f64::from(source.cx.max(1)), f64::from(source.cy.max(1)));
    let ratio = (width / source.0).min(height / source.1);
    let size = (source.0 * ratio, source.1 * ratio);
    let left = preview.x * scale + (width - size.0) / 2.0;
    let top = preview.y * scale + (height - size.1) / 2.0;
    RECT {
        left: left.round() as i32,
        top: top.round() as i32,
        right: (left + size.0).round() as i32,
        bottom: (top + size.1).round() as i32,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_the_aspect_ratio() {
        let preview = Preview {
            handle: 0,
            x: 10.0,
            y: 20.0,
            width: 200.0,
            height: 100.0,
        };
        let square = fit(SIZE { cx: 500, cy: 500 }, &preview, 1.0);
        let expected = RECT {
            left: 60,
            top: 20,
            right: 160,
            bottom: 120,
        };
        assert_eq!(square, expected);
        let wide = fit(SIZE { cx: 400, cy: 100 }, &preview, 2.0);
        assert_eq!((wide.left, wide.right), (20, 420));
        assert_eq!((wide.top, wide.bottom), (90, 190));
    }
}
