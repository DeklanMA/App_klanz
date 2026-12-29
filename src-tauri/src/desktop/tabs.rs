//! Finds where a browser's tabs are, through the interface screen readers use.

use std::path::Path;

use windows::Win32::Foundation::{HWND, RECT};
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER};
use windows::Win32::UI::Accessibility::{
    CUIAutomation8, IUIAutomation2, IUIAutomationCacheRequest, IUIAutomationElement,
    TreeScope_Children, UIA_BoundingRectanglePropertyId, UIA_ControlTypePropertyId,
    UIA_DocumentControlTypeId, UIA_TabItemControlTypeId,
};

/// Browsers answer in a few milliseconds; a busy one must not hold us up.
const TIMEOUT_MS: u32 = 300;
/// The tab strip is near the top of the tree.
const MAX_DEPTH: usize = 12;
const MAX_ELEMENTS: usize = 600;
/// Room for the "new tab" button that follows the last tab, as a share of the
/// strip's height.
const NEW_TAB: f64 = 1.3;

/// Programs with their tabs in the title bar, told by their executable.
pub fn is_browser(program: &Path) -> bool {
    const BROWSERS: [&str; 13] = [
        "arc",
        "brave",
        "chrome",
        "chromium",
        "firefox",
        "floorp",
        "librewolf",
        "msedge",
        "opera",
        "thorium",
        "vivaldi",
        "waterfox",
        "zen",
    ];
    program.file_stem().is_some_and(|name| {
        let name = name.to_string_lossy().to_lowercase();
        BROWSERS.contains(&name.as_str())
    })
}

#[derive(Default)]
pub struct Reader(Option<Automation>);

struct Automation {
    client: IUIAutomation2,
    request: IUIAutomationCacheRequest,
}

impl Reader {
    /// Bounds of every tab, or `None` when the browser does not say. Expects
    /// COM to be initialised on the calling thread.
    pub fn read(&mut self, window: HWND) -> Option<Vec<RECT>> {
        if self.0.is_none() {
            self.0 = Automation::new()
                .inspect_err(|error| eprintln!("tabs: accessibility is unavailable: {error}"))
                .ok();
        }
        let tabs = self.0.as_ref()?.tabs(window).ok()?;
        (!tabs.is_empty()).then_some(tabs)
    }
}

impl Automation {
    fn new() -> windows::core::Result<Self> {
        // SAFETY: COM is initialised, as `read` asks for.
        unsafe {
            let client: IUIAutomation2 =
                CoCreateInstance(&CUIAutomation8, None, CLSCTX_INPROC_SERVER)?;
            client.SetConnectionTimeout(TIMEOUT_MS)?;
            client.SetTransactionTimeout(TIMEOUT_MS)?;
            let request = client.CreateCacheRequest()?;
            request.AddProperty(UIA_ControlTypePropertyId)?;
            request.AddProperty(UIA_BoundingRectanglePropertyId)?;
            Ok(Self { client, request })
        }
    }

    /// Walks level by level and stops at the first one with tabs. Web pages are
    /// skipped: they are large, and can contain tabs of their own.
    fn tabs(&self, window: HWND) -> windows::core::Result<Vec<RECT>> {
        // SAFETY: all interfaces belong to this thread's apartment.
        unsafe {
            let everything = self.client.CreateTrueCondition()?;
            let mut level = vec![self.client.ElementFromHandle(window)?];
            let mut seen = 0;
            for _ in 0..MAX_DEPTH {
                let mut next: Vec<IUIAutomationElement> = Vec::new();
                let mut tabs = Vec::new();
                for parent in &level {
                    let children =
                        parent.FindAllBuildCache(TreeScope_Children, &everything, &self.request)?;
                    for index in 0..children.Length()? {
                        let child = children.GetElement(index)?;
                        let kind = child.CachedControlType()?;
                        if kind == UIA_TabItemControlTypeId {
                            tabs.push(with_new_tab(child.CachedBoundingRectangle()?));
                        } else if kind != UIA_DocumentControlTypeId {
                            next.push(child);
                        }
                    }
                }
                seen += next.len();
                if !tabs.is_empty() || next.is_empty() || seen > MAX_ELEMENTS {
                    return Ok(tabs);
                }
                level = next;
            }
            Ok(Vec::new())
        }
    }
}

fn with_new_tab(mut tab: RECT) -> RECT {
    tab.right += (f64::from(tab.bottom - tab.top) * NEW_TAB) as i32;
    tab
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn leaves_room_for_the_new_tab_button() {
        let tab = RECT {
            left: 10,
            top: 0,
            right: 200,
            bottom: 30,
        };
        assert_eq!(with_new_tab(tab).right, 239);
        assert_eq!(with_new_tab(tab).left, 10);
    }

    /// Prints what open browsers report: `cargo test tabs -- --ignored --nocapture`.
    #[test]
    #[ignore = "needs an open browser"]
    fn reads_open_browsers() {
        let _apartment = crate::platform::com::Apartment::enter();
        let mut reader = Reader::default();
        for window in crate::desktop::app_windows() {
            let program = crate::desktop::running::executable(window);
            // Some programs change how they work once a screen reader calls.
            if !program.as_ref().is_some_and(|path| is_browser(path)) {
                continue;
            }
            let started = std::time::Instant::now();
            let tabs = reader.read(window);
            println!("{program:?} {:?} {tabs:?}", started.elapsed());
        }
    }
}
