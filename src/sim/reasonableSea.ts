import { FOLLOWING } from "../content/tuning";
import type { Wind } from "./fields";
import { dist, type Vec, wrap } from "./geometry";
import type { Region, World } from "./world";

type MapOfSeas = Pick<World, "regions">;
interface Border {
  x: number;
  y: number;
  limit: number;
}
const borders = new WeakMap<Region[], Border[]>();

/** Same nearest-centre rule as regionAt. Signed distance to each perpendicular
 * bisector lets the wind ease in on the outer side of the border. */
function edges({ regions }: MapOfSeas) {
  const known = borders.get(regions);
  if (known) return known;
  const home = regions.find((r) => r.difficulty === 0);
  if (!home) return [];
  const lines = regions
    .filter((r) => r !== home)
    .map((r) => {
      const d = dist(home, r);
      const x = (r.x - home.x) / d,
        y = (r.y - home.y) / d;
      return { x, y, limit: x * home.x + y * home.y + d / 2 };
    });
  borders.set(regions, lines);
  return lines;
}

export function following(world: MapOfSeas, at: Vec): number {
  const lines = edges(world);
  if (!lines.length) return 0;
  let off = 0;
  for (const edge of lines) {
    off = Math.max(off, edge.x * at.x + edge.y * at.y - edge.limit);
    if (off >= FOLLOWING.fade) return 0;
  }
  const t = off / FOLLOWING.fade;
  return 1 - t * t * (3 - 2 * t);
}
export const reasonable = (world: MapOfSeas, at: Vec) => following(world, at) === 1;

export function windFor(wind: Wind, heading: number, share: number): Wind {
  if (!share) return wind;
  return {
    to: share === 1 ? heading : wind.to + wrap(heading - wind.to) * share,
    strength: wind.strength + share * Math.max(0, FOLLOWING.strength - wind.strength),
  };
}

/** Clip the passage against the same half planes as the wind. */
export function homeSpan(world: MapOfSeas, a: Vec, b: Vec) {
  let start = 0,
    end = 1;
  const lines = edges(world);
  if (!lines.length) return null;
  for (const edge of lines) {
    const gap = edge.limit - edge.x * a.x - edge.y * a.y;
    const change = edge.x * (b.x - a.x) + edge.y * (b.y - a.y);
    if (change > 0) end = Math.min(end, gap / change);
    else if (change < 0) start = Math.max(start, gap / change);
    else if (gap < 0) return null;
    if (start > end) return null;
  }
  return { start, end };
}

export const entersHome = (world: MapOfSeas, a: Vec, b: Vec) => homeSpan(world, a, b) !== null;

/** Outward normal to the nearest border, within the following wind's reach. */
export function awayFromHome(world: MapOfSeas, at: Vec): Vec | null {
  let best = null;
  let far = 0;
  for (const edge of edges(world)) {
    const off = edge.x * at.x + edge.y * at.y - edge.limit;
    if (off >= FOLLOWING.fade) return null;
    if (off > far) {
      best = edge;
      far = off;
    }
  }
  return best;
}
