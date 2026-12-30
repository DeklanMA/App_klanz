# Klanz

A modern desktop layer for Windows 10 and 11: a magnifying dock, a dynamic
island, a Spotlight-style launcher and desktop widgets. Built with Tauri 2, Rust
and React.

## Features

| Module             | What it does                                                                                                                                                                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dock**           | Pinned and running apps on tiles, live window previews on hover, magnification, drag to reorder, drop files to pin, auto-hide, adjustable spacing, its own transparency, volume, clock, network speed and a calendar with repeating events                                               |
| **Dynamic Island** | Notch or floating pill, two designs, adjustable size and speed; now playing with synced lyrics, volume keys, notifications, downloads, week calendar, file shelf, clipboard history, image converter, focus timer, prayer times, wellness reminders, quick actions                       |
| **Spotlight**      | Finds apps, files and folders; calculates, converts units and money, adds events (`meeting tomorrow at 9`), runs commands, finds copied and saved texts, in English or Indonesian; <kbd>Alt</kbd>+<kbd>Space</kbd> by default; fully keyboard driven; lock, sleep, restart and shut down |
| **Widgets**        | Clock, calendar, weather, CPU, RAM, network, battery, system; each in several designs; drag to move, pull the corner to resize                                                                                                                                                           |
| **Settings**       | Theme, accent colour, icon and folder styles, transparency, blur, animations, displays, quiet mode per app, startup and everything above; open it from the tray icon or the dock's menu                                                                                                  |

## Development

Requires Node.js 22.12+, [Rust](https://rustup.rs) and the Visual Studio C++
build tools with a Windows SDK.

```sh
npm install
npm run app          # run with hot reload
npm run app:build    # build the installer
```

The installer is written to `src-tauri/target/release/bundle/nsis`.

| Check      | Command                                                     |
| ---------- | ----------------------------------------------------------- |
| Types      | `npm run typecheck`                                         |
| Lint       | `npm run lint`, `cargo clippy --all-targets` in `src-tauri` |
| Formatting | `npm run format:check`, `cargo fmt --check` in `src-tauri`  |
| Tests      | `npm test`, `cargo test` in `src-tauri`                     |

Set `KLANZ_CONFIG_DIR` to keep a development instance away from your real
settings, which live in `%APPDATA%\com.klanz.desktop\settings.json`.

## Known limits

- **Blur shows the wallpaper**, not windows behind a surface. See
  [Glass](docs/ARCHITECTURE.md#glass) for why.
- **Downloads show size and speed, not a percentage**: browsers do not publish the
  total. Only downloads into the Downloads folder are noticed.
- **Lyrics fill evenly within a line**, as the source only times whole lines.
- **Tray icons**: a few programs, such as Spotify, never tell a new taskbar about their
  icon. Clicking those shows the program's window instead of its menu.
- **Private Windows interfaces**: do not disturb, night light and the default sound
  output have no public API, so a Windows update may break these switches.
- **Smart hiding by browser tabs** reads the tab strip of known browsers only. In any
  other browser the island simply hides while it is in front.
- **Public holidays** come from Google and are only as exact as its calendar.
- **Icon and folder styles** apply inside Klanz, not to Explorer or the desktop.
- **Ctrl+Esc still opens the Windows Start menu**; only the Windows key is redirected.

## Privacy

Everything stays on the computer, with these exceptions you turn on yourself:

- **Weather** sends the coordinates of the city you chose to [Open-Meteo](https://open-meteo.com).
- **Lyrics** send the title and artist of what is playing, videos in a browser included, to [LRCLIB](https://lrclib.net).
- **Converting money** in Spotlight downloads the daily list of rates from
  [ExchangeRate-API](https://www.exchangerate-api.com), without saying what is converted.
- **Calendars** are downloaded from the addresses you add; public holidays come from
  Google's public holiday calendars.

Clipboard history is off by default and skips what password managers mark as private.
If you also save it to disk, it is encrypted for your Windows account.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
