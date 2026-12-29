# Architecture

Rust owns state, windows and everything that touches the system. React renders
what it is told and sends commands back. No feature imports another feature's
internals, so each can be changed or removed alone.

```
src-tauri/src/             src/
  overlay/     windows       app/        picks a module by window label
  settings/    store         ipc/        typed commands, events, asset URLs
  apps/        catalog       settings/   settings store shared by all windows
  desktop/     windows       theme/      settings to CSS variables, glass
  system/      metrics       hooks/      feeds, metrics, hit regions
  activity/    island data   modules/    dock, island, spotlight, widgets, settings
  search/      spotlight
  shell/       taskbar, tray icons, keyboard hook
  clipboard/   history and its encrypted store
  controls/    sound, brightness, radios, night light, do not disturb
  calendar.rs, files.rs, wallpaper.rs, assets.rs, shortcuts.rs, startup.rs, tray.rs
  platform/    Win32 helpers
```

## Windows

Each surface is its own transparent window, created by `overlay::sync`. That
function compares the settings with what exists, then creates, moves or destroys
windows, so it is safe to call after any change.

| Window      | Layer                                   | Takes focus |
| ----------- | --------------------------------------- | ----------- |
| `widgets`   | Bottom, owned by the desktop            | No          |
| `dock`      | Topmost, hidden during full-screen apps | No          |
| `island`    | Topmost, hidden during full-screen apps | No          |
| `spotlight` | Topmost, hidden until called            | Yes         |
| `settings`  | Normal window, created on demand        | Yes         |

**Hit regions.** Overlay windows are larger than what they show, to leave room for
magnified icons and the expanded island. The page reports the visible rectangles
and Rust applies them as the window's region; clicks elsewhere fall through. This
needs no cursor polling. Two rules follow:

- Overlays must not have frame styles, or Windows paints a classic caption
  (`native::make_overlay`).
- A region is never removed, only enlarged to the whole window.

**Displays.** The primary display uses the plain labels; others add their name, as in
`dock:DISPLAY2`. The page only looks at the part before the colon.

**Hidden or tucked** (`overlay/visibility.rs`). _Hidden_ windows are gone: a full-screen
app or one from the quiet list is in front. _Tucked_ ones slide away and return when
the pointer touches the edge; the page animates this from the `tucked` feed.

**Reserved space** (`overlay/reserve.rs`) registers an app bar, so maximised windows
stop at the dock or island. It is released when Klanz exits.

**Dropped files** (`overlay/drops.rs`). WebView2 removes Tauri's drop target from the
window under the pointer, so it is registered again after the page has loaded.

**Window previews.** The page lays out empty frames and reports where they are; the
compositor then draws the live windows over them (`desktop/preview.rs`). No pixels
pass through Klanz.

## Replacing the taskbar

A hidden taskbar stays hidden after the process that did it is gone. Before hiding
it, Klanz therefore starts a copy of itself as a guard, which waits for the main
process to end in any way and then restores the taskbar (`shell/taskbar.rs`). Two
`klanz.exe` processes are expected. When stopping Klanz by force, end the main
one only; if both are killed, the next start puts things right.

**Keyboard** (`shell/keyboard.rs`). One hook serves the volume keys and the Windows key.
Volume keys are swallowed and applied by Klanz, so the system popup never appears;
the island shows the level instead (`shell/volume_keys.rs`).

**Windows key** (`shell/start_key.rs`). Windows does not see the key until another
one joins it, so a lone tap never opens Start. Tauri's raw key events are turned off
because they keep the hook from running while a Klanz window is focused.

**Tray icons** (`shell/tray_icons.rs`). The registry lists the icons. On the first
click, a stand-in taskbar exists for under a second to learn which message the
program expects; everything it receives is passed on to the real taskbar.

**Dock panels** (`modules/dock/panels`). The dock never takes focus, so while a panel
is open a thread watches for clicks elsewhere and Escape (`overlay/dismiss.rs`). Text
fields make the window focusable only while they are in use (`useTextEntry`).

## Data flow

- **Settings**: a window sends a merge patch, `SettingsStore` validates and saves
  it, and `settings:changed` reaches every window. The sender applies its patch
  immediately and batches further ones, so sliders stay smooth.
- **Feeds** (`feed.rs`): values such as running apps, media or downloads. A window
  reads the current value once, then listens. Unchanged values are not sent.
- **Metrics**: sampled only while a window is subscribed.
- **Images**: icons, artwork and the wallpaper are served from
  `http://klanz.localhost` rather than encoded into JSON.

`src/ipc/types.ts` mirrors the Rust types by hand. Change both together.

## Glass

By default glass is plain transparency: a tinted gradient over whatever is behind.

The optional blur is different. A web page cannot blur what is behind its window. The
system effects can, but they fill the whole window rectangle and have no adjustable
strength. Klanz instead renders a small blurred copy of the wallpaper, and every surface shows the part
that lies behind it. It costs nothing per frame and looks the same on Windows 10.

The alignment relies on `background-attachment: fixed`, which stops working inside
transformed or filtered elements. Animate margins or sizes on ancestors of a
`glass` element instead, or use transforms only while the blur is off, as `Panel` does.

## Background work

| Work                                       | Trigger                                                  |
| ------------------------------------------ | -------------------------------------------------------- |
| Running apps                               | Window events, debounced                                 |
| Full screen, wallpaper, volume, resolution | Every 2 s                                                |
| Clipboard                                  | Clipboard change messages, only when history is on       |
| Subscribed calendars                       | On demand, kept for 30 min                               |
| Metrics                                    | Every 2 s, only when shown                               |
| Media                                      | Windows media session events                             |
| Downloads                                  | Folder change events, then every 1 s while one is active |
| Notifications                              | Every 3 s; Windows only pushes them to packaged apps     |
| File index                                 | Opening Spotlight, at most every 2 min                   |

## Adding a widget

1. Add the kind and its default layout in `settings/model.rs`.
2. Add it to `WidgetKind` in `src/ipc/types.ts`.
3. Write the component in `src/modules/widgets/kinds` and list it in `index.ts`.

Settings pick it up from there.
