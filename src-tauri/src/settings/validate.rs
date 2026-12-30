//! Settings arrive from disk and from the UI; neither is trusted to be sane.

use std::collections::HashSet;

use super::model::{default_tabs, default_widgets, Appearance, Settings, Spotlight};

pub const MIN_WIDGET_SIZE: f64 = 110.0;
const MAX_WIDGET_SIZE: f64 = 800.0;
const MAX_STYLE_LENGTH: usize = 24;
/// Two rows in the expanded island.
const MAX_QUICK_ACTIONS: usize = 10;
const MAX_COORDINATE: f64 = 20_000.0;
const MAX_SHELF_FILES: usize = 40;
/// Settings are read and written as a whole, so they have to stay small.
const MAX_SNIPPETS: usize = 200;
const MAX_SNIPPET_LENGTH: usize = 5000;
const MAX_REMINDER_MINUTES: u32 = 240;

pub fn sanitize(mut settings: Settings) -> Settings {
    let appearance = &mut settings.appearance;
    appearance.transparency = appearance.transparency.min(100);
    appearance.blur = appearance.blur.min(100);
    if !is_hex_color(&appearance.accent) {
        appearance.accent = Appearance::default().accent;
    }
    appearance.folder_color = appearance.folder_color.take().filter(|c| is_hex_color(c));

    let dock = &mut settings.dock;
    dock.icon_size = dock.icon_size.clamp(28, 96);
    dock.icon_gap = dock.icon_gap.min(32);
    dock.edge_gap = dock.edge_gap.min(64);
    dock.transparency = dock.transparency.map(|percent| percent.min(100));
    dock.magnification = clamp(dock.magnification, 1.0, 2.0);
    let mut seen = HashSet::new();
    dock.pinned
        .retain(|app| !app.id.is_empty() && seen.insert(app.id.to_lowercase()));

    let island = &mut settings.island;
    island.quick_actions.truncate(MAX_QUICK_ACTIONS);
    island.scale = island.scale.clamp(80, 150);
    island.hide_duration = island.hide_duration.clamp(100, 800);
    island.expand_duration = island.expand_duration.clamp(100, 800);
    let mut seen = Vec::new();
    island.tabs.retain(|tab| {
        let fresh = !seen.contains(&tab.id);
        seen.push(tab.id);
        fresh
    });
    island.tabs.extend(
        default_tabs()
            .into_iter()
            .filter(|tab| !seen.contains(&tab.id)),
    );

    let snippets = &mut settings.snippets.items;
    snippets.retain(|snippet| {
        !snippet.name.trim().is_empty()
            && !snippet.text.is_empty()
            && snippet.text.chars().count() <= MAX_SNIPPET_LENGTH
    });
    snippets.truncate(MAX_SNIPPETS);

    for event in &mut settings.agenda.events {
        event.time = event.time.take().filter(|time| is_time(time));
    }

    let mut seen = HashSet::new();
    settings
        .quiet
        .apps
        .retain(|app| !app.id.is_empty() && seen.insert(app.id.to_lowercase()));
    let mut seen = HashSet::new();
    settings
        .shelf
        .files
        .retain(|file| !file.is_empty() && seen.insert(file.to_lowercase()));
    settings.shelf.files.truncate(MAX_SHELF_FILES);
    settings.focus.work_minutes = settings.focus.work_minutes.clamp(1, 180);
    settings.focus.rest_minutes = settings.focus.rest_minutes.clamp(1, 60);
    settings.calendar.reminder = settings.calendar.reminder.min(MAX_REMINDER_MINUTES);
    let wellness = &mut settings.wellness;
    for minutes in [&mut wellness.stand, &mut wellness.water, &mut wellness.eyes] {
        *minutes = (*minutes).min(MAX_REMINDER_MINUTES);
    }

    if settings.spotlight.shortcut.trim().is_empty() {
        settings.spotlight.shortcut = Spotlight::default().shortcut;
    }

    let items = &mut settings.widgets.items;
    let mut seen = Vec::new();
    items.retain(|widget| {
        let fresh = !seen.contains(&widget.kind);
        seen.push(widget.kind);
        fresh
    });
    // Widgets introduced by a newer version join with their defaults.
    items.extend(
        default_widgets()
            .into_iter()
            .filter(|widget| !seen.contains(&widget.kind)),
    );
    for widget in items {
        if widget.style.len() > MAX_STYLE_LENGTH {
            widget.style.clear();
        }
        widget.width = clamp(widget.width, MIN_WIDGET_SIZE, MAX_WIDGET_SIZE);
        widget.height = clamp(widget.height, MIN_WIDGET_SIZE, MAX_WIDGET_SIZE);
        widget.x = clamp(widget.x, 0.0, MAX_COORDINATE);
        widget.y = clamp(widget.y, 0.0, MAX_COORDINATE);
    }

    settings
}

