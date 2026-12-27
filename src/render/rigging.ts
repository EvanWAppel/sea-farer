import { type Vec, wrap } from "../sim/geometry";
import type { Sail } from "../sim/sailing";

/**
 * The shape of a boat from above, bow to the right, as SVG paths. The chart and the battle map both
 * draw from these, so a ship looks the same in a fight as it did a moment before.
 */
export const HULL_PATH = "M19 0Q8 -8.5 -14 -6.5L-14 6.5Q8 8.5 19 0Z";
/** The hull's length in the units of the path. */
export const HULL_LENGTH = 33;
export const DECK_OVAL = { x: -3, y: 0, rx: 8.5, ry: 3.6 };
export const MAST: Vec = { x: 4, y: 0 };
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

export function boomEnd({ boom }: Trim, sail: Sail): Vec {
  const length = LENGTHS[sail];
  return { x: MAST.x + Math.cos(boom) * length, y: MAST.y + Math.sin(boom) * length };
}

/** Which strips of the sail are still there, for a rig from 0 to 1. */
export const stripsLeft = (rig: number): boolean[] => STRIPS.map((weak) => rig >= weak * WHOLE);

const point = ({ x, y }: Vec) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** The sail as a path: one curve when it is sound, and whatever is left of it when it isn't. */
export function sailPath(trim: Trim, sail: Sail, rig: number, time: number): string {
  if (sail === 0) return "";
  const { boom, toWind, slack } = trim;
  const end = boomEnd(trim, sail);
  const belly = slack ? 0 : 3 + sail * 3;
  const flap = slack ? Math.sin(time * 13) * 5 : 0;
  const bend: Vec = {
    x: (MAST.x + end.x) / 2 + Math.cos(toWind) * belly - Math.sin(boom) * flap,
    y: (MAST.y + end.y) / 2 + Math.sin(toWind) * belly + Math.cos(boom) * flap,
  };
  if (rig >= WHOLE) return `M${point(MAST)}Q${point(bend)} ${point(end)}Z`;

  const along = (t: number): Vec => ({
    x: MAST.x + (end.x - MAST.x) * t,
    y: MAST.y + (end.y - MAST.y) * t,
  });
  const cloth = (t: number): Vec => {
    const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return {
      x: MAST.x * a + bend.x * b + end.x * c,
      y: MAST.y * a + bend.y * b + end.y * c,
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
