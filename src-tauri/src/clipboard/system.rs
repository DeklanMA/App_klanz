//! Reading, writing and following the Windows clipboard.

use std::io::Cursor;
use std::sync::atomic::{AtomicIsize, Ordering};
use std::sync::{Arc, OnceLock};
use std::thread;
use std::time::Duration;

use image::ImageFormat;
use tauri::{AppHandle, Manager};
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{GlobalFree, HANDLE, HGLOBAL, HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::DataExchange::{
    AddClipboardFormatListener, CloseClipboard, EmptyClipboard, GetClipboardData,
    IsClipboardFormatAvailable, OpenClipboard, RegisterClipboardFormatW, SetClipboardData,
};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Memory::{
    GlobalAlloc, GlobalLock, GlobalSize, GlobalUnlock, GMEM_MOVEABLE,
};
use windows::Win32::System::Ole::{CF_DIB, CF_UNICODETEXT};
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetMessageW, KillTimer,
    PostMessageW, PostQuitMessage, RegisterClassW, SetTimer, HWND_MESSAGE, MSG, WINDOW_EX_STYLE,
    WM_CLIPBOARDUPDATE, WM_CLOSE, WM_DESTROY, WM_TIMER, WNDCLASSW, WS_OVERLAPPED,
};

use super::{Content, History};
use crate::error::{Error, Result};
use crate::platform::text::from_wide;

const CLASS: PCWSTR = w!("KlanzClipboard");
const MAX_TEXT: usize = 100_000;
const MAX_IMAGE: usize = 40 << 20;
/// Another program may have the clipboard open for a moment.
const ATTEMPTS: u32 = 8;
const RETRY: Duration = Duration::from_millis(25);
/// A bitmap file is a clipboard bitmap with this in front.
const FILE_HEADER: usize = 14;

const PAUSE_TIMER: usize = 1;
const PAUSE_MS: u32 = 250;

static APP: OnceLock<AppHandle> = OnceLock::new();
/// The window that hears about changes, while there is one.
static LISTENER: AtomicIsize = AtomicIsize::new(0);
const STARTING: isize = -1;

pub fn listen(app: &AppHandle, active: bool) {
    let _ = APP.set(app.clone());
    if active {
        let idle = LISTENER.compare_exchange(0, STARTING, Ordering::SeqCst, Ordering::SeqCst);
        if idle.is_ok() {
            thread::spawn(|| {
                if let Err(error) = run() {
                    eprintln!("clipboard: cannot be followed: {error}");
                }
                LISTENER.store(0, Ordering::SeqCst);
            });
        }
    } else {
        let window = LISTENER.load(Ordering::SeqCst);
        if window != 0 && window != STARTING {
            // SAFETY: at worst the window is already gone.
            let _ = unsafe {
                PostMessageW(Some(HWND(window as *mut _)), WM_CLOSE, WPARAM(0), LPARAM(0))
            };
        }
    }
}

fn run() -> Result<()> {
    // SAFETY: the window is created, used and destroyed on this thread.
    unsafe {
        let module = GetModuleHandleW(None)?;
        let class = WNDCLASSW {
            lpfnWndProc: Some(on_message),
            hInstance: module.into(),
            lpszClassName: CLASS,
            ..Default::default()
        };
        // Fails harmlessly from the second time on.
        RegisterClassW(&class);
        let window = CreateWindowExW(
            WINDOW_EX_STYLE(0),
            CLASS,
            None,
            WS_OVERLAPPED,
            0,
            0,
            0,
            0,
            Some(HWND_MESSAGE),
            None,
            Some(module.into()),
            None,
        )?;
        AddClipboardFormatListener(window)?;
        LISTENER.store(window.0 as isize, Ordering::SeqCst);
        // It may have been turned off while this was starting.
        let wanted = APP
            .get()
            .is_some_and(|app| crate::settings::current(app).clipboard.enabled);
        if !wanted {
            DestroyWindow(window)?;
        }
        let mut message = MSG::default();
        while GetMessageW(&mut message, None, 0, 0).as_bool() {
            DispatchMessageW(&message);
        }
    }
    Ok(())
}

