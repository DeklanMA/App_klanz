import { useEffect, useRef, useState } from 'react';
import { refreshControls, setControl, useControlsStore } from '@/hooks/useControls';
import { commands, run } from '@/ipc/commands';
import { updateSettings, useSettings } from '@/settings/store';
import { importBackup, resetSettings } from '../backup';
import { Button, Group, Row, SegmentedRow, ToggleRow } from '../controls';

export function SystemPage() {
  const launchAtStartup = useSettings((settings) => settings.general.launchAtStartup);
  const clock24h = useSettings((settings) => settings.appearance.clock24h);

  return (
    <>
      <Group title="Essentials & Startup">
        <ToggleRow
          label="Launch on Windows startup"
          hint="Starts Klanz when you sign in to Windows."
          checked={launchAtStartup}
          onChange={(value) => updateSettings({ general: { launchAtStartup: value } })}
        />
        <SegmentedRow
          label="Clock format"
          hint="For the dock, the island and desktop widgets."
          value={clock24h ? '24' : '12'}
          options={{ '24': '24-Hour', '12': '12-Hour' }}
          onChange={(value) => updateSettings({ appearance: { clock24h: value === '24' } })}
        />
      </Group>
      <Notifications />
      <Backup />
    </>
  );
}

function Notifications() {
  const quiet = useControlsStore((state) => state.controls?.doNotDisturb);
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    run(refreshControls());
    run(commands.notificationsAllowed().then(setAllowed));
  }, []);

  return (
    <Group title="Notifications">
      {typeof quiet === 'boolean' && (
        <ToggleRow
          label="Do not disturb"
          hint="The Windows setting: notifications arrive without a banner."
          checked={quiet}
          onChange={(on) => void setControl('doNotDisturb', on)}
        />
      )}
      <Row label="Windows notifications" hint="Used for low battery and shortcut conflicts.">
        <Button onClick={() => run(commands.testNotification())}>Send a test</Button>
      </Row>
      {!allowed && (
        <Row
          label="Klanz cannot read notifications"
          hint="Allow notification access for apps in Windows privacy settings."
        >
          <Button onClick={() => run(commands.runAction('ms-settings:privacy-notifications'))}>
            Open Windows settings
          </Button>
        </Row>
      )}
    </Group>
  );
}

function Backup() {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const report = (action: Promise<unknown>, success: string) =>
    void action.then(
      () => setMessage(success),
      (error: unknown) => setMessage(error instanceof Error ? error.message : String(error)),
    );

  return (
    <Group title="Backup & Reset">
      <Row
        label="Back up and restore settings"
        hint={message ?? 'Saves everything on these pages to a file in your Downloads folder.'}
      >
        <Button onClick={() => report(commands.exportSettings(), 'Saved to Downloads.')}>
          Export Backup
        </Button>
        <Button onClick={() => file.current?.click()}>Import Backup</Button>
        <input
          ref={file}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={(event) => {
            const [chosen] = event.target.files ?? [];
            event.target.value = '';
            if (chosen) report(importBackup(chosen), 'Backup restored.');
          }}
        />
      </Row>
      <Row label="Reset all settings" hint="Pinned apps too. Your calendar events are kept.">
        {confirming ? (
          <>
            <Button onClick={() => setConfirming(false)}>Cancel</Button>
            <Button
              danger
              onClick={() => {
                setConfirming(false);
                report(resetSettings(), 'Settings were reset.');
              }}
            >
              Reset now
            </Button>
          </>
        ) : (
          <Button onClick={() => setConfirming(true)}>Reset…</Button>
        )}
      </Row>
    </Group>
  );
}
