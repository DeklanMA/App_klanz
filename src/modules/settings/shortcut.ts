const MODIFIERS = [
  ['ctrlKey', 'Ctrl'],
  ['altKey', 'Alt'],
  ['shiftKey', 'Shift'],
  ['metaKey', 'Super'],
] as const;

type KeyPress = Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>;

/**
 * Describes a key press the way the backend's shortcut parser expects, or
 * `null` while it is incomplete. A modifier is required, because a global
 * shortcut on a plain key would swallow it everywhere.
 */
export function shortcutFrom(event: KeyPress): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(event.key)) return null;
  const modifiers = MODIFIERS.filter(([flag]) => event[flag]).map(([, name]) => name);
  const onlyShift = modifiers.length === 1 && modifiers[0] === 'Shift';
  if (modifiers.length === 0 || onlyShift) return null;
  return [...modifiers, event.code.replace(/^(Key|Digit)/, '')].join('+');
}