unsafe extern "system" fn on_message(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    match message {
        WM_CLIPBOARDUPDATE => {
            // The program that copied may still be at it, and would fail if the
            // clipboard were taken away. Setting the timer again restarts it.
            SetTimer(Some(window), PAUSE_TIMER, PAUSE_MS, None);
            LRESULT(0)
        }
        WM_TIMER => {
            let _ = KillTimer(Some(window), PAUSE_TIMER);
            if let (Some(app), Some(content)) = (APP.get(), read()) {
                app.state::<History>().add(app, content);
            }
            LRESULT(0)
        }
        WM_DESTROY => {
            PostQuitMessage(0);
            LRESULT(0)
        }
        _ => DefWindowProcW(window, message, wparam, lparam),
    }
}

/// Closes the clipboard when dropped.
struct Session;

impl Session {
    fn open() -> Option<Self> {
        (0..ATTEMPTS).find_map(|attempt| {
            if attempt > 0 {
                thread::sleep(RETRY);
            }
            // SAFETY: balanced by `drop`.
            unsafe { OpenClipboard(None) }.ok().map(|()| Self)
        })
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        // SAFETY: this thread opened the clipboard.
        let _ = unsafe { CloseClipboard() };
    }
}

enum Raw {
    Text(Vec<u8>),
    Png(Vec<u8>),
    Bitmap(Vec<u8>),
}

fn read() -> Option<Content> {
    // Decoding takes a while, so it waits until others can copy again.
    match take()? {
        Raw::Text(bytes) => {
            let units: Vec<u16> = bytes
                .chunks_exact(2)
                .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
                .collect();
            let text = from_wide(&units);
            (!text.trim().is_empty()).then_some(Content::Text(text))
        }
        // The block can be larger than the picture in it.
        Raw::Png(bytes) => Some(Content::Image(trim_png(bytes).into())),
        Raw::Bitmap(bytes) => Some(Content::Image(to_png(&bytes)?.into())),
    }
}

/// Text first, as copied text may come with a picture of itself.
fn take() -> Option<Raw> {
    let _session = Session::open()?;
    if is_private() {
        return None;
    }
    let is_png =
        |bytes: &Vec<u8>| image::guess_format(bytes).is_ok_and(|format| format == ImageFormat::Png);
    data(CF_UNICODETEXT.0.into(), MAX_TEXT * 2)
        .map(Raw::Text)
        .or_else(|| data(png_format(), MAX_IMAGE).filter(is_png).map(Raw::Png))
        .or_else(|| data(CF_DIB.0.into(), MAX_IMAGE).map(Raw::Bitmap))
}

/// The marks password managers leave for programs like this one.
fn is_private() -> bool {
    // SAFETY: registering a known name only looks it up.
    let marked =
        |name| unsafe { IsClipboardFormatAvailable(RegisterClipboardFormatW(name)) }.is_ok();
    // SAFETY: as above.
    let history = unsafe { RegisterClipboardFormatW(w!("CanIncludeInClipboardHistory")) };
    marked(w!("ExcludeClipboardContentFromMonitorProcessing"))
        || marked(w!("Clipboard Viewer Ignore"))
        || data(history, 16).is_some_and(|value| value.first() == Some(&0))
}

fn png_format() -> u32 {
    // SAFETY: registering a known name only looks it up.
    unsafe { RegisterClipboardFormatW(w!("PNG")) }
}

/// The clipboard must be open. Larger data counts as missing.
fn data(format: u32, limit: usize) -> Option<Vec<u8>> {
    // SAFETY: the clipboard owns the block, which stays valid while it is
    // open; the block is unlocked before returning.
    unsafe {
        IsClipboardFormatAvailable(format).ok()?;
        let block = HGLOBAL(GetClipboardData(format).ok()?.0);
        let size = GlobalSize(block);
        if size == 0 || size > limit {
            return None;
        }
        let pointer = GlobalLock(block);
        if pointer.is_null() {
            return None;
        }
        let bytes = std::slice::from_raw_parts(pointer.cast::<u8>(), size).to_vec();
        let _ = GlobalUnlock(block);
        Some(bytes)
    }
}

