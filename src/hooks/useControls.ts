import { create } from 'zustand';
import { commands } from '@/ipc/commands';
import type { Controls, ControlSwitch } from '@/ipc/types';

interface ControlsState {
  controls: Controls | null;
}

/** Shared, so the clock's bell and every panel agree. */
export const useControlsStore = create<ControlsState>(() => ({ controls: null }));

export async function refreshControls(): Promise<void> {
  try {
    useControlsStore.setState({ controls: await commands.getControls() });
  } catch (error) {
    console.error(error);
  }
}

/** Switches right away and corrects itself if Windows disagrees. */
export async function setControl(name: ControlSwitch, on: boolean): Promise<void> {
  const { controls } = useControlsStore.getState();
  if (controls) useControlsStore.setState({ controls: { ...controls, [name]: on } });
  try {
    useControlsStore.setState({ controls: await commands.setControl(name, on) });
  } catch (error) {
    console.error(error);
    await refreshControls();
  }
}
