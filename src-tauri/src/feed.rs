//! A value the backend owns and windows observe: late joiners read `current`,
//! everyone else reacts to the event, which fires only on real changes.

use std::sync::{Mutex, PoisonError};

use serde::Serialize;
use tauri::{AppHandle, Emitter};

pub struct Feed<T> {
    event: &'static str,
    value: Mutex<T>,
}

impl<T: Clone + PartialEq + Serialize> Feed<T> {
    pub fn new(event: &'static str, initial: T) -> Self {
        Self {
            event,
            value: Mutex::new(initial),
        }
    }

    pub fn current(&self) -> T {
        self.value
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    pub fn publish(&self, app: &AppHandle, next: T) {
        {
            let mut value = self.value.lock().unwrap_or_else(PoisonError::into_inner);
            if *value == next {
                return;
            }
            *value = next.clone();
        }
        // Emitting only fails while the app is shutting down.
        let _ = app.emit(self.event, next);
    }
}
