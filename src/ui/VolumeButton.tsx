import { Volume2, VolumeX } from 'lucide-react';
import { useVolume } from '@/hooks/useVolume';

export function VolumeButton({ className, iconClass }: { className: string; iconClass: string }) {
  const { silent, label, toggle, scroll } = useVolume();
  const Icon = silent ? VolumeX : Volume2;
  return (
    <button
      type="button"
      aria-label={label}
      title={`${label} (scroll to change)`}
      className={className}
      onClick={toggle}
      onWheel={(event) => scroll(event.deltaY)}
    >
      <Icon className={iconClass} />
    </button>
  );
}
