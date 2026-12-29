import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { useEffect, useRef } from 'react';

export const fileName = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;

const PICTURES = /\.(png|jpe?g|webp|bmp)$/i;
export const isPicture = (path: string) => PICTURES.test(path);

/** Adds paths that are not there yet; Windows ignores their case. */
export function addPaths(known: string[], added: string[]): string[] {
  const seen = new Set(known.map((path) => path.toLowerCase()));
  return [...known, ...added.filter((path) => !seen.has(path.toLowerCase()))];
}

interface Handlers {
  onEnter: () => void;
  onLeave: () => void;
  onDrop: (paths: string[]) => void;
}

/** Follows files that are dragged over this window. */
export function useFileDrop(handlers: Handlers): void {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    const stop = getCurrentWebviewWindow().onDragDropEvent(({ payload }) => {
      if (payload.type === 'enter' && payload.paths.length > 0) latest.current.onEnter();
      if (payload.type === 'leave') latest.current.onLeave();
      if (payload.type === 'drop' && payload.paths.length > 0) latest.current.onDrop(payload.paths);
    });
    return () => void stop.then((unlisten) => unlisten());
  }, []);
}
