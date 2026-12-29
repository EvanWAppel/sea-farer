import { LAND_FORM, RELIEF } from "../content/hills";
import type { ThemeId } from "../content/themes";
import { polar, TAU, type Vec, wrap } from "../sim/geometry";
import type { Island } from "../sim/world";
import { type Roll, rolls } from "./illustrations";

/**
 * How high the land is (T-L01). Worked out from an island's number, its coast and its region's theme,
 * so it is the same every time for the same planet and is never saved. Everything here is about the
 * middle of the island, in world units and feet.
 */

/** The lie of an island's land. Made by `groundOf`; ask `heightAt` about it. */
export interface Ground {
  island: Pick<Island, "id" | "coast" | "reach">;
  /** How high a summit with nothing else near it would be. */
  top: number;
  /** Which way the steep side faces. */
  steep: Vec;
  /** How far the drawn coast is from the middle at even angles, clockwise from east. */
  shore: Float64Array;
  /** How far in from the coast, as a share of the way to the middle, the land goes on rising. */
  rise: Float64Array;
  /** How cliffy the coast is at each of those angles, from 0 to 1. */
  cliff: Float64Array;
  /** Stretches of ridge, and of valley, `STRIDE` numbers to each. */
  ridges: Float64Array;
  valleys: Float64Array;
  /** Slow waves that carry every point a little off, so that nothing is straight: five numbers each. */
  stray: Float64Array;
}

const SALT = 131;
/** x, y, dx, dy, 1 / length², height and how much more at the far end, 1 / width and the same. */
const STRIDE = 9;
/** Angles kept for each corner of the coast. */
const FINER = 6;

const between = (roll: Roll, [least, most]: readonly [number, number]): number =>
  least + (most - least) * roll();
const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));

/** A seed that is the island's own, on its own planet. */
function seedOf({ id, coast }: Ground["island"]): number {
  return coast.reduce((h, r) => (Math.imul(h, 31) + Math.round(r * 10)) | 0, id + 1);
}

/**
 * The coast as the chart draws it, which cuts the corners of the one that is saved: at each angle,
 * where the curve through the middles of its sides is.
 */
function shoreOf(coast: readonly number[]): Float64Array {
  const n = coast.length;
  const corner = (i: number) => polar(((i % n) / n) * TAU, coast[(i + n) % n] as number);
  const out = new Float64Array(n * FINER);
  // Every point of the curve, by its angle, and then what is between two of them.
  const curve: { angle: number; r: number }[] = [];
  const STEPS = FINER * 2;
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [corner(i - 1 + n), corner(i), corner(i + 1)];
    for (let s = 0; s < STEPS; s++) {
      const t = s / STEPS;
      const [p, q, r] = [(1 - t) ** 2 / 2, 0.5 + t * (1 - t), t ** 2 / 2];
      const x = a.x * p + b.x * q + c.x * r;
      const y = a.y * p + b.y * q + c.y * r;
      // From the first point on, so that they only go up.
      const angle = ((i - 0.5 + t) / n) * TAU;
      curve.push({ angle: angle + wrap(Math.atan2(y, x) - angle), r: Math.hypot(x, y) });
    }
  }
  curve.push({ angle: (curve[0]?.angle ?? 0) + TAU, r: curve[0]?.r ?? 0 });
  let k = 0;
  for (let i = 0; i < out.length; i++) {
    let angle = (i / out.length) * TAU;
    // The curve starts half a side before east and ends there.
    if (angle > (curve.at(-1)?.angle ?? 0)) angle -= TAU;
    while (k > 0 && (curve[k]?.angle ?? 0) > angle) k--;
    while (k < curve.length - 2 && (curve[k + 1]?.angle ?? 0) < angle) k++;
    const [from, to] = [curve[k], curve[k + 1]];
    if (!from || !to) throw new Error("a coast needs corners");
    const span = to.angle - from.angle;
    const t = span > 0 ? clamp((angle - from.angle) / span, 0, 1) : 0;
    out[i] = from.r + (to.r - from.r) * t;
  }
  return out;
}

/** What a ring of numbers has at an angle, between the two nearest. */
function ringAt(ring: Float64Array, angle: number): number {
  const n = ring.length;
  const at = (angle / TAU + 1) * n;
  const i = Math.floor(at);
  const a = ring[i % n] as number;
  return a + ((ring[(i + 1) % n] as number) - a) * (at - i);
}

/** How far the drawn coast is from the middle in this direction. */
export const shoreAt = ({ shore }: Pick<Ground, "shore">, angle: number): number =>
  ringAt(shore, wrap(angle));

/** A point on a ridge or in a valley. */
interface Knot extends Vec {
  high: number;
  wide: number;
}

