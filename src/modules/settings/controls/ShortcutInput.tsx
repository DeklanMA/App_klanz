import { useState } from 'react';
import { shortcutFrom } from '../shortcut';
import { inputClass } from '.';

interface Props {
  label: string;
  value: string;
  onChange: (shortcut: string) => void;
}

/** Records the next key combination pressed while focused. */
export function ShortcutInput({ label, value, onChange }: Props) {
  const [recording, setRecording] = useState(false);
  return (
    <input
      readOnly
      aria-label={label}
      className={`${inputClass} w-40 text-center`}
      value={recording ? 'Press keys…' : value.replaceAll('+', ' + ')}
      onFocus={() => setRecording(true)}
      onBlur={() => setRecording(false)}
      onKeyDown={(event) => {
        if (event.key === 'Tab') return;
        event.preventDefault();
        const shortcut = shortcutFrom(event.nativeEvent);
        if (shortcut) onChange(shortcut);
        if (shortcut || event.key === 'Escape') event.currentTarget.blur();
      }}
    />
  );
}
