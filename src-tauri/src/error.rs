use serde::{Serialize, Serializer};

pub type Result<T> = std::result::Result<T, Error>;

/// Every failure that can cross the IPC boundary. Serialised as its message.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    #[error(transparent)]
    Image(#[from] image::ImageError),
    #[error(transparent)]
    Tauri(#[from] tauri::Error),
    #[error(transparent)]
    Windows(#[from] windows::core::Error),
    #[error("{0}")]
    Message(String),
}

impl Error {
    pub fn message(text: impl std::fmt::Display) -> Self {
        Self::Message(text.to_string())
    }
}

impl Serialize for Error {
    fn serialize<S: Serializer>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error> {
        serializer.collect_str(self)
    }
}
