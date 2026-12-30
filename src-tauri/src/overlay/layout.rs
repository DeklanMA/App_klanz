//! Pure geometry: where each overlay window sits, in logical pixels.

use crate::settings::model::{Dock, DockPosition, Island, IslandStyle};

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// Room beside the magnified icons for the tallest panel.
const DOCK_MARGIN: f64 = 580.0;
const DOCK_SIDE_MARGIN: f64 = 290.0;
const ISLAND: (f64, f64) = (840.0, 268.0);
/// The closed island while music plays, without and with lyrics.
const ISLAND_CLOSED: (f64, f64) = (196.0, 42.0);
const ISLAND_SINGING: (f64, f64) = (470.0, 54.0);
/// Between the screen's edge and a floating island; the page uses the same.
const ISLAND_GAP: f64 = 8.0;
/// Padding and a little air around the dock's icons.
const DOCK_FRAME: f64 = 24.0;
const SPOTLIGHT: (f64, f64) = (680.0, 480.0);

/// The dock window spans its whole screen edge; the hit region keeps the
/// empty part click-through.
pub fn dock(work: Rect, dock: &Dock) -> Rect {
    let margin = match dock.position {
        DockPosition::Bottom => DOCK_MARGIN,
        DockPosition::Left | DockPosition::Right => DOCK_SIDE_MARGIN,
    };
    let available = match dock.position {
        DockPosition::Bottom => work.height,
        DockPosition::Left | DockPosition::Right => work.width,
    };
    let thickness =
        (f64::from(dock.icon_size) * dock.magnification + f64::from(dock.edge_gap) + margin)
            .ceil()
            .min(available);
    match dock.position {
        DockPosition::Bottom => Rect {
            y: work.y + work.height - thickness,
            height: thickness,
            ..work
        },
        DockPosition::Left => Rect {
            width: thickness,
            ..work
        },
        DockPosition::Right => Rect {
            x: work.x + work.width - thickness,
            width: thickness,
            ..work
        },
    }
}

/// What the dock takes up along its edge at rest.
pub fn dock_thickness(dock: &Dock) -> f64 {
    f64::from(dock.icon_size + dock.edge_gap) + DOCK_FRAME
}

pub fn island(work: Rect, island: &Island) -> Rect {
    let scale = f64::from(island.scale) / 100.0;
    centered(work, (ISLAND.0 * scale, ISLAND.1 * scale), 0.0)
}

/// The part of the screen the closed island covers, from the edge down.
pub fn island_closed(work: Rect, island: &Island) -> Rect {
    let scale = f64::from(island.scale) / 100.0;
    let (width, height) = if island.show_lyrics {
        ISLAND_SINGING
    } else {
        ISLAND_CLOSED
    };
    let gap = match island.style {
        IslandStyle::Notch => 0.0,
        IslandStyle::Island => ISLAND_GAP,
    };
    centered(work, (width * scale, (height + gap) * scale), 0.0)
}

pub fn spotlight(work: Rect) -> Rect {
    centered(work, SPOTLIGHT, work.height * 0.2)
}

fn centered(work: Rect, (width, height): (f64, f64), top: f64) -> Rect {
    let width = width.min(work.width);
    Rect {
        x: work.x + ((work.width - width) / 2.0).round(),
        y: work.y + top.round(),
        width,
        height: height.min(work.height),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const WORK: Rect = Rect {
        x: 100.0,
        y: 0.0,
        width: 1920.0,
        height: 1040.0,
    };

    #[test]
    fn dock_hugs_its_edge() {
        let mut settings = Dock::default();
        let bottom = dock(WORK, &settings);
        assert_eq!(bottom.y + bottom.height, 1040.0);
        assert_eq!(bottom.width, WORK.width);

        assert_eq!(dock_thickness(&settings), 80.0);
        settings.edge_gap += 20;
        assert_eq!(dock_thickness(&settings), 100.0);
        assert_eq!(dock(WORK, &settings).height, bottom.height + 20.0);

        settings.position = DockPosition::Right;
        let right = dock(WORK, &settings);
        assert_eq!(right.x + right.width, 2020.0);
        assert_eq!(right.height, WORK.height);

        settings.position = DockPosition::Left;
        assert_eq!(dock(WORK, &settings).x, 100.0);
    }

    #[test]
    fn centred_windows_fit_small_screens() {
        let small = Rect {
            width: 400.0,
            height: 200.0,
            ..WORK
        };
        let mut settings = Island::default();
        assert_eq!(island(small, &settings).width, 400.0);
        assert_eq!(island(small, &settings).height, 200.0);
        assert_eq!(island(WORK, &settings).x, 100.0 + (1920.0 - 840.0) / 2.0);

        settings.scale = 150;
        settings.style = IslandStyle::Island;
        assert_eq!(island(WORK, &settings).width, 1260.0);
        assert_eq!(island_closed(WORK, &settings).height, 75.0);
    }
}
