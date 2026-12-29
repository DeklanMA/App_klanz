//! Screen space kept free of maximised windows, the way the taskbar does it.
//!
//! A window that reserves space is an "app bar" to the shell, which also gives
//! the space back when the window is gone, even after a crash.

use windows::Win32::Foundation::{HWND, RECT};
use windows::Win32::UI::Shell::{
    SHAppBarMessage, ABE_BOTTOM, ABE_LEFT, ABE_RIGHT, ABE_TOP, ABM_NEW, ABM_QUERYPOS, ABM_REMOVE,
    ABM_SETPOS, APPBARDATA,
};
use windows::Win32::UI::WindowsAndMessaging::WM_APP;

use super::displays::Display;
use super::layout::Rect;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Edge {
    Top,
    Bottom,
    Left,
    Right,
}

struct Reservation {
    window: isize,
    display: String,
    edge: Edge,
    granted: RECT,
}

#[derive(Default)]
pub struct Reservations(Vec<Reservation>);

impl Reservations {
    /// The work area as it would be without our own reservations, so that a
    /// surface sits on the space it reserved instead of next to it.
    pub fn unreserved(&self, display: &Display) -> Rect {
        let mut work = display.work;
        for reservation in self.0.iter().filter(|held| held.display == display.id) {
            let (edge, granted) = (reservation.edge, reservation.granted);
            let size = thickness(edge, granted);
            // Until Windows has adopted the reservation, it takes nothing away.
            if inner(edge, granted) != near_edge(edge, work) {
                continue;
            }
            let window = HWND(reservation.window as *mut _);
            let now = query(window, edge, size, display.bounds);
            let gained = match edge {
                Edge::Top | Edge::Left => near_edge(edge, work) - outer(edge, now),
                Edge::Bottom | Edge::Right => outer(edge, now) - near_edge(edge, work),
            };
            work = grow(work, edge, gained.max(0).into());
        }
        work
    }

    /// Reserves `size` physical pixels, or nothing when it is zero.
    pub fn set(&mut self, window: HWND, display: &Display, edge: Edge, size: i32) {
        let handle = window.0 as isize;
        let existing = self.0.iter().position(|held| held.window == handle);
        if size <= 0 {
            if let Some(index) = existing {
                self.0.swap_remove(index);
                send(ABM_REMOVE, window, edge, RECT::default());
            }
            return;
        }
        if existing.is_none() {
            send(ABM_NEW, window, edge, RECT::default());
        }
        let wanted = query(window, edge, size, display.bounds);
        if let Some(index) = existing {
            let held = &self.0[index];
            if held.edge == edge && held.granted == wanted && held.display == display.id {
                return;
            }
            self.0.swap_remove(index);
        }
        let granted = send(ABM_SETPOS, window, edge, wanted);
        self.0.push(Reservation {
            window: handle,
            display: display.id.clone(),
            edge,
            granted,
        });
    }
}

/// Where the shell would put a bar of this size: next to the taskbar.
fn query(window: HWND, edge: Edge, size: i32, bounds: Rect) -> RECT {
    let whole = RECT {
        left: bounds.x as i32,
        top: bounds.y as i32,
        right: (bounds.x + bounds.width) as i32,
        bottom: (bounds.y + bounds.height) as i32,
    };
    // Only the outer side is adjusted; the inner one has to follow.
    slice(
        send(ABM_QUERYPOS, window, edge, slice(whole, edge, size)),
        edge,
        size,
    )
}

fn slice(mut rect: RECT, edge: Edge, size: i32) -> RECT {
    match edge {
        Edge::Top => rect.bottom = rect.top + size,
        Edge::Bottom => rect.top = rect.bottom - size,
        Edge::Left => rect.right = rect.left + size,
        Edge::Right => rect.left = rect.right - size,
    }
    rect
}

fn thickness(edge: Edge, rect: RECT) -> i32 {
    match edge {
        Edge::Top | Edge::Bottom => rect.bottom - rect.top,
        Edge::Left | Edge::Right => rect.right - rect.left,
    }
}

fn outer(edge: Edge, rect: RECT) -> i32 {
    match edge {
        Edge::Top => rect.top,
        Edge::Bottom => rect.bottom,
        Edge::Left => rect.left,
        Edge::Right => rect.right,
    }
}

fn inner(edge: Edge, rect: RECT) -> i32 {
    match edge {
        Edge::Top => rect.bottom,
        Edge::Bottom => rect.top,
        Edge::Left => rect.right,
        Edge::Right => rect.left,
    }
}

fn near_edge(edge: Edge, work: Rect) -> i32 {
    match edge {
        Edge::Top => work.y as i32,
        Edge::Bottom => (work.y + work.height) as i32,
        Edge::Left => work.x as i32,
        Edge::Right => (work.x + work.width) as i32,
    }
}

fn grow(mut work: Rect, edge: Edge, by: f64) -> Rect {
    match edge {
        Edge::Top => {
            work.y -= by;
            work.height += by;
        }
        Edge::Bottom => work.height += by,
        Edge::Left => {
            work.x -= by;
            work.width += by;
        }
        Edge::Right => work.width += by,
    }
    work
}

fn send(message: u32, window: HWND, edge: Edge, rect: RECT) -> RECT {
    let mut data = APPBARDATA {
        cbSize: size_of::<APPBARDATA>() as u32,
        hWnd: window,
        // Position changes are noticed through the work area instead.
        uCallbackMessage: WM_APP + 80,
        uEdge: match edge {
            Edge::Top => ABE_TOP,
            Edge::Bottom => ABE_BOTTOM,
            Edge::Left => ABE_LEFT,
            Edge::Right => ABE_RIGHT,
        },
        rc: rect,
        ..Default::default()
    };
    // SAFETY: `data` is initialised with its size and outlives the call.
    unsafe { SHAppBarMessage(message, &mut data) };
    data.rc
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slices_and_grows_every_edge() {
        let rect = RECT {
            left: 0,
            top: 0,
            right: 100,
            bottom: 80,
        };
        let work = Rect {
            x: 10.0,
            y: 10.0,
            width: 80.0,
            height: 60.0,
        };
        for edge in [Edge::Top, Edge::Bottom, Edge::Left, Edge::Right] {
            let part = slice(rect, edge, 10);
            assert_eq!(thickness(edge, part), 10);
            assert_eq!(outer(edge, part), outer(edge, rect));
            assert_eq!(inner(edge, part), near_edge(edge, work));
            assert_eq!(near_edge(edge, grow(work, edge, 10.0)), outer(edge, rect));
        }
    }
}
