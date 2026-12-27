import { HULLS, type HullId } from "../content/hulls";
import { type Vec, wrap } from "../sim/geometry";
import type { Sail } from "../sim/sailing";

/** A mast, and how big its sail is next to a skiff's. */
export interface Mast extends Vec {
  sail: number;
}

/** A ship from above, bow to the right. Paths are SVG, in units about a skiff's length of 33. */
export interface HullArt {
  path: string;
  deck: { x: number; y: number; rx: number; ry: number };
  /** Lines on the deck or beyond the hull: a bowsprit, hatches, gun ports, ribs. */
  lines: string;
  masts: readonly Mast[];
}

/**
 * The six hulls. Each is drawn as much bigger than a skiff as it is, so what tells them apart far out
 * is length, masts and beam; close in, whatever is on deck.
 */
export const HULL_ART: Record<HullId, HullArt> = {
  skiff: {
    path: "M19 0Q8 -8.5 -14 -6.5L-14 6.5Q8 8.5 19 0Z",
    deck: { x: -3, y: 0, rx: 8.5, ry: 3.6 },
    lines: "",
    masts: [{ x: 4, y: 0, sail: 1 }],
  },
  // Round at both ends, with a short bowsprit and a cabin.
  cutter: {
    path: "M16 0Q12 -10 -4 -9.5Q-15 -8.5 -16 0Q-15 8.5 -4 9.5Q12 10 16 0Z",
    deck: { x: -1, y: 0, rx: 11, ry: 5.6 },
    lines: "M16 0L23 0M-10 -3.4L-4 -3.4L-4 3.4L-10 3.4Z",
    masts: [{ x: 4, y: 0, sail: 1.05 }],
  },
  // A blade, with a long bowsprit and one tall mast and a small one.
  sloop: {
    path: "M22 0Q8 -5.8 -10 -4.6L-17 -2.6L-17 2.6L-10 4.6Q8 5.8 22 0Z",
    deck: { x: -2, y: 0, rx: 11, ry: 2.4 },
    lines: "M22 0L32 0",
    masts: [
      { x: 6, y: 0, sail: 1.1 },
      { x: -11, y: 0, sail: 0.5 },
    ],
  },
  // A box with a bow on it, and hatches over all that hold.
  brig: {
    path: "M18 0Q17 -9.5 7 -10.5L-14 -10.5L-17 -7.5L-17 7.5L-14 10.5L7 10.5Q17 9.5 18 0Z",
    deck: { x: -1, y: 0, rx: 13.5, ry: 7.4 },
    lines: "M18 0L24 0M-4 -4L3 -4L3 4L-4 4ZM-15 -4L-11 -4L-11 4L-15 4Z",
    masts: [
      { x: 8, y: 0, sail: 0.75 },
      { x: -7, y: 0, sail: 0.75 },
    ],
  },
  // Long and straight, with three masts and guns out along both sides.
  frigate: {
    path: "M22 0Q15 -6.6 6 -6.8L-15 -6.2L-19 -4L-19 4L-15 6.2L6 6.8Q15 6.6 22 0Z",
    deck: { x: -1, y: 0, rx: 15, ry: 3.6 },
    lines:
      "M22 0L29 0M6 -6.8L6 -9.4M0 -6.7L0 -9.3M-6 -6.6L-6 -9.2M-12 -6.4L-12 -9" +
      "M6 6.8L6 9.4M0 6.7L0 9.3M-6 6.6L-6 9.2M-12 6.4L-12 9",
    masts: [
      { x: 11, y: 0, sail: 0.55 },
      { x: 0, y: 0, sail: 0.7 },
      { x: -12, y: 0, sail: 0.55 },
    ],
  },
  // Grown: a head, a waist, ribs, and a tail that nobody asked for.
  leviathan: {
    path:
      "M19 0Q18 -10 7 -10.5Q-3 -10.5 -10 -5L-13 -3.4Q-16 -8 -21 -9.5Q-18 -4 -18 0Q-18 4 -21 9.5" +
      "Q-16 8 -13 3.4L-10 5Q-3 10.5 7 10.5Q18 10 19 0Z",
    deck: { x: 4, y: 0, rx: 11, ry: 6.4 },
    lines:
      "M3 -10.2Q-1 -15 -6 -15.5Q-4 -11.5 -3 -8.8M3 10.2Q-1 15 -6 15.5Q-4 11.5 -3 8.8" +
      "M10 -5Q12 0 10 5M4 -6Q6 0 4 6M-2 -5Q0 0 -2 5",
    masts: [
      { x: 13, y: 0, sail: 0.5 },
      { x: 5, y: 0, sail: 0.65 },
      { x: -4, y: 0, sail: 0.6 },
      { x: -12, y: 0, sail: 0.4 },
    ],
  },
};

