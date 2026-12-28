import type { PowerId } from "../content/powers";
import type { Vec } from "../sim/geometry";

/** Whoever can control a region. */
export type Holder = "you" | PowerId;

interface Line {
  /** Strokes and gaps, in pixels. None is an unbroken line. */
  dash: readonly number[];
  round: boolean;
  wide: number;
  /** Lines side by side. */
  lanes: 1 | 2;
  /** Which way the strokes over the region run where patterns are stronger, in degrees. */
  hatch: number;
}

/** A line for each of them, so that a border says whose it is without its colour. The key draws the same. */
export const LINES: Record<Holder, Line> = {
  you: { dash: [], round: false, wide: 3, lanes: 1, hatch: 0 },
  // Two lines that agree, as on their flag.
  bureau: { dash: [], round: false, wide: 1.6, lanes: 2, hatch: 90 },
  // A row of coins.
  salvage: { dash: [0.01, 6], round: true, wide: 3.4, lanes: 1, hatch: 45 },
  unmoored: { dash: [15, 7], round: false, wide: 2.6, lanes: 1, hatch: 135 },
  attendants: { dash: [11, 5, 0.01, 5], round: true, wide: 2.6, lanes: 1, hatch: 20 },
};

/** Between the lines of two lanes, or of two holders. */
export const GAP = 1.4;

/** Strokes across a convex shape, this many degrees round from east and this far apart. */
export function hatchOf(shape: readonly Vec[], degrees: number, apart: number): [Vec, Vec][] {
  const angle = (degrees * Math.PI) / 180;
  const [x, y] = [Math.cos(angle), Math.sin(angle)];
  /** How far a corner is along the strokes, and across them. */
  const turned = shape.map((p) => ({ along: p.x * x + p.y * y, across: p.y * x - p.x * y }));
  const reach = turned.map((p) => p.across);
  const strokes: [Vec, Vec][] = [];
  // Counted from the middle of the disc, so that they stay put as the view moves.
  const last = Math.floor(Math.max(...reach) / apart);
  for (let i = Math.ceil(Math.min(...reach) / apart); i <= last; i++) {
    const at = i * apart;
    const ends = turned.flatMap((a, k) => {
      const b = turned[(k + 1) % turned.length] as typeof a;
      if (a.across < at === b.across < at) return [];
      return a.along + ((b.along - a.along) * (at - a.across)) / (b.across - a.across);
    });
    if (ends.length < 2) continue;
    const on = (along: number): Vec => ({ x: along * x - at * y, y: along * y + at * x });
    strokes.push([on(Math.min(...ends)), on(Math.max(...ends))]);
  }
  return strokes;
}