/** Each stretch of a chain of knots, added to the rest. */
function chain(into: number[], knots: readonly Knot[]): void {
  for (let i = 0; i + 1 < knots.length; i++) {
    const [a, b] = [knots[i] as Knot, knots[i + 1] as Knot];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const long = dx * dx + dy * dy;
    const [thin, thinner] = [1 / a.wide, 1 / b.wide];
    into.push(a.x, a.y, dx, dy, long > 0 ? 1 / long : 0);
    into.push(a.high, b.high - a.high, thin, thinner - thin);
  }
}

/** Shape an island: its peaks, the ridges from one to another and down to the sea, and its valleys. */
export function groundOf(island: Ground["island"], theme: ThemeId | null): Ground {
  const form = LAND_FORM;
  const relief = RELIEF[theme ?? "none"];
  const { reach } = island;
  const roll = rolls(seedOf(island), SALT);
  const shore = shoreOf(island.coast);
  const spot = (angle: number, share: number) => polar(angle, share * shoreAt({ shore }, angle));
  const facing = roll() * TAU;
  const steep = polar(facing, 1);

  // The summit stands toward the steep side, and the rest where there is room for them.
  const count = Math.min(form.peaks.most, 1 + Math.floor(reach / form.peaks.each + roll() * 0.8));
  const wide = (form.wide * relief.wide * reach) / Math.sqrt(1 + (count - 1) * 0.45);
  const peaks: (Knot & { angle: number })[] = [];
  const first = facing + (roll() - 0.5) * 1.6;
  peaks.push({ ...spot(first, between(roll, form.out.summit)), angle: first, high: 1, wide });
  while (peaks.length < count) {
    let best: (typeof peaks)[number] | null = null;
    let room = -1;
    for (let i = 0; i < 6; i++) {
      const angle = roll() * TAU;
      const at = spot(angle, between(roll, form.out.other));
      const near = Math.min(...peaks.map((p) => Math.hypot(p.x - at.x, p.y - at.y)));
      if (near <= room) continue;
      room = near;
      best = { ...at, angle, high: between(roll, form.lesser), wide: wide * (0.75 + roll() * 0.3) };
    }
    if (best) peaks.push(best);
  }

  const ridges: number[] = [];
  /** Which way ridges leave the middle of the island, for the valleys to go between. */
  const taken: number[] = [];
  peaks.forEach((peak, i) => {
    // To the nearest one before it, by way of a saddle.
    const before = peaks.slice(0, i);
    const gap = (p: Vec) => Math.hypot(p.x - peak.x, p.y - peak.y);
    const [next] = before.sort((a, b) => gap(a) - gap(b));
    const used: number[] = [];
    if (next) {
      const low = Math.min(peak.high, next.high) * form.saddle;
      const off = (roll() - 0.5) * 0.4;
      const saddle = {
        x: (peak.x + next.x) / 2 - (next.y - peak.y) * off,
        y: (peak.y + next.y) / 2 + (next.x - peak.x) * off,
        high: low,
        wide: wide * 0.7,
      };
      chain(ridges, [peak, saddle, next]);
      used.push(Math.atan2(next.y - peak.y, next.x - peak.x));
    }
    const spurs = Math.round(between(roll, form.spurs));
    const turn = roll() * TAU;
    for (let s = 0; s < spurs; s++) {
      const angle = turn + ((s + (roll() - 0.5) * 0.5) / spurs) * TAU;
      if (used.some((u) => Math.abs(wrap(u - angle)) < 0.6)) continue;
      // Where it comes down to the sea: out from the peak, and so nearer to it than to the others.
      const out = polar(angle, reach * 0.8);
      const end = Math.atan2(peak.y + out.y, peak.x + out.x);
      const foot = spot(end, 0.98);
      const bend = (roll() - 0.5) * 2 * form.bend * TAU;
      const [dx, dy] = [foot.x - peak.x, foot.y - peak.y];
      const part = (t: number, side: number): Vec => ({
        x: peak.x + dx * t - dy * side,
        y: peak.y + dy * t + dx * side,
      });
      const fall = between(roll, [0.55, 0.75]);
      chain(ridges, [
        peak,
        { ...part(0.36, bend), high: peak.high * fall, wide: wide * 0.72 },
        { ...part(0.7, bend * 0.4), high: peak.high * fall * 0.62, wide: wide * 0.6 },
        { ...foot, high: peak.high * 0.16, wide: wide * 0.5 },
      ]);
      taken.push(end);
    }
  });

  const valleys: number[] = [];
  const { each, most, deep } = form.valleys;
  const cuts = Math.min(most, 1 + Math.floor(reach / each + roll()));
  for (let i = 0; i < cuts; i++) {
    let [best, room] = [0, -1];
    for (let t = 0; t < 8; t++) {
      const angle = roll() * TAU;
      const near = Math.min(...taken.map((u) => Math.abs(wrap(u - angle))), Math.PI);
      if (near > room) [best, room] = [angle, near];
    }
    taken.push(best);
    const bend = (roll() - 0.5) * 0.5;
    const w = form.valleys.wide * reach;
    chain(valleys, [
      { ...spot(best + bend, 0.34), high: 0, wide: w * 0.7 },
      { ...spot(best + bend * 0.2, 0.62), high: deep, wide: w },
      { ...spot(best, 1.02), high: deep, wide: w * 1.5 },
    ]);
  }

  const n = shore.length;
  const [rise, cliff] = [new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) {
    const turned = (1 + Math.cos((i / n) * TAU - facing)) / 2;
    const side = turned * turned * relief.cliff;
    cliff[i] = side;
    rise[i] = form.shore[0] + (form.shore[1] - form.shore[0]) * side;
  }
  const stray: number[] = [];
  for (const [long, share] of form.stray) {
    const along = polar(roll() * TAU, TAU / (long * reach));
    const off = polar(roll() * TAU, relief.rough * reach * share);
    stray.push(along.x, along.y, roll() * TAU, off.x, off.y);
  }

  return {
    island,
    top: form.high.times * reach ** form.high.power * relief.high,
    steep,
    shore,
    rise,
    cliff,
    ridges: Float64Array.from(ridges),
    valleys: Float64Array.from(valleys),
    stray: Float64Array.from(stray),
  };
}

