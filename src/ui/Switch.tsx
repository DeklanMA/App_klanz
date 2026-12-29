import { cx } from '@/lib/cx';

export interface SwitchProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, checked, disabled, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      className={cx(
        'h-[22px] w-[38px] shrink-0 rounded-full p-0.5 transition-colors duration-200 disabled:opacity-40',
        checked ? 'bg-accent' : 'bg-[#78788080]',
      )}
      onClick={() => onChange(!checked)}
    >
      <span
        className={cx(
          'block size-[18px] rounded-full bg-white shadow transition-transform duration-200',
          checked && 'translate-x-4',
        )}
      />
    </button>
  );
}