const MAST = HULL_ART.skiff.masts[0] as Mast;
/** The hull's length in the units of the path. */
export const HULL_LENGTH = 33;
/** How long a skiff is on the battle map, as a share of its hex. A leviathan fills one. */
const SKIFF = 0.75;

/** What to multiply a hull's path by on the battle map, where bigger ones have only one hex as well. */
export function hexSize(kind: HullId): number {
  const { skiff, leviathan } = HULLS;
  const grown = Math.log(HULLS[kind].radius / skiff.radius);
  const long = SKIFF ** (1 - grown / Math.log(leviathan.radius / skiff.radius));
  const xs = [...HULL_ART[kind].path.matchAll(/(-?[\d.]+) -?[\d.]+/g)].map((m) => Number(m[1]));
  return long / (Math.max(...xs) - Math.min(...xs));
}

/** Where a flag flies from: the stern, clear of the sail. */
export const STAFF: Vec = { x: -13, y: 0 };

const LENGTHS = [9, 15, 22] as const;
/** How badly each strip of a sail holds on, from mast to end: the high ones go first. */
const STRIPS = [0.12, 0.85, 0.3, 1, 0.45, 0.7] as const;
/** A rig in this share of its best or better has a whole sail. */
const WHOLE = 0.75;

export interface Trim {
  /** Where the boom points, seen from the mast with the bow at 0. */
  boom: number;
  /** Where the wind blows, from the same place. */
  toWind: number;
  /** Too close to the wind: the sail streams and flaps. */
  slack: boolean;
}

/** The boom swings away from the wind: nearly fore-and-aft going upwind, square running before it. */
export function trimOf(heading: number, windTo: number, noSail: number, time: number): Trim {
  const toWind = wrap(windTo - heading);
  const off = Math.PI - Math.abs(toWind);
  const slack = (off * 180) / Math.PI <= noSail;
  const boom = slack
    ? toWind + Math.sin(time * 9) * 0.12
    : Math.PI - Math.sign(Math.sin(toWind) || 1) * (0.15 + (off / Math.PI) * 1.25);
  return { boom, toWind, slack };
}

export function boomEnd({ boom }: Trim, sail: Sail, mast: Mast = MAST): Vec {
  const length = LENGTHS[sail] * mast.sail;
  return { x: mast.x + Math.cos(boom) * length, y: mast.y + Math.sin(boom) * length };
}

/** Which strips of the sail are still there, for a rig from 0 to 1. */
export const stripsLeft = (rig: number): boolean[] => STRIPS.map((weak) => rig >= weak * WHOLE);

const point = ({ x, y }: Vec) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** The sail as a path: one curve when it is sound, and whatever is left of it when it isn't. */
export function sailPath(
  trim: Trim,
  sail: Sail,
  rig: number,
  time: number,
  mast: Mast = MAST,
): string {
  if (sail === 0) return "";
  const { boom, toWind, slack } = trim;
  const end = boomEnd(trim, sail, mast);
  const belly = slack ? 0 : (3 + sail * 3) * mast.sail;
  const flap = slack ? Math.sin(time * 13) * 5 : 0;
  const bend: Vec = {
    x: (mast.x + end.x) / 2 + Math.cos(toWind) * belly - Math.sin(boom) * flap,
    y: (mast.y + end.y) / 2 + Math.sin(toWind) * belly + Math.cos(boom) * flap,
  };
  if (rig >= WHOLE) return `M${point(mast)}Q${point(bend)} ${point(end)}Z`;

  const along = (t: number): Vec => ({
    x: mast.x + (end.x - mast.x) * t,
    y: mast.y + (end.y - mast.y) * t,
  });
  const cloth = (t: number): Vec => {
    const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return {
      x: mast.x * a + bend.x * b + end.x * c,
      y: mast.y * a + bend.y * b + end.y * c,
    };
  };
  const n = STRIPS.length;
  return stripsLeft(rig)
    .map((left, i) => {
      if (!left) return "";
      // Torn cloth: each strip ends in a point rather than at the next strip.
      const [from, to] = [i / n, (i + 1) / n];
      const tip = cloth((from + to) / 2);
      return `M${point(along(from))}L${point(cloth(from))}L${point(tip)}L${point(along(to))}Z`;
    })
    .join("");
}
