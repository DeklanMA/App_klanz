import { AnimatePresence, motion } from 'framer-motion';
import { BellOff, X } from 'lucide-react';
import { setControl, useControlsStore } from '@/hooks/useControls';
import { useNotifications } from '@/hooks/useNotifications';
import { commands, run } from '@/ipc/commands';
import { formatAgo } from '@/lib/format';
import { Orb, Pill } from './parts';

export function NotificationList({ now }: { now: number }) {
  const items = useNotifications();
  const quiet = useControlsStore((state) => state.controls?.doNotDisturb ?? false);

  return (
    <section className="glass-card flex min-h-0 min-w-0 flex-col p-2.5">
      <header className="mb-2 flex items-center gap-1.5">
        <h3 className="text-xs font-bold">Notifications</h3>
        {items.length > 0 && (
          <span className="grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold">
            {items.length}
          </span>
        )}
        <Orb
          label="Do not disturb"
          on={quiet}
          color="bg-[#ff6961]"
          className="ml-auto size-6!"
          onClick={() => void setControl('doNotDisturb', !quiet)}
        >
          <BellOff className="size-3" />
        </Orb>
        <Pill onClick={() => run(commands.clearNotifications())}>Clear All</Pill>
      </header>
      {quiet && (
        <p className="mb-2 flex items-center gap-2 rounded-lg bg-[#ff6961]/20 px-2.5 py-1.5 text-[11px] font-medium text-[#ffb3ad] ring-1 ring-[#ff6961]/30">
          <BellOff className="size-3 shrink-0" />
          <span className="flex-1">Do not disturb is on</span>
          <button
            type="button"
            className="rounded-full bg-[#ff6961]/30 px-2 py-0.5 text-[10px] font-semibold hover:bg-[#ff6961]/50"
            onClick={() => run(commands.runAction('ms-settings:quiethours'))}
          >
            Auto rules
          </button>
        </p>
      )}
      <ul className="-mr-1 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
        <AnimatePresence initial={false}>
          {items.map(({ id, app, title, body, at }) => (
            <motion.li
              key={id}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18 }}
              className="shrink-0 overflow-hidden rounded-xl bg-white/9 ring-1 ring-white/8 ring-inset"
            >
              <div className="p-2">
                <p className="flex items-center gap-1.5 text-[9px] font-semibold text-white/55">
                  <span className="min-w-0 flex-1 truncate uppercase">{app}</span>
                  {formatAgo(at, now)}
                  <button
                    type="button"
                    aria-label={`Dismiss ${title}`}
                    className="rounded-full bg-white/12 p-0.5 hover:bg-white/30"
                    onClick={() => run(commands.dismissNotification(id))}
                  >
                    <X className="size-2.5" />
                  </button>
                </p>
                <p className="truncate text-xs font-semibold">{title}</p>
                <p className="line-clamp-3 text-[11px] text-white/70">{body}</p>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
        {items.length === 0 && <li className="m-auto text-xs text-white/50">No notifications</li>}
      </ul>
    </section>
  );
}
