const HUE_BUCKETS = 12;
/** Below this, a picture counts as black and white. */
const MIN_SATURATION = 0.18;

/**
 * Finds the dominant hue of RGBA pixels, weighted by how colourful they are,
 * and returns it bright enough to stand out on black.
 */
export function vividColor(pixels: ArrayLike<number>): string | null {
  const buckets = Array.from({ length: HUE_BUCKETS }, () => ({ weight: 0, hue: 0, saturation: 0 }));
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const { hue, saturation, value } = toHsv(
      pixels[index] ?? 0,
      pixels[index + 1] ?? 0,
      pixels[index + 2] ?? 0,
    );
    if (saturation < MIN_SATURATION || value < 0.15) continue;
    const bucket = buckets[Math.floor(hue / (360 / HUE_BUCKETS)) % HUE_BUCKETS];
    if (!bucket) continue;
    const weight = saturation * value;
    bucket.weight += weight;
    bucket.hue += hue * weight;
    bucket.saturation += saturation * weight;
  }
  const best = buckets.reduce((first, second) => (second.weight > first.weight ? second : first));
  if (best.weight === 0) return null;
  const hue = Math.round(best.hue / best.weight);
  const saturation = Math.round(Math.min(0.75, best.saturation / best.weight) * 100);
  return `hsl(${hue} ${saturation}% 62%)`;
}

function toHsv(red: number, green: number, blue: number) {
  const max = Math.max(red, green, blue);
  const range = max - Math.min(red, green, blue);
  let hue = 0;
  if (range > 0) {
    if (max === red) hue = ((green - blue) / range + 6) % 6;
    else if (max === green) hue = (blue - red) / range + 2;
    else hue = (red - green) / range + 4;
  }
  return { hue: hue * 60, saturation: max === 0 ? 0 : range / max, value: max / 255 };
}
