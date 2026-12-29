use std::collections::BTreeSet;
use std::sync::{Arc, Condvar, Mutex, PoisonError};
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;

use super::metrics::{Battery, Sampler};

const EVENT: &str = "metrics";
const INTERVAL: Duration = Duration::from_secs(2);
const LOW_BATTERY: u8 = 15;

#[derive(Default)]
struct Shared {
    subscribers: Mutex<BTreeSet<String>>,
    changed: Condvar,
}

/// Samples metrics for subscribed windows and sleeps when there are none.
#[derive(Default)]
pub struct Monitor(Arc<Shared>);

impl Monitor {
    pub fn start(&self, app: AppHandle) {
        let shared = self.0.clone();
        thread::spawn(move || run(&app, &shared));
    }

    pub fn set_subscribed(&self, label: &str, active: bool) {
        let mut subscribers = lock(&self.0.subscribers);
        if active {
            subscribers.insert(label.to_owned());
        } else {
            subscribers.remove(label);
        }
        self.0.changed.notify_all();
    }
}

fn lock<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

fn run(app: &AppHandle, shared: &Shared) {
    let mut sampler = Sampler::new();
    let mut warned = false;
    loop {
        let subscribers = {
            let guard = shared
                .changed
                .wait_while(lock(&shared.subscribers), |labels| labels.is_empty())
                .unwrap_or_else(PoisonError::into_inner);
            guard.clone()
        };
        let metrics = sampler.sample();
        for label in &subscribers {
            // A closed window had no chance to unsubscribe.
            if app.get_webview_window(label).is_none() {
                lock(&shared.subscribers).remove(label);
                continue;
            }
            let _ = app.emit_to(label.as_str(), EVENT, &metrics);
        }
        warned = warn_low_battery(app, metrics.battery, warned);
        thread::sleep(INTERVAL);
    }
}

/// Notifies once per discharge and returns whether the user has been warned.
fn warn_low_battery(app: &AppHandle, battery: Option<Battery>, warned: bool) -> bool {
    let low = battery.is_some_and(|battery| !battery.charging && battery.percent <= LOW_BATTERY);
    if low && !warned {
        let _ = app
            .notification()
            .builder()
            .title("Battery low")
            .body(format!("Less than {LOW_BATTERY}% remaining. Plug in soon."))
            .show();
    }
    low
}
