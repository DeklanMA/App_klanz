use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub general: General,
    pub appearance: Appearance,
    pub dock: Dock,
    pub island: Island,
    pub spotlight: Spotlight,
    pub widgets: Widgets,
    pub agenda: Agenda,
    pub snippets: Snippets,
    pub displays: Displays,
    pub quiet: Quiet,
    pub shelf: Shelf,
    pub clipboard: Clipboard,
    pub focus: Focus,
    pub calendar: Calendar,
    pub prayer: Prayer,
    pub wellness: Wellness,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct General {
    pub launch_at_startup: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Theme {
    System,
    Dark,
    Light,
}

/// The tile behind the icons of applications.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum IconStyle {
    /// A tile in the colours of each logo.
    Vivid,
    Light,
    Dark,
    /// Everything in shades of the accent colour.
    Tinted,
    Glass,
    /// No tile at all.
    Plain,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum IconShape {
    Rounded,
    Circle,
    Square,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Appearance {
    pub theme: Theme,
    /// `#rrggbb`
    pub accent: String,
    /// 0 (solid) to 100 (clear).
    pub transparency: u8,
    /// 0 (off) to 100.
    pub blur: u8,
    pub animations: bool,
    pub icon_style: IconStyle,
    pub icon_shape: IconShape,
    /// `#rrggbb`; without one, folders look the way Windows draws them.
    pub folder_color: Option<String>,
    /// 24-hour clock instead of AM and PM.
    pub clock24h: bool,
}

impl Default for Appearance {
    fn default() -> Self {
        Self {
            theme: Theme::System,
            accent: "#0a84ff".into(),
            transparency: 50,
            blur: 0,
            animations: true,
            icon_style: IconStyle::Vivid,
            icon_shape: IconShape::Rounded,
            folder_color: None,
            clock24h: true,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum DockPosition {
    Bottom,
    Left,
    Right,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum DockAlignment {
    Start,
    Center,
    End,
}

/// What happens to the Windows taskbar.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TaskbarMode {
    Hidden,
    /// Slides in when the pointer reaches the screen edge.
    AutoHide,
    Normal,
}

/// `id` is either an `AppsFolder` identifier or an absolute path.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinnedApp {
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Dock {
    pub enabled: bool,
    pub position: DockPosition,
    pub alignment: DockAlignment,
    pub icon_size: u32,
    /// Between two icons, in logical pixels.
    pub icon_gap: u32,
    /// Between the dock and the edge of the screen, in logical pixels.
    pub edge_gap: u32,
    /// Of the bar alone, in percent; `None` follows the appearance.
    pub transparency: Option<u8>,
    /// Scale of the icon under the pointer; 1 disables the effect.
    pub magnification: f64,
    pub auto_hide: bool,
    pub show_running: bool,
    /// Network, volume, clock and the like at the end of a bottom dock.
    pub show_status: bool,
    /// Keeps maximised windows clear of the dock.
    pub reserve_space: bool,
    /// Only applies while the dock itself is enabled.
    pub taskbar: TaskbarMode,
    /// Parts of the control centre the user removed.
    pub hidden_controls: Vec<String>,
    pub pinned: Vec<PinnedApp>,
}

impl Default for Dock {
    fn default() -> Self {
        Self {
            enabled: true,
            position: DockPosition::Bottom,
            alignment: DockAlignment::Center,
            icon_size: 48,
            icon_gap: 9,
            edge_gap: 8,
            transparency: None,
            magnification: 1.6,
            auto_hide: false,
            show_running: true,
            show_status: true,
            reserve_space: false,
            taskbar: TaskbarMode::Hidden,
            hidden_controls: Vec::new(),
            pinned: Vec::new(),
        }
    }
}

/// `target` is a `klanz:` action or anything the Windows shell can open.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuickAction {
    pub id: String,
    pub label: String,
    pub icon: String,
    pub target: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum IslandStyle {
    /// Grows out of the screen's edge.
    Notch,
    /// Floats just below it.
    Island,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum IslandDesign {
    Classic,
    Horizon,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum IslandHiding {
    /// Only while a window is in the way.
    Smart,
    Always,
    Never,
}

/// What a slot of the idle island shows.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum IdleItem {
    None,
    Sky,
    Weather,
    Temperature,
    Clock,
    Date,
    Battery,
    Volume,
    Usage,
    Network,
    Camera,
    Mark,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct IdleLayout {
    pub left: IdleItem,
    pub center: IdleItem,
    pub right: IdleItem,
}

impl Default for IdleLayout {
    fn default() -> Self {
        Self {
            left: IdleItem::Sky,
            center: IdleItem::Clock,
            right: IdleItem::Usage,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TabId {
    Media,
    Shelf,
    Focus,
    Clipboard,
    Notifications,
    Downloads,
    Actions,
    Prayer,
    Convert,
    Wellness,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tab {
    pub id: TabId,
    pub enabled: bool,
}

pub fn default_tabs() -> Vec<Tab> {
    use TabId::*;
    let tab = |id, enabled| Tab { id, enabled };
    vec![
        tab(Media, true),
        tab(Shelf, true),
        tab(Focus, true),
        tab(Clipboard, true),
        tab(Notifications, true),
        tab(Downloads, true),
        tab(Actions, true),
        tab(Prayer, false),
        tab(Convert, true),
        tab(Wellness, false),
    ]
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Island {
    pub enabled: bool,
    pub style: IslandStyle,
    pub design: IslandDesign,
    /// Percent.
    pub scale: u32,
    pub hiding: IslandHiding,
    /// Over a browser, smart hiding waits until its tabs reach the island.
    pub browser_tabs: bool,
    /// Keeps maximised windows below the island.
    pub reserve_space: bool,
    pub hide_in_fullscreen: bool,
    /// Milliseconds.
    pub hide_duration: u32,
    /// Milliseconds.
    pub expand_duration: u32,
    pub show_clock: bool,
    /// Shows the volume keys' effect instead of the panel of Windows.
    pub volume_keys: bool,
    pub idle: IdleLayout,
    /// Every tab in order, hidden ones included.
    pub tabs: Vec<Tab>,
    pub show_media: bool,
    pub show_notifications: bool,
    pub show_downloads: bool,
    pub show_stats: bool,
    /// Looks up lyrics online, so it stays off until asked for.
    pub show_lyrics: bool,
    pub quick_actions: Vec<QuickAction>,
}

impl Default for Island {
    fn default() -> Self {
        let action = |id: &str, label: &str, icon: &str, target: &str| QuickAction {
            id: id.into(),
            label: label.into(),
            icon: icon.into(),
            target: target.into(),
        };
        Self {
            enabled: true,
            style: IslandStyle::Notch,
            design: IslandDesign::Classic,
            scale: 100,
            hiding: IslandHiding::Never,
            browser_tabs: true,
            reserve_space: false,
            hide_in_fullscreen: true,
            hide_duration: 380,
            expand_duration: 400,
            show_clock: true,
            volume_keys: true,
            idle: IdleLayout::default(),
            tabs: default_tabs(),
            show_media: true,
            show_notifications: true,
            show_downloads: true,
            show_stats: true,
            show_lyrics: false,
            quick_actions: vec![
                action("search", "Search", "search", "klanz:spotlight"),
                action("snip", "Snip", "scissors", "ms-screenclip:"),
                action("tasks", "Tasks", "activity", "taskmgr.exe"),
                action("lock", "Lock", "lock", "klanz:lock"),
                action("settings", "Settings", "settings", "klanz:settings"),
            ],
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Spotlight {
    pub shortcut: String,
    pub search_files: bool,
    /// Tapping the Windows key opens Spotlight instead of Start.
    pub windows_key: bool,
    /// Searched in addition to the user's own folders.
    pub extra_folders: Vec<String>,
}

impl Default for Spotlight {
    fn default() -> Self {
        Self {
            shortcut: "Alt+Space".into(),
            search_files: true,
            windows_key: true,
            extra_folders: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum WidgetKind {
    Clock,
    Calendar,
    Weather,
    Cpu,
    Memory,
    Network,
    Battery,
    System,
}

/// Position and size in logical pixels, relative to the work area.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Widget {
    pub kind: WidgetKind,
    /// One of the designs the page knows for this kind; empty for the first.
    #[serde(default)]
    pub style: String,
    pub enabled: bool,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TemperatureUnit {
    Celsius,
    Fahrenheit,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Place {
    pub name: String,
    pub latitude: f64,
    pub longitude: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Widgets {
    pub enabled: bool,
    /// Locked widgets cannot be moved or resized.
    pub locked: bool,
    pub place: Option<Place>,
    pub unit: TemperatureUnit,
    pub items: Vec<Widget>,
}

impl Default for Widgets {
    fn default() -> Self {
        Self {
            enabled: true,
            locked: false,
            place: None,
            unit: TemperatureUnit::Celsius,
            items: default_widgets(),
        }
    }
}

/// Texts that are often needed, found by name in Spotlight.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Snippets {
    pub items: Vec<Snippet>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Snippet {
    pub id: String,
    pub name: String,
    pub text: String,
}

/// Events added in the calendar panel.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Agenda {
    pub events: Vec<Event>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Event {
    pub id: String,
    /// `yyyy-mm-dd`, in local time; the first day if it repeats.
    pub date: String,
    pub title: String,
    /// `hh:mm`, or nothing for the whole day.
    #[serde(default)]
    pub time: Option<String>,
    #[serde(default)]
    pub repeat: Repeat,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Repeat {
    #[default]
    Never,
    Weekly,
    Monthly,
    Yearly,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Displays {
    /// Device name such as `\\.\DISPLAY2`; the primary display otherwise.
    pub target: Option<String>,
    pub dock_everywhere: bool,
    pub island_everywhere: bool,
    /// Displays on which the dock and island always tuck themselves away.
    pub auto_hide: Vec<String>,
}

/// Applications that make parts of Klanz disappear while they are in front.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Quiet {
    pub apps: Vec<QuietApp>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuietApp {
    pub id: String,
    pub name: String,
    pub dock: bool,
    pub island: bool,
}

/// Files kept at hand in the island. They stay where they are on disk.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Shelf {
    pub files: Vec<String>,
}

/// Off until asked for, as copied text can be private.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Clipboard {
    pub enabled: bool,
    pub save: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FocusPhase {
    Work,
    Rest,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FocusTimer {
    pub phase: FocusPhase,
    /// Unix time in milliseconds; `None` while paused.
    pub ends_at: Option<f64>,
    /// Milliseconds left when it was last started or paused.
    pub remaining: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Focus {
    pub work_minutes: u32,
    pub rest_minutes: u32,
    pub timer: Option<FocusTimer>,
}

impl Default for Focus {
    fn default() -> Self {
        Self {
            work_minutes: 25,
            rest_minutes: 5,
            timer: None,
        }
    }
}

/// A subscribed iCalendar address.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarFeed {
    pub id: String,
    pub name: String,
    pub url: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Calendar {
    pub feeds: Vec<CalendarFeed>,
    pub hijri: bool,
    /// Shows the next event in the island.
    pub up_next: bool,
    /// Minutes before an event; 0 turns reminders off.
    pub reminder: u32,
}

impl Default for Calendar {
    fn default() -> Self {
        Self {
            feeds: Vec::new(),
            hijri: false,
            up_next: true,
            reminder: 10,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PrayerMethod {
    Kemenag,
    MuslimWorldLeague,
    UmmAlQura,
    Egypt,
    Karachi,
    NorthAmerica,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Prayer {
    pub method: PrayerMethod,
    /// Asr when a shadow is twice an object's length instead of once.
    pub hanafi: bool,
    pub reminders: bool,
}

impl Default for Prayer {
    fn default() -> Self {
        Self {
            method: PrayerMethod::Kemenag,
            hanafi: false,
            reminders: false,
        }
    }
}

/// Minutes between reminders; 0 turns one off.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Wellness {
    pub enabled: bool,
    pub stand: u32,
    pub water: u32,
    pub eyes: u32,
}

impl Default for Wellness {
    fn default() -> Self {
        Self {
            enabled: false,
            stand: 60,
            water: 90,
            eyes: 20,
        }
    }
}

pub fn default_widgets() -> Vec<Widget> {
    use WidgetKind::*;
    let widget = |kind, enabled, x, y, width, height| Widget {
        kind,
        style: String::new(),
        enabled,
        x,
        y,
        width,
        height,
    };
    vec![
        widget(Clock, true, 760.0, 80.0, 400.0, 170.0),
        widget(Weather, false, 30.0, 240.0, 160.0, 160.0),
        widget(Calendar, false, 210.0, 240.0, 160.0, 160.0),
        widget(Cpu, false, 30.0, 420.0, 160.0, 160.0),
        widget(Memory, false, 210.0, 420.0, 160.0, 160.0),
        widget(Network, false, 30.0, 600.0, 340.0, 110.0),
        widget(Battery, false, 390.0, 60.0, 160.0, 160.0),
        widget(System, false, 390.0, 240.0, 340.0, 180.0),
    ]
}
