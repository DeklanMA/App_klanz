import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-white/45">
      <Icon className="size-6" />
      {children}
    </div>
  );
}

export function PanelButton(props: {
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={props.disabled}
      className="rounded-full bg-white/12 px-3.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-40"
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}
