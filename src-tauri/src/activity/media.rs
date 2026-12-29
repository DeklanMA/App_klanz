//! Playback state from Windows' own media sessions, so any player works.

use std::sync::mpsc::{channel, Sender};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};
use windows::Foundation::TypedEventHandler;
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Session,
    GlobalSystemMediaTransportControlsSessionManager as SessionManager,
    GlobalSystemMediaTransportControlsSessionMediaProperties as Properties,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus as PlaybackStatus,
};
use windows::Storage::Streams::DataReader;

use crate::error::Result;
use crate::feed::Feed;

/// Players fire several events per track change.
const SETTLE: Duration = Duration::from_millis(80);
/// Offset between the Windows epoch (1601) and the Unix epoch, in 100 ns ticks.
const UNIX_EPOCH_TICKS: i64 = 116_444_736_000_000_000;
const TICKS_PER_MS: i64 = 10_000;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Media {
    /// The player, as an app identifier.
    pub app: String,
    pub title: String,
    pub artist: String,
    pub playing: bool,
    pub position_ms: i64,
    pub duration_ms: i64,
    /// Unix time at which `position_ms` was accurate; the UI extrapolates.
    pub updated_at_ms: i64,
    /// Changes with the artwork; absent when there is none.
    pub artwork: Option<u32>,
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum MediaCommand {
    Toggle,
    Next,
    Previous,
}

pub type MediaFeed = Feed<Option<Media>>;

pub fn feed() -> MediaFeed {
    Feed::new("media:changed", None)
}

/// The artwork of the current track, served through the asset protocol.
#[derive(Default)]
pub struct Artwork(Mutex<Option<Arc<[u8]>>>);

impl Artwork {
    pub fn get(&self) -> Option<Arc<[u8]>> {
        self.0
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    fn set(&self, bytes: Option<Vec<u8>>) {
        *self.0.lock().unwrap_or_else(PoisonError::into_inner) = bytes.map(Into::into);
    }
}

#[tauri::command]
pub fn media_get(feed: State<'_, MediaFeed>) -> Option<Media> {
    feed.current()
}

#[tauri::command(async)]
pub fn media_control(command: MediaCommand) -> Result<()> {
    let session = SessionManager::RequestAsync()?
        .join()?
        .GetCurrentSession()?;
    match command {
        MediaCommand::Toggle => session.TryTogglePlayPauseAsync()?.join()?,
        MediaCommand::Next => session.TrySkipNextAsync()?.join()?,
        MediaCommand::Previous => session.TrySkipPreviousAsync()?.join()?,
    };
    Ok(())
}

pub fn start(app: AppHandle) {
    thread::spawn(move || {
        if let Err(error) = watch(&app) {
            eprintln!("media: not available: {error}");
        }
    });
}

#[derive(PartialEq)]
enum Change {
    Session,
    Playback,
}

fn watch(app: &AppHandle) -> Result<()> {
    let manager = SessionManager::RequestAsync()?.join()?;
    let (sender, changes) = channel();
    let notify = sender.clone();
    manager.CurrentSessionChanged(&TypedEventHandler::new(move |_, _| {
        let _ = notify.send(Change::Session);
        Ok(())
    }))?;

    let feed = app.state::<MediaFeed>();
    let artwork = app.state::<Artwork>();
    let mut subscription = Subscription::current(&manager, &sender);
    let mut track = TrackArtwork::default();
    loop {
        let media = subscription
            .as_ref()
            .and_then(|subscription| read(&subscription.session, &mut track, &artwork).ok());
        feed.publish(app, media);

        let Ok(first) = changes.recv() else {
            return Ok(());
        };
        thread::sleep(SETTLE);
        // Evaluate every queued change: `any` would stop at the first match.
        let session_changed = changes
            .try_iter()
            .fold(first == Change::Session, |seen, change| {
                seen || change == Change::Session
            });
        if session_changed {
            subscription = Subscription::current(&manager, &sender);
        }
    }
}

/// Event registrations on one session, removed when it is replaced.
struct Subscription {
    session: Session,
    properties: i64,
    playback: i64,
    timeline: i64,
}

impl Subscription {
    fn current(manager: &SessionManager, sender: &Sender<Change>) -> Option<Self> {
        // Windows reports "no session" as an error.
        let session = manager.GetCurrentSession().ok()?;
        let notify = || {
            let sender = sender.clone();
            move || {
                let _ = sender.send(Change::Playback);
            }
        };
        let (on_properties, on_playback, on_timeline) = (notify(), notify(), notify());
        let properties = session
            .MediaPropertiesChanged(&TypedEventHandler::new(move |_, _| {
                on_properties();
                Ok(())
            }))
            .ok()?;
        let playback = session
            .PlaybackInfoChanged(&TypedEventHandler::new(move |_, _| {
                on_playback();
                Ok(())
            }))
            .ok()?;
        let timeline = session
            .TimelinePropertiesChanged(&TypedEventHandler::new(move |_, _| {
                on_timeline();
                Ok(())
            }))
            .ok()?;
        Some(Self {
            session,
            properties,
            playback,
            timeline,
        })
    }
}

impl Drop for Subscription {
    fn drop(&mut self) {
        let _ = self.session.RemoveMediaPropertiesChanged(self.properties);
        let _ = self.session.RemovePlaybackInfoChanged(self.playback);
        let _ = self.session.RemoveTimelinePropertiesChanged(self.timeline);
    }
}

/// Avoids decoding the same artwork again on every play or pause.
#[derive(Default)]
struct TrackArtwork {
    track: Option<(String, String)>,
    version: u32,
    present: bool,
}

fn read(session: &Session, cache: &mut TrackArtwork, artwork: &Artwork) -> Result<Media> {
    let properties = session.TryGetMediaPropertiesAsync()?.join()?;
    let title = properties.Title()?.to_string();
    let artist = properties.Artist()?.to_string();

    let track = Some((title.clone(), artist.clone()));
    // Players often publish the title first and the artwork a moment later.
    if cache.track != track || !cache.present {
        let bytes = read_artwork(&properties).ok();
        cache.present = bytes.is_some();
        cache.version += 1;
        cache.track = track;
        artwork.set(bytes);
    }

    let timeline = session.GetTimelineProperties()?;
    let playing = session.GetPlaybackInfo()?.PlaybackStatus()? == PlaybackStatus::Playing;
    let updated = (timeline.LastUpdatedTime()?.UniversalTime - UNIX_EPOCH_TICKS) / TICKS_PER_MS;
    Ok(Media {
        app: session.SourceAppUserModelId()?.to_string(),
        title,
        artist,
        playing,
        position_ms: timeline.Position()?.Duration / TICKS_PER_MS,
        duration_ms: (timeline.EndTime()?.Duration - timeline.StartTime()?.Duration) / TICKS_PER_MS,
        // Players without timeline support leave the timestamp at zero.
        updated_at_ms: if updated > 0 { updated } else { now_ms() },
        artwork: cache.present.then_some(cache.version),
    })
}

fn read_artwork(properties: &Properties) -> Result<Vec<u8>> {
    let stream = properties.Thumbnail()?.OpenReadAsync()?.join()?;
    let size = stream.Size()? as u32;
    let reader = DataReader::CreateDataReader(&stream.GetInputStreamAt(0)?)?;
    reader.LoadAsync(size)?.join()?;
    let mut bytes = vec![0; size as usize];
    reader.ReadBytes(&mut bytes)?;
    Ok(bytes)
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as i64)
}
