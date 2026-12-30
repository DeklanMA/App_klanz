import { useState } from 'react';
import { useClipboard } from '@/hooks/useClipboard';
import { commands, run } from '@/ipc/commands';
import { cx } from '@/lib/cx';
import { IdleView, idleWidth } from '@/modules/island/IdleView';
import { updateSettings, useSettings } from '@/settings/store';
import { Button, Group, LinkRow, Row, SegmentedRow, SliderRow, ToggleRow } from '../controls';
import { WallpaperStage } from '../controls/WallpaperStage';
import { IdleEditor } from './island/IdleEditor';
import { QuickActions } from './island/QuickActions';
import { TabOrder } from './island/TabOrder';

const STYLE_HINTS = {
  notch: 'Notch: grows out of the top edge of the screen',
  island: 'Dynamic Island: a floating pill just below the top edge',
};
const DESIGN_HINTS = {
  classic: 'Classic: plain black, coloured by the album cover',
  horizon: 'Horizon: a gradient in your accent colour, borderless, with two-finger swipes',
};
const HIDING_HINTS = {
  smart:
    'Smart: stays on the desktop and hides when a window covers its place, except while lyrics play',
  always: 'Always: comes when the pointer reaches the top edge',
  never: 'Never: stays above every window',
};

const milliseconds = (value: number) => `${value} ms`;

export function IslandPage() {
  const island = useSettings((settings) => settings.island);
  const set = (patch: Partial<typeof island>) => updateSettings({ island: patch });

  return (
    <>
      <IslandPicture />
      <Group title="Dynamic Island">
        <ToggleRow
          label="Enable the island at the top of the screen"
          hint="Turn it off anytime to free the memory of its window"
          checked={island.enabled}
          onChange={(enabled) => set({ enabled })}
        />
        <SegmentedRow
          label="Position style"
          hint={STYLE_HINTS[island.style]}
          value={island.style}
          options={{ notch: 'Notch', island: 'Island' }}
          onChange={(style) => set({ style })}
        />
        <SegmentedRow
          label="Design theme"
          hint={DESIGN_HINTS[island.design]}
          value={island.design}
          options={{ classic: 'Classic', horizon: 'Horizon' }}
          onChange={(design) => set({ design })}
        />
        <SliderRow
          label="Island scale"
          hint="Resizes everything in proportion; 115%–130% suits 2K and 4K displays"
          min={80}
          max={150}
          step={5}
          format={(value) => `${value}%`}
          value={island.scale}
          onChange={(scale) => set({ scale })}
        />
      </Group>
      <Group title="Behaviour & visibility">
        <SegmentedRow
          label="Auto-hide island"
          hint={HIDING_HINTS[island.hiding]}
          value={island.hiding}
          options={{ smart: 'Smart', always: 'Always', never: 'Never' }}
          onChange={(hiding) => set({ hiding })}
        />
        <ToggleRow
          label="Smart browser tab detection"
          hint="With Smart: stays over a browser until its tabs or the new tab button reach the island"
          checked={island.browserTabs}
          disabled={island.hiding !== 'smart'}
          onChange={(browserTabs) => set({ browserTabs })}
        />
        <ToggleRow
          label="Reserve screen space for the island"
          hint="Maximised and snapped windows stay right below it; the dock has the same setting"
          checked={island.reserveSpace}
          onChange={(reserveSpace) => set({ reserveSpace })}
        />
        <ToggleRow
          label="Hide in full screen (video and games)"
          hint="Disappears while something covers the whole screen"
          checked={island.hideInFullscreen}
          onChange={(hideInFullscreen) => set({ hideInFullscreen })}
        />
        <SliderRow
          label="Hide & reveal speed"
          hint="Lower is snappier (default 380 ms)"
          min={100}
          max={800}
          step={20}
          format={milliseconds}
          value={island.hideDuration}
          onChange={(hideDuration) => set({ hideDuration })}
        />
        <SliderRow
          label="Expand speed"
          hint="Lower opens and closes faster (default 400 ms)"
          min={100}
          max={800}
          step={20}
          format={milliseconds}
          value={island.expandDuration}
          onChange={(expandDuration) => set({ expandDuration })}
        />
        <LinkRow
          label="Displays"
          hint="Choose the display, show the island on all, and auto-hide per display"
          page="displays"
        />
        <LinkRow
          label="Quiet mode (per app)"
          hint="Hide the dock or island for editors, timelines or games"
          page="quiet"
        />
      </Group>
      <Group title="Live content">
        <ToggleRow
          label="Media player"
          hint="The media tab, album cover and equalizer"
          checked={island.showMedia}
          onChange={(showMedia) => set({ showMedia })}
        />
        <ToggleRow
          label="Lyrics"
          hint="Sends the track's title and artist to lrclib.net to find them"
          checked={island.showLyrics}
          onChange={(showLyrics) => set({ showLyrics })}
        />
        <ToggleRow
          label="Clock"
          hint="In the corner of the expanded island"
          checked={island.showClock}
          onChange={(showClock) => set({ showClock })}
        />
        <ToggleRow
          label="Volume keys"
          hint="Shows the volume and mute here instead of the panel of Windows"
          checked={island.volumeKeys}
          onChange={(volumeKeys) => set({ volumeKeys })}
        />
        <ToggleRow
          label="Notifications"
          checked={island.showNotifications}
          onChange={(showNotifications) => set({ showNotifications })}
        />
        <ToggleRow
          label="Downloads"
          hint="Browser downloads into your Downloads folder"
          checked={island.showDownloads}
          onChange={(showDownloads) => set({ showDownloads })}
        />
        <ToggleRow
          label="CPU and RAM"
          hint="Below the days of the week"
          checked={island.showStats}
          onChange={(showStats) => set({ showStats })}
        />
      </Group>
      <IdleEditor />
      <TabOrder />
      <ClipboardHistory />
      <Group title="Calendar and reminders">
        <LinkRow
          label="Calendar & prayer"
          hint="Subscribed calendars, national holidays, Hijri date and prayer times"
          page="calendar"
        />
        <LinkRow
          label="Wellness"
          hint="Reminders to stand, drink water and rest your eyes"
          page="wellness"
        />
      </Group>
      <QuickActions />
    </>
  );
}

