import type { BOAT_WASH } from "../content/boat-art";
import type { Vec } from "../sim/geometry";

/**
 * Drawings kept as a list of marks, each an SVG path, so that the canvas and the page can both draw
 * them. Everything here is in the units of the drawing.
 */

/** A colour by what it is for: a wash of the boats' own, or one that depends on whose boat it is. */
export type Tone = keyof typeof BOAT_WASH | "hull" | "cloth" | "deck" | "ink" | "glow" | "foam";

export interface Mark {
  d: string;
  fill?: Tone;
  stroke?: Tone;
  /** How thick the line is, next to the pen's usual one. */
  pen?: number;
  /** Or in units, for what is a thing and not a line. */
  wide?: number;
  alpha?: number;
  /** Only close in. */
  fine?: true;
}

export type Point = readonly [x: number, y: number];

const num = (v: number) => String(Math.round(v * 100) / 100);
export const spot = ([x, y]: Point): string => `${num(x)} ${num(y)}`;
export const vec = ({ x, y }: Vec): Point => [x, y];

export const line = (...points: Point[]): string => `M${points.map(spot).join("L")}`;
export const shape = (...points: Point[]): string => `${line(...points)}Z`;

/** A box around a middle. */
export const box = (x: number, y: number, w: number, h: number): string =>
  shape(
    [x - w / 2, y - h / 2],
    [x + w / 2, y - h / 2],
    [x + w / 2, y + h / 2],
    [x - w / 2, y + h / 2],
  );

export const disc = (x: number, y: number, r: number, ry = r): string =>
  `M${spot([x - r, y])}A${num(r)} ${num(ry)} 0 1 0 ${spot([x + r, y])}A${num(r)} ${num(ry)} 0 1 0 ${spot([x - r, y])}Z`;

/** The box round everything these marks could touch: left, top, right, bottom. Lines with a width of their own count it. */
export function boundsOf(marks: readonly Mark[]): [number, number, number, number] {
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { d, wide = 0 } of marks)
    for (const [, letter, numbers] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
      const all = (numbers ?? "").trim().split(/[ ,]+/).map(Number);
      // An arc has its radii first. It stays within the taller of them of where it ends.
      const [points, more] = letter === "A" ? [all.slice(5), all[1] as number] : [all, 0];
      for (let i = 0; i + 1 < points.length; i += 2) {
        const [x, y] = [points[i] as number, points[i + 1] as number];
        const out = more + wide / 2;
        box[0] = Math.min(box[0], x - out);
        box[1] = Math.min(box[1], y - out);
        box[2] = Math.max(box[2], x + out);
        box[3] = Math.max(box[3], y + out);
      }
    }
  return box;
}

/** The same path on both sides of the keel. */
export const both = (one: (side: 1 | -1) => string): string => one(-1) + one(1);

/** A closed curve by way of every point. */
export function blob(...points: Point[]): string {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n] as Point;
  const bends = points.map((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const out: Point = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const into: Point = [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6];
    return `C${spot(out)} ${spot(into)} ${spot(c)}`;
  });
  return `M${spot(at(0))}${bends.join("")}Z`;
}

/** Half the width of a hull along its length, from the stern on. */
export type Stations = readonly Point[];

/** How steep the side is at a station. */
function slope(of: Stations, i: number): number {
  const [a, b] = [of[Math.max(0, i - 1)] as Point, of[Math.min(of.length - 1, i + 1)] as Point];
  return (b[1] - a[1]) / (b[0] - a[0]);
}

/** Half the width at any place along it. Nothing past either end. */
export function halfAt(of: Stations, x: number): number {
  const i = of.findIndex((p, n) => n > 0 && x <= p[0]) - 1;
  if (i < 0 || x < (of[0] as Point)[0]) return 0;
  const [a, b] = [of[i] as Point, of[i + 1] as Point];
  const w = b[0] - a[0];
  const t = (x - a[0]) / w;
  const s = 1 - t;
  return (
    s * s * (1 + 2 * t) * a[1] +
    t * s * s * w * slope(of, i) +
    t * t * (3 - 2 * t) * b[1] -
    t * t * s * w * slope(of, i + 1)
  );
}

/** One side of it as a curve, going forward or coming back. */
function sideOf(of: Stations, side: 1 | -1, back: boolean): string {
  const knots = of.map(([x, y], i) => ({ x, y, m: slope(of, i) }));
  if (back) knots.reverse();
  return knots
    .slice(1)
    .map((to, i) => {
      const from = knots[i] as (typeof knots)[number];
      const third = (to.x - from.x) / 3;
      const out: Point = [from.x + third, side * (from.y + from.m * third)];
      const into: Point = [to.x - third, side * (to.y - to.m * third)];
      return `C${spot(out)} ${spot(into)} ${spot([to.x, side * to.y])}`;
    })
    .join("");
}

/** The whole outline: a flat stern as wide as the first station, and both sides to the bow. */
export function hullPath(of: Stations): string {
  const [first, last] = [of[0] as Point, of.at(-1) as Point];
  const across = last[1] > 0 ? `L${spot([last[0], last[1]])}` : "";
  return `M${spot([first[0], -first[1]])}${sideOf(of, -1, false)}${across}${sideOf(of, 1, true)}Z`;
}

/** The same hull, so much inside its rail, from `from` to wherever the bow gets too narrow for it. */
export function inside(of: Stations, rail: number, from: number, to = 99): Stations {
  let end = Math.min(to, (of.at(-1) as Point)[0]);
  while (end > from && halfAt(of, end) < rail + 0.05) end -= 0.1;
  return Array.from({ length: 9 }, (_, i): Point => {
    const x = from + ((end - from) * i) / 8;
    return [x, Math.max(0, halfAt(of, x) - rail)];
  });
}

/** Lines along a deck between its boards, closer together where it narrows, as they are laid. */
export function boards(deck: Stations, count: number): string {
  return Array.from({ length: count }, (_, i) => {
    const share = ((i + 1) / (count + 1)) * 2 - 1;
    const run = deck.map(([x, y]): Point => [x, y * Math.abs(share)]);
    return `M${spot([(run[0] as Point)[0], share < 0 ? -(run[0] as Point)[1] : (run[0] as Point)[1]])}${sideOf(run, share < 0 ? -1 : 1, false)}`;
  }).join("");
}