/** How gently a ridge's crest rounds off, as a share of its width, */
const ROUND = 0.2;
/** and how near in height two have to be to run into each other without a crease. */
const BLEND = 0.18;

/** The highest any of these stretches makes the ground here, its flanks falling off to each side. */
function crest(all: Float64Array, x: number, y: number, leanX: number, leanY: number): number {
  let high = 0;
  for (let i = 0; i < all.length; i += STRIDE) {
    const ox = x - (all[i] as number);
    const oy = y - (all[i + 1] as number);
    const dx = all[i + 2] as number;
    const dy = all[i + 3] as number;
    const t = clamp((ox * dx + oy * dy) * (all[i + 4] as number), 0, 1);
    const peak = (all[i + 5] as number) + (all[i + 6] as number) * t;
    if (peak < high - BLEND) continue;
    const ex = ox - dx * t;
    const ey = oy - dy * t;
    // Narrower toward the steep side.
    const off = Math.sqrt(ex * ex + ey * ey) + ex * leanX + ey * leanY;
    const far = off * ((all[i + 7] as number) + (all[i + 8] as number) * t);
    // Falls away about as e to the power of less than nothing does, for a fraction of the work.
    const q = 1 + (Math.sqrt(far * far + ROUND * ROUND) - ROUND) / 4;
    const h = peak / (q * q * q * q);
    const d = Math.abs(high - h);
    if (h > high) high = h;
    if (d < BLEND) high += ((BLEND - d) * (BLEND - d)) / (4 * BLEND);
  }
  return high;
}

/**
 * The height here, going on down below nothing past the coast, so that whoever draws the land can
 * tell how far off a coast between two points is.
 */
export function lieAt(ground: Ground, x: number, y: number): number {
  const { shore, stray, steep, top } = ground;
  // Where in the rings of angles this is.
  const n = shore.length;
  const turn = (Math.atan2(y, x) / TAU + 1) * n;
  const a = Math.floor(turn) % n;
  const b = (a + 1) % n;
  const part = turn - Math.floor(turn);
  const ring = (all: Float64Array) => {
    const from = all[a] as number;
    return from + ((all[b] as number) - from) * part;
  };
  const t = (1 - Math.sqrt(x * x + y * y) / ring(shore)) / ring(ground.rise);
  // As steep as a cliff is, so that no line gets past the coast between two points.
  if (t <= 0) return t * top * 2;
  let up = 1;
  if (t < 1) {
    const cliff = ring(ground.cliff);
    // A beach comes out of the sea by degrees, and a cliff all at once.
    up = t * ((1 - cliff) * t * (3 - 2 * t) + cliff * (2 - t));
  }
  let sx = x;
  let sy = y;
  for (let i = 0; i < stray.length; i += 5) {
    const wave = Math.sin(
      x * (stray[i] as number) + y * (stray[i + 1] as number) + (stray[i + 2] as number),
    );
    sx += wave * (stray[i + 3] as number);
    sy += wave * (stray[i + 4] as number);
  }
  const { low, lean } = LAND_FORM;
  const cut = 1 - Math.min(0.9, crest(ground.valleys, sx, sy, 0, 0));
  const hill = crest(ground.ridges, sx, sy, steep.x * lean, steep.y * lean);
  return top * up * cut * (low + (1 - low) * hill);
}

/** How high the land is at a point about the middle of its island: nothing at the coast or past it. */
export function heightAt(ground: Ground, { x, y }: Vec): number {
  return Math.max(0, lieAt(ground, x, y));
}
