import type { Vec } from "./geometry";

/** A hex on a battle map, in axial coordinates. (0, 0) is the middle; rows run east to west. */
export interface Hex {
  q: number;
  r: number;
}

/** One of six directions, clockwise from east in steps of 60°, matching headings at sea. */
export type Facing = 0 | 1 | 2 | 3 | 4 | 5;

const STEPS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
];

export const FACINGS: readonly Facing[] = [0, 1, 2, 3, 4, 5];

export const turned = (facing: Facing, by: number): Facing =>
  ((((facing + by) % 6) + 6) % 6) as Facing;

export function ahead(at: Hex, facing: Facing): Hex {
  const step = STEPS[facing] as Hex;
  return { q: at.q + step.q, r: at.r + step.r };
}

export const sameHex = (a: Hex, b: Hex): boolean => a.q === b.q && a.r === b.r;

export function hexDistance(a: Hex, b: Hex): number {
  const q = a.q - b.q;
  const r = a.r - b.r;
  return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
}

/** Every hex within `radius` of the middle. */
export function hexesWithin(radius: number): Hex[] {
  const out: Hex[] = [];
  for (let r = -radius; r <= radius; r++)
    for (let q = Math.max(-radius, -r - radius); q <= Math.min(radius, -r + radius); q++)
      out.push({ q, r });
  return out;
}

/** The middle of a hex, with neighbouring middles `size` apart. */
export function hexPoint({ q, r }: Hex, size = 1): Vec {
  return { x: size * (q + r / 2), y: size * r * (Math.sqrt(3) / 2) };
}

/** The facing nearest to an angle. */
export function facingOf(angle: number): Facing {
  return turned(0, Math.round(angle / (Math.PI / 3)));
}

/** Which way `to` lies from `from`: the facing nearest the straight line between them. */
export function facingTo(from: Hex, to: Hex): Facing {
  const a = hexPoint(from);
  const b = hexPoint(to);
  return facingOf(Math.atan2(b.y - a.y, b.x - a.x));
}

/** How many steps of 60° apart two facings are, from 0 to 3. */
export function between(a: Facing, b: Facing): 0 | 1 | 2 | 3 {
  const d = Math.abs(a - b);
  return Math.min(d, 6 - d) as 0 | 1 | 2 | 3;
}
