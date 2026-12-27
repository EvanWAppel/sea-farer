/** World space: the hub is (0, 0), x runs east, y runs south, angles turn clockwise from east. */
export interface Vec {
  x: number;
  y: number;
}

export const TAU = Math.PI * 2;

export function dist(a: Vec, b: Vec): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

/** The same angle, between -PI and PI. */
export function wrap(angle: number): number {
  if (angle >= -Math.PI && angle < Math.PI) return angle;
  const a = (((angle + Math.PI) % TAU) + TAU) % TAU;
  return a - Math.PI;
}

export function polar(angle: number, r: number): Vec {
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
}
