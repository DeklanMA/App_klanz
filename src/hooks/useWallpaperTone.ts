import { createContext, use, useEffect, useRef, useState } from 'react';
import { useFeed } from '@/hooks/useFeed';
import { assets } from '@/ipc/assets';
import { commands } from '@/ipc/commands';
import { onWallpaper } from '@/theme/wallpaper';

/** Strong enough to even out details that would sway the average. */
const SAMPLE_BLUR = 60;
const CHECK_INTERVAL = 1_000;

type Tone = 'light' | 'dark';

/** Set where a widget is shown somewhere else than on the wallpaper. */
export const FixedTone = createContext<Tone | null>(null);

/** Whether the wallpaper behind an element is light or dark. */
export function useWallpaperTone() {
  const ref = useRef<HTMLDivElement>(null);
  const version = useFeed(commands.getWallpaper, onWallpaper, null);
  const fixed = use(FixedTone);
  const [tone, setTone] = useState<Tone>('dark');

  useEffect(() => {
    if (version === null || fixed) return;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = assets.wallpaper(version, SAMPLE_BLUR, screen.height / screen.width);

    let sampled = '';
    const sample = () => {
      const bounds = ref.current?.getBoundingClientRect();
      if (!bounds || !image.complete || image.naturalWidth === 0) return;
      const place = [bounds.x, bounds.y, bounds.width, bounds.height].join();
      if (place === sampled) return;
      sampled = place;
      setTone(averageLuminance(image, bounds) > 0.5 ? 'light' : 'dark');
    };
    image.onload = sample;
    // Moving a widget raises no event an element could observe.
    const timer = window.setInterval(sample, CHECK_INTERVAL);
    return () => {
      image.onload = null;
      window.clearInterval(timer);
    };
  }, [version, fixed]);

  return [ref, fixed ?? tone] as const;
}

function averageLuminance(image: HTMLImageElement, area: DOMRect): number {
  const canvas = new OffscreenCanvas(1, 1);
  const context = canvas.getContext('2d');
  if (!context) return 0;
  const scale = image.naturalWidth / screen.width;
  context.imageSmoothingQuality = 'high';
  context.drawImage(
    image,
    area.x * scale,
    area.y * scale,
    area.width * scale,
    area.height * scale,
    0,
    0,
    1,
    1,
  );
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
  return (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
}
