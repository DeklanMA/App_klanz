import { Check, HeartPulse } from 'lucide-react';
import { useNow } from '@/hooks/useNow';
import { updateSettings, useSettings } from '@/settings/store';
import { EmptyState, PanelButton } from './EmptyState';
import { NUDGES, NUDGE_KINDS, restart, useLastNudge } from './wellness';

export function WellnessPanel() {
  const wellness = useSettings((settings) => settings.wellness);
  const last = useLastNudge();
  const now = useNow('minute').getTime();

  if (!wellness.enabled) {
    return (
      <EmptyState icon={HeartPulse}>
        Reminds you to stand, drink and rest your eyes
        <PanelButton onClick={() => updateSettings({ wellness: { enabled: true } })}>
          Turn on
        </PanelButton>
      </EmptyState>
    );
  }
  return (
    <ul className="grid h-full grid-cols-3 gap-2">
      {NUDGE_KINDS.map((kind) => {
        const { label, icon: Icon } = NUDGES[kind];
        const minutes = wellness[kind];
        const left = Math.max(0, Math.ceil((last[kind] + minutes * 60_000 - now) / 60_000));
        return (
          <li
            key={kind}
            className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/6 text-center"
          >
            <Icon className="size-6 text-accent" />
            <span className="text-xs font-semibold">{label}</span>
            <span className="text-[11px] text-white/55">
              {minutes === 0 ? 'Off' : `in ${left} min`}
            </span>
            {minutes > 0 && (
              <PanelButton onClick={() => restart(kind)}>
                <Check className="inline size-3.5" /> Done
              </PanelButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}
