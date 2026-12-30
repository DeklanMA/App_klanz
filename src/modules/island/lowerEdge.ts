export interface Shape {
  width: number;
  height: number;
  /** Radius of the lower corners. */
  corner: number;
}

/** From the outline to the middle of the line. */
const INSET = 3;
/** How far it goes round the corners. */
const ANGLE = (55 * Math.PI) / 180;

/** An SVG path along the lower edge, from left to right. */
export function lowerEdge({ width, height, corner }: Shape): string {
  const radius = corner - INSET;
  const x = corner - radius * Math.sin(ANGLE);
  const y = height - corner + radius * Math.cos(ANGLE);
  const bottom = height - INSET;
  const arc = `A${radius} ${radius} 0 0 0`;
  const at = (...values: number[]) => values.map((value) => Number(value.toFixed(2))).join(' ');
  return [
    `M${at(x, y)}`,
    `${arc} ${at(corner, bottom)}`,
    `L${at(width - corner, bottom)}`,
    `${arc} ${at(width - x, y)}`,
  ].join('');
}
