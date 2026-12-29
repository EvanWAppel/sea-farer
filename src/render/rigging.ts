import { HULLS, type HullId } from "../content/hulls";
import { type Vec, wrap } from "../sim/geometry";
import type { Sail } from "../sim/sailing";
import { HULL_ART, type Mast } from "./hulls";
import { line, type Mark, spot, vec } from "./strokes";

/** A skiff's. */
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

/** How long a skiff's spar is, furled, shortened and full. */
const LENGTHS = [13, 15, 22] as const;
/** How badly each strip of a sail holds on, from mast to end: the high ones go first. */
const STRIPS = [0.12, 0.85, 0.3, 1, 0.45, 0.7] as const;
/** A rig in this share of its best or better has a whole sail. */
const WHOLE = 0.75;
/** The farthest a yard can be turned from square across the ship. */
const BRACED = 0.95;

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

interface Spar {
  from: Vec;
  to: Vec;
  /** Which way the cloth fills from it. */
  fills: number;
}

/** What a sail hangs from: a boom from the mast, a yard across it, or a line from the bowsprit. */
function sparOf({ boom, toWind, slack }: Trim, long: number, { x, y, cut }: Mast): Spar {
  if (cut === "yard") {
    const fills = slack ? 0 : Math.max(-BRACED, Math.min(BRACED, toWind * 0.5));
    const [dx, dy] = [(-Math.sin(fills) * long) / 2, (Math.cos(fills) * long) / 2];
    return { from: { x: x - dx, y: y - dy }, to: { x: x + dx, y: y + dy }, fills };
  }
  // A jib is sheeted closer than what is behind it, and has nowhere to stream but aft.
  const angle = cut === "jib" ? Math.PI + wrap(boom - Math.PI) * (slack ? 0.2 : 0.55) : boom;
  const to = { x: x + Math.cos(angle) * long, y: y + Math.sin(angle) * long };
  return { from: { x, y }, to, fills: toWind };
}

/** Which strips of the sail are still there, for a rig from 0 to 1. */
export const stripsLeft = (rig: number): boolean[] => STRIPS.map((weak) => rig >= weak * WHOLE);

const point = (at: Vec) => spot(vec(at));

/** The cloth between the ends of a spar, as places along both of its edges. */
function clothOf(trim: Trim, spar: Spar, deep: number, time: number) {
  const { from, to, fills } = spar;
  const belly = trim.slack ? 0 : deep;
  const flap = trim.slack ? Math.sin(time * 13) * 5 : 0;
  const long = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const bend: Vec = {
    x: (from.x + to.x) / 2 + Math.cos(fills) * belly - ((to.y - from.y) / long) * flap,
    y: (from.y + to.y) / 2 + Math.sin(fills) * belly + ((to.x - from.x) / long) * flap,
  };
  const along = (t: number): Vec => ({
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
  });
  const cloth = (t: number): Vec => {
    const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return {
      x: from.x * a + bend.x * b + to.x * c,
      y: from.y * a + bend.y * b + to.y * c,
    };
  };
  return { bend, along, cloth };
}

/** The sail as a path: one curve when it is sound, and whatever is left of it when it isn't. */
export function sailPath(
  trim: Trim,
  sail: Sail,
  rig: number,
  time: number,
  mast: Mast = MAST,
  share = 1,
): string {
  if (sail === 0) return "";
  const spar = sparOf(trim, LENGTHS[sail] * mast.sail * share, mast);
  // Cloth on a yard is as wide at the foot as at the head, so it fills deeper.
  const deep = (3 + sail * 3) * mast.sail * share * (mast.cut === "yard" ? 1.25 : 1);
  const { bend, along, cloth } = clothOf(trim, spar, deep, time);
  if (rig >= WHOLE) return `M${point(spar.from)}Q${point(bend)} ${point(spar.to)}Z`;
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

/** The seams of a whole sail, or the bones of one that grew. */
function seams(trim: Trim, sail: Sail, time: number, mast: Mast): string {
  const spar = sparOf(trim, LENGTHS[sail] * mast.sail, mast);
  const deep = (3 + sail * 3) * mast.sail * (mast.cut === "yard" ? 1.25 : 1);
  const { along, cloth } = clothOf(trim, spar, deep, time);
  return [0.2, 0.4, 0.6, 0.8]
    .map((t) => {
      const root = mast.cut === "fin" ? spar.from : along(t);
      return line(vec(root), vec(cloth(t)));
    })
    .join("");
}

/** What keeps a sail rolled up. */
function ties({ from, to }: Spar, half: number): string {
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  const [ux, uy] = [(to.x - from.x) / long, (to.y - from.y) / long];
  return [0.25, 0.5, 0.75]
    .map((t) => {
      const [x, y] = [from.x + ux * long * t, from.y + uy * long * t];
      return line([x - uy * half, y + ux * half], [x + uy * half, y - ux * half]);
    })
    .join("");
}

/** Rolled up along the ship, wherever the wind is. */
const STOWED: Trim = { boom: Math.PI, toWind: 0, slack: false };

/**
 * Every sail on a hull and what it hangs from, set to the wind or rolled up. One mark does for as many
 * of them as it can, as these are drawn again for every frame.
 */
export function sailMarks(
  kind: HullId,
  trim: Trim,
  sail: Sail,
  rig: number,
  time: number,
  plain: boolean,
): Mark[] {
  const { masts } = HULL_ART[kind];
  const all = (make: (mast: Mast) => string, of: readonly Mast[] = masts) => of.map(make).join("");
  if (sail === 0) {
    const wide = 0.7 + Math.max(...masts.map((m) => m.sail)) * 0.7;
    const at = (mast: Mast) => sparOf(STOWED, LENGTHS[0] * mast.sail, mast);
    const rolls = all((mast) => line(vec(at(mast).from), vec(at(mast).to)));
    return [
      { d: rolls, stroke: "ink", wide: wide + 0.7 },
      { d: rolls, stroke: "cloth", wide },
      { d: all((mast) => ties(at(mast), wide / 2)), stroke: "ink", pen: 0.6 },
    ];
  }
  const spar = (mast: Mast) => {
    const { from, to } = sparOf(trim, LENGTHS[sail] * mast.sail, mast);
    return line(vec(from), vec(to));
  };
  // Each by itself, or the edge of one would show through the next.
  const marks = masts.map(
    (mast): Mark => ({ d: sailPath(trim, sail, rig, time, mast), fill: "cloth", stroke: "ink" }),
  );
  if (!plain && rig >= WHOLE) {
    const isBony = masts[0]?.cut === "fin";
    marks.push({
      d: all((mast) => seams(trim, sail, time, mast)),
      stroke: "ink",
      pen: isBony ? 0.8 : 0.5,
      alpha: isBony ? 0.7 : 0.35,
      fine: true,
    });
  }
  const yards = masts.filter((m) => m.cut === "yard");
  // A smaller sail above the first, while there is no reason to have taken it in.
  if (!plain && sail === 2 && yards.length > 0) {
    const d = all((mast) => sailPath(trim, sail, rig, time, mast, 0.62), yards);
    marks.push({ d, fill: "cloth", stroke: "ink", pen: 0.7 });
  }
  const jibs = masts.filter((m) => m.cut === "jib");
  marks.push({
    d: all(
      spar,
      masts.filter((m) => m.cut !== "jib"),
    ),
    stroke: "ink",
    pen: 1.3,
  });
  if (jibs.length > 0) marks.push({ d: all(spar, jibs), stroke: "ink", pen: 0.6 });
  return marks;
}
