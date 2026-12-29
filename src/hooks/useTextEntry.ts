import { useEffect, type PointerEvent } from 'react';
import { commands, run } from '@/ipc/commands';

/**
 * Props for a text field in a window that normally never takes focus. The
 * window accepts the keyboard only while the field is in use.
 */
export function useTextEntry() {
  useEffect(() => () => run(commands.setFocusable(false)), []);
  return {
    onPointerDown: ({ currentTarget }: PointerEvent<HTMLInputElement>) =>
      run(commands.setFocusable(true).then(() => currentTarget.focus())),
    onBlur: () => run(commands.setFocusable(false)),
  };
}
