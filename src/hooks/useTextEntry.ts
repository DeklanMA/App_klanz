import { useEffect, type FocusEvent, type PointerEvent } from 'react';
import { commands, run } from '@/ipc/commands';

/** Puts the cursor in a text field of a window that normally never takes focus. */
export function focusEntry(field: HTMLInputElement): void {
  run(commands.setFocusable(true).then(() => field.focus()));
}

/**
 * Props for a text field in a window that normally never takes focus. The
 * window accepts the keyboard only while the field is in use.
 */
export function useTextEntry() {
  useEffect(() => () => run(commands.setFocusable(false)), []);
  return {
    onPointerDown: ({ currentTarget }: PointerEvent<HTMLInputElement>) => focusEntry(currentTarget),
    onBlur: ({ relatedTarget }: FocusEvent<HTMLInputElement>) => {
      // The next field needs the keyboard just as much.
      if (!(relatedTarget instanceof HTMLInputElement)) run(commands.setFocusable(false));
    },
  };
}
