use windows::Win32::UI::Input::KeyboardAndMouse::{
    MapVirtualKeyW, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE, KEYBDINPUT,
    KEYBD_EVENT_FLAGS, KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, MAPVK_VK_TO_VSC, VIRTUAL_KEY,
    VK_DELETE, VK_DOWN, VK_END, VK_HOME, VK_INSERT, VK_LEFT, VK_LWIN, VK_NEXT, VK_PRIOR, VK_RIGHT,
    VK_RWIN, VK_SNAPSHOT, VK_UP,
};

/// Marks our own key events, which the Windows-key hook lets through.
pub const SIGNATURE: usize = 0x4B4C_414E;

/// Windows only lets the process that received the last input change the
/// foreground window. An empty mouse event satisfies that rule harmlessly.
pub fn claim_foreground_rights() {
    let input = INPUT {
        r#type: INPUT_MOUSE,
        ..Default::default()
    };
    // SAFETY: `input` is a fully initialised, zero-movement mouse event.
    unsafe { SendInput(&[input], size_of::<INPUT>() as i32) };
}

/// Presses the keys in order and releases them in reverse.
pub fn press(keys: &[VIRTUAL_KEY]) {
    let down = keys.iter().map(|&key| event(key, KEYBD_EVENT_FLAGS(0)));
    let up = keys.iter().rev().map(|&key| event(key, KEYEVENTF_KEYUP));
    send(&down.chain(up).collect::<Vec<_>>());
}

/// Presses the keys and leaves the release to the user.
pub fn hold(keys: &[VIRTUAL_KEY]) {
    let down = keys.iter().map(|&key| event(key, KEYBD_EVENT_FLAGS(0)));
    send(&down.collect::<Vec<_>>());
}

fn send(events: &[INPUT]) {
    // SAFETY: all events are fully initialised keyboard inputs.
    unsafe { SendInput(events, size_of::<INPUT>() as i32) };
}

/// Keys that share their scan code with the numeric keypad.
const EXTENDED: [VIRTUAL_KEY; 13] = [
    VK_LWIN,
    VK_RWIN,
    VK_LEFT,
    VK_RIGHT,
    VK_UP,
    VK_DOWN,
    VK_HOME,
    VK_END,
    VK_PRIOR,
    VK_NEXT,
    VK_INSERT,
    VK_DELETE,
    VK_SNAPSHOT,
];

fn event(key: VIRTUAL_KEY, flags: KEYBD_EVENT_FLAGS) -> INPUT {
    let extended = EXTENDED.contains(&key);
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: key,
                // SAFETY: translates a number, without preconditions.
                wScan: unsafe { MapVirtualKeyW(key.0.into(), MAPVK_VK_TO_VSC) } as u16,
                dwExtraInfo: SIGNATURE,
                dwFlags: if extended {
                    flags | KEYEVENTF_EXTENDEDKEY
                } else {
                    flags
                },
                ..Default::default()
            },
        },
    }
}
