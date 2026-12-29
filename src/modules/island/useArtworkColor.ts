import { useEffect, useState } from 'react';
import { assets } from '@/ipc/assets';
import { vividColor } from './vividColor';

const SAMPLE_SIZE = 24;

/** The cover's most characteristic colour, or `null` if it has none. */
export function useArtworkColor(version: number | null): string | null {
  const [result, setResult] = useState<{ version: number; color: string | null } | null>(null);

  useEffect(() => {
    if (version === null) return;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      const context = new OffscreenCanvas(SAMPLE_SIZE, SAMPLE_SIZE).getContext('2d');
      if (!context) return;
      context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
      const { data } = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
      setResult({ version, color: vividColor(data) });
    };
    image.src = assets.artwork(version);
    return () => {
      image.onload = null;
    };
  }, [version]);

  return result && result.version === version ? result.color : null;
}
