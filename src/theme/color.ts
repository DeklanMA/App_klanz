/** Black or white, whichever reads better on the given `#rrggbb` colour. */
export function readableOn(color: string): '#000000' | '#ffffff' {
  const channel = (start: number) => {
    const value = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  // Biased towards white, which saturated accents conventionally use.
  return luminance > 0.4 ? '#000000' : '#ffffff';
}