/** The closed island as it would look at the top of the screen. */
function IslandPicture() {
  const { style, design, scale, idle } = useSettings((settings) => settings.island);
  const floating = style === 'island';
  return (
    <WallpaperStage align="start">
      <div
        className={cx(
          'h-9 overflow-hidden text-white',
          design === 'horizon' ? 'island-horizon' : 'bg-black',
        )}
        style={{
          zoom: scale / 100,
          width: idleWidth(idle),
          marginTop: floating ? 8 : 0,
          borderRadius: floating ? 18 : '0 0 16px 16px',
        }}
      >
        <IdleView layout={idle} />
      </div>
    </WallpaperStage>
  );
}

function ClipboardHistory() {
  const { enabled, save } = useSettings((settings) => settings.clipboard);
  const count = useClipboard().length;
  const [confirming, setConfirming] = useState(false);
  return (
    <Group title="Clipboard history">
      <ToggleRow
        label="Enable clipboard history"
        hint="Keeps copied text, links and pictures; what password managers protect is skipped"
        checked={enabled}
        onChange={(on) => updateSettings({ clipboard: { enabled: on } })}
      />
      <ToggleRow
        label="Save it to disk"
        hint="Encrypted for your Windows account. Otherwise it is gone when Klanz closes"
        checked={save}
        disabled={!enabled}
        onChange={(on) => updateSettings({ clipboard: { save: on } })}
      />
      <Row
        label="Clear clipboard history"
        value={count > 0 ? String(count) : undefined}
        hint="Removes everything, pinned items too, from memory and disk"
      >
        {confirming && <Button onClick={() => setConfirming(false)}>Cancel</Button>}
        <Button
          danger
          disabled={count === 0}
          onClick={() => {
            if (confirming) run(commands.clearClipboard());
            setConfirming(!confirming);
          }}
        >
          {confirming ? 'Clear now' : 'Clear'}
        </Button>
      </Row>
    </Group>
  );
}
