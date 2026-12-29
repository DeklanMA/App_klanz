use windows::Win32::System::Com::{
    CoInitializeEx, CoUninitialize, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE,
};

/// Keeps COM initialised on the current thread for as long as it lives.
/// Shell interfaces expect a single-threaded apartment.
pub struct Apartment {
    owned: bool,
}

impl Apartment {
    pub fn enter() -> Self {
        // SAFETY: balanced by `CoUninitialize` in `drop` when it succeeds.
        let result =
            unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) };
        Self {
            owned: result.is_ok(),
        }
    }
}

impl Drop for Apartment {
    fn drop(&mut self) {
        if self.owned {
            // SAFETY: paired with the successful initialisation in `enter`.
            unsafe { CoUninitialize() };
        }
    }
}