fn clamp(value: f64, min: f64, max: f64) -> f64 {
    if value.is_finite() {
        value.clamp(min, max)
    } else {
        min
    }
}

fn is_hex_color(value: &str) -> bool {
    value
        .strip_prefix('#')
        .is_some_and(|hex| hex.len() == 6 && hex.bytes().all(|byte| byte.is_ascii_hexdigit()))
}

/// `hh:mm` on a 24-hour clock.
fn is_time(text: &str) -> bool {
    let part = |text: &str, limit: u8| {
        text.len() == 2
            && text.bytes().all(|byte| byte.is_ascii_digit())
            && text.parse::<u8>().is_ok_and(|value| value < limit)
    };
    text.split_once(':')
        .is_some_and(|(hour, minute)| part(hour, 24) && part(minute, 60))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::model::{PinnedApp, Repeat, Snippet, WidgetKind};

    #[test]
    fn defaults_are_already_valid() {
        assert_eq!(sanitize(Settings::default()), Settings::default());
    }

    #[test]
    fn clamps_out_of_range_values() {
        let mut settings = Settings::default();
        settings.appearance.accent = "red; }".into();
        settings.appearance.blur = 250;
        settings.dock.icon_size = 4000;
        settings.dock.edge_gap = 900;
        settings.dock.transparency = Some(200);
        settings.dock.magnification = f64::NAN;
        settings.widgets.items[0].width = 1.0;
        let clean = sanitize(settings);
        assert_eq!(clean.appearance.accent, "#0a84ff");
        assert_eq!(clean.appearance.blur, 100);
        assert_eq!(clean.dock.icon_size, 96);
        assert_eq!(clean.dock.edge_gap, 64);
        assert_eq!(clean.dock.transparency, Some(100));
        assert_eq!(clean.dock.magnification, 1.0);
        assert_eq!(clean.widgets.items[0].width, MIN_WIDGET_SIZE);
    }

    #[test]
    fn reads_events_of_older_versions_and_drops_impossible_times() {
        let mut settings: Settings = serde_json::from_str(
            r#"{"agenda":{"events":[
                {"id":"a","date":"2026-12-30","title":"Old"},
                {"id":"b","date":"2026-12-30","title":"New","time":"09:30","repeat":"monthly"},
                {"id":"c","date":"2026-12-30","title":"Bad","time":"24:00"}
            ]}}"#,
        )
        .unwrap();
        settings = sanitize(settings);
        let events = &settings.agenda.events;
        assert_eq!((&events[0].time, events[0].repeat), (&None, Repeat::Never));
        assert_eq!(events[1].time.as_deref(), Some("09:30"));
        assert_eq!(events[1].repeat, Repeat::Monthly);
        assert_eq!(events[2].time, None);
    }

    #[test]
    fn leaves_out_snippets_that_are_empty_or_huge() {
        let mut settings = Settings::default();
        settings.snippets.items = [
            ("a", "text"),
            ("", "text"),
            ("b", ""),
            ("c", &"x".repeat(9000)),
        ]
        .map(|(name, text)| Snippet {
            id: name.into(),
            name: name.into(),
            text: text.into(),
        })
        .into();
        let items = sanitize(settings).snippets.items;
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].name, "a");
    }

    #[test]
    fn keeps_every_tab_once_in_the_chosen_order() {
        let mut settings = Settings::default();
        settings.island.scale = 900;
        let last = *settings.island.tabs.last().unwrap();
        settings.island.tabs = vec![last, last];
        let clean = sanitize(settings).island;
        assert_eq!(clean.scale, 150);
        assert_eq!(clean.tabs.len(), default_tabs().len());
        assert_eq!(clean.tabs[0], last);
        assert_eq!(clean.tabs[1].id, default_tabs()[0].id);
    }

    #[test]
    fn removes_duplicates_and_restores_missing_widgets() {
        let mut settings = Settings::default();
        let pin = |id: &str| PinnedApp {
            id: id.into(),
            name: id.into(),
        };
        settings.dock.pinned = vec![pin("Chrome"), pin("chrome"), pin("")];
        settings.widgets.items.truncate(1);
        let first = settings.widgets.items[0].clone();
        settings.widgets.items.push(first);
        let clean = sanitize(settings);
        assert_eq!(clean.dock.pinned.len(), 1);
        assert_eq!(clean.widgets.items.len(), default_widgets().len());
        assert_eq!(clean.widgets.items[0].kind, WidgetKind::Clock);
    }
}
