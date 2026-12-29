import { Droplets, Eye, PersonStanding } from 'lucide-react';
import { create } from 'zustand';

export const NUDGES = {
  stand: {
    label: 'Stand up',
    icon: PersonStanding,
    body: 'Stretch your legs for a minute or two.',
    choices: [0, 30, 45, 60, 90],
  },
  water: {
    label: 'Drink water',
    icon: Droplets,
    body: 'A glass of water keeps you sharp.',
    choices: [0, 45, 60, 90, 120],
  },
  eyes: {
    label: 'Rest your eyes',
    icon: Eye,
    body: 'Look at something far away for 20 seconds.',
    choices: [0, 20, 30, 45, 60],
  },
} as const;

export type NudgeKind = keyof typeof NUDGES;
export const NUDGE_KINDS = Object.keys(NUDGES) as NudgeKind[];

const start = Date.now();

/** When each reminder last came, or was done ahead of time. */
export const useLastNudge = create<Record<NudgeKind, number>>(() => ({
  stand: start,
  water: start,
  eyes: start,
}));

export const restart = (kind: NudgeKind) => useLastNudge.setState({ [kind]: Date.now() });

export const intervalLabel = (minutes: number) => (minutes === 0 ? 'Off' : `${minutes} min`);