/// Cuts off whatever follows the end of the picture, so that equal pictures
/// have equal bytes.
fn trim_png(mut png: Vec<u8>) -> Vec<u8> {
    const END: &[u8] = b"IEND";
    if let Some(index) = png.windows(END.len()).rposition(|part| part == END) {
        // The name is followed by a checksum of four bytes.
        png.truncate((index + END.len() + 4).min(png.len()));
    }
    png
}

fn to_png(bitmap: &[u8]) -> Option<Vec<u8>> {
    let number = |at: usize| Some(u32::from_le_bytes(bitmap.get(at..at + 4)?.try_into().ok()?));
    let header = number(0)?;
    let depth = number(12)? >> 16;
    let compression = number(16)?;
    let colors = match number(32)? {
        0 if depth <= 8 => 1 << depth,
        count => count,
    };
    // Old headers are followed by the masks they announce.
    let masks = if header == 40 && compression == 3 {
        12
    } else {
        0
    };
    let offset = FILE_HEADER as u32 + header + masks + colors * 4;

    let mut file = Vec::with_capacity(FILE_HEADER + bitmap.len());
    file.extend_from_slice(b"BM");
    file.extend_from_slice(&((FILE_HEADER + bitmap.len()) as u32).to_le_bytes());
    file.extend_from_slice(&[0; 4]);
    file.extend_from_slice(&offset.to_le_bytes());
    file.extend_from_slice(bitmap);

    let picture = image::load_from_memory_with_format(&file, ImageFormat::Bmp).ok()?;
    let mut png = Cursor::new(Vec::new());
    picture.write_to(&mut png, ImageFormat::Png).ok()?;
    Some(png.into_inner())
}

pub fn write(content: &Content) -> Result<()> {
    let formats = match content {
        Content::Text(text) => {
            let units = text.encode_utf16().chain([0]);
            vec![(
                u32::from(CF_UNICODETEXT.0),
                units.flat_map(u16::to_le_bytes).collect::<Vec<u8>>(),
            )]
        }
        Content::Image(png) => vec![
            (png_format(), png.to_vec()),
            (CF_DIB.0.into(), to_bitmap(png)?),
        ],
    };
    let _session =
        Session::open().ok_or_else(|| Error::message("another program is using the clipboard"))?;
    // SAFETY: the clipboard is open.
    unsafe { EmptyClipboard()? };
    for (format, bytes) in formats {
        put(format, &bytes)?;
    }
    Ok(())
}

fn to_bitmap(png: &Arc<[u8]>) -> Result<Vec<u8>> {
    let picture = image::load_from_memory(png)?.to_rgb8();
    let mut file = Cursor::new(Vec::new());
    picture.write_to(&mut file, ImageFormat::Bmp)?;
    Ok(file.into_inner().split_off(FILE_HEADER))
}

fn put(format: u32, bytes: &[u8]) -> Result<()> {
    // SAFETY: the block has the size of `bytes`, and belongs to the system as
    // soon as it accepts it.
    unsafe {
        let block = GlobalAlloc(GMEM_MOVEABLE, bytes.len())?;
        let pointer = GlobalLock(block);
        if pointer.is_null() {
            let _ = GlobalFree(Some(block));
            return Err(windows::core::Error::from_thread().into());
        }
        std::ptr::copy_nonoverlapping(bytes.as_ptr(), pointer.cast(), bytes.len());
        let _ = GlobalUnlock(block);
        if let Err(error) = SetClipboardData(format, Some(HANDLE(block.0))) {
            let _ = GlobalFree(Some(block));
            return Err(error.into());
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pictures_survive_the_round_trip() {
        let mut picture = image::RgbImage::new(3, 2);
        picture.put_pixel(2, 1, image::Rgb([200, 30, 10]));
        let mut png = Cursor::new(Vec::new());
        picture.write_to(&mut png, ImageFormat::Png).unwrap();
        let png: Arc<[u8]> = png.into_inner().into();

        let back = to_png(&to_bitmap(&png).unwrap()).unwrap();
        assert_eq!(image::load_from_memory(&back).unwrap().to_rgb8(), picture);

        let mut padded = png.to_vec();
        padded.extend([0; 20]);
        assert_eq!(trim_png(padded), png.to_vec());
        assert!(to_png(b"short").is_none());
    }
}
