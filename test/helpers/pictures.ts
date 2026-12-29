import type { Picture } from "../../src/render/illustrations";
import type { FakePath } from "./canvas";

const PARTS = ["ground", "wash", "ink", "solid"] as const;

/** Everything a picture is made of, as written down by the fake paths it was built with. */
export function opsOf(picture: Picture): string[] {
  return picture.flatMap((coat) =>
    PARTS.map((part) => (coat[part] as unknown as FakePath).ops.join(";")),
  );
}

/** Every point a picture's paths go to or bend round. */
export function pointsOf(picture: Picture): [number, number][] {
  const points: [number, number][] = [];
  for (const ops of opsOf(picture))
    for (const [, numbers] of ops.matchAll(/\(([^)]+)\)/g)) {
      const all = (numbers ?? "").split(",").map(Number);
      for (let i = 0; i + 1 < all.length; i += 2)
        points.push([all[i] as number, all[i + 1] as number]);
    }
  return points;
}

/** The strongest anything was filled or stroked, going by a fake canvas's log. */
export function strongest(log: readonly string[]): number {
  let [alpha, most] = [1, 0];
  for (const line of log) {
    if (line.startsWith("globalAlpha=")) alpha = Number(line.slice("globalAlpha=".length));
    if (line.startsWith("fill(") || line.startsWith("stroke(")) most = Math.max(most, alpha);
  }
  return most;
}

/** How many shapes a fake canvas was asked to fill or stroke. */
export const painted = (log: readonly string[]): number =>
  log.filter((l) => l.startsWith("fill(") || l.startsWith("stroke(")).length;

type Point = readonly [number, number];
const turn = (o: Point, a: Point, b: Point): number =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** The outline of the least shape with no dents that holds all of these points, going one way round. */
export function hullOf(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (from: readonly Point[]): Point[] => {
    const side: Point[] = [];
    for (const p of from) {
      while (side.length >= 2 && turn(side.at(-2) as Point, side.at(-1) as Point, p) <= 0)
        side.pop();
      side.push(p);
    }
    return side.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/** Whether a point is within such an outline, and not just on its edge. */
export function inside(point: Point, hull: readonly Point[]): boolean {
  if (hull.length < 3) return false;
  return hull.every((a, i) => turn(a, hull[(i + 1) % hull.length] as Point, point) > 1e-9);
}
