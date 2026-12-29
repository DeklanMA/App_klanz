import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Shown by widgets that have nothing to display. */
export function WidgetMessage({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-3 text-center text-xs text-muted">
      <Icon className="size-6" />
      {children}
    </div>
  );
}
