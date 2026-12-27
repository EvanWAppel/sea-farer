import { FIELD } from "../content/battle";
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

/** A number of its own for each hex of any map, for looking hexes up quickly. */
export const hexKey = ({ q, r }: Hex): number => q * 1000 + r;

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

/** Where `to` lies as seen from the deck: turned so the bow points east, with `from` in the middle. */
export function fromDeck(from: Hex, facing: Facing, to: Hex): Hex {
  let q = to.q - from.q;
  let r = to.r - from.r;
  for (let i = 0; i < facing; i++) [q, r] = [q + r, -q];
  return { q, r };
}

/** Which way `to` lies from `from`: the facing nearest the straight line between them. */
export function facingTo(from: Hex, to: Hex): Facing {
  // Whole numbers, so a line exactly between two facings goes the same way on every machine.
  const nearest = FACINGS.find((facing) => {
    const { q, r } = fromDeck(from, facing, to);
    const along = 2 * q + r;
    return along > 0 && 3 * r >= -along && 3 * r < along;
  });
  return nearest ?? 0;
}

/** Whether `to` is off to the side, 30° or more from the line of the bow and stern. */
export function isAbeam(from: Hex, facing: Facing, to: Hex): boolean {
  const { q, r } = fromDeck(from, facing, to);
  return 3 * Math.abs(r) >= Math.abs(2 * q + r);
}

/** Whether `to` is in front, less than 30° from the line of the bow. */
export function isAhead(from: Hex, facing: Facing, to: Hex): boolean {
  const { q, r } = fromDeck(from, facing, to);
  return 3 * Math.abs(r) < 2 * q + r;
}

function nearestHex(q: number, r: number): Hex {
  const s = -q - r;
  const [a, b, c] = [Math.round(q), Math.round(r), Math.round(s)];
  const [da, db, dc] = [Math.abs(a - q), Math.abs(b - r), Math.abs(c - s)];
  // `+ 0` turns -0 into 0, which would not survive a save.
  if (da > db && da > dc) return { q: -b - c + 0, r: b + 0 };
  if (db > dc) return { q: a + 0, r: -a - c + 0 };
  return { q: a + 0, r: b + 0 };
}

/**
 * The hexes a straight line crosses, without its ends. A line can run exactly along the edge between
 * two hexes, so there are two answers, leaning a hair to either side. Usually they are the same.
 */
export function linesBetween(a: Hex, b: Hex): [Hex[], Hex[]] {
  const n = hexDistance(a, b);
  const line = (lean: number) =>
    Array.from({ length: Math.max(0, n - 1) }, (_, i) => {
      const t = (i + 1) / n;
      return nearestHex(a.q + (b.q - a.q) * t + lean, a.r + (b.r - a.r) * t + 2 * lean);
    });
  return [line(1e-6), line(-1e-6)];
}

/** How many steps of 60° apart two facings are, from 0 to 3. */
export function between(a: Facing, b: Facing): 0 | 1 | 2 | 3 {
  const d = Math.abs(a - b);
  return Math.min(d, 6 - d) as 0 | 1 | 2 | 3;
}

const MIDDLE: Hex = { q: 0, r: 0 };

/** Whether a hex is on the battle map, and whether it is at its edge. */
export const onMap = (at: Hex): boolean => hexDistance(at, MIDDLE) <= FIELD.radius;
export const atEdge = (at: Hex): boolean => hexDistance(at, MIDDLE) === FIELD.radius;
