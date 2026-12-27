import { DISC } from "../content/tuning";
import type { Vec } from "../sim/geometry";

/** The outline of each region: everywhere nearer to its centre than to any other. */
export function regionCells(regions: readonly Vec[]): Vec[][] {
  const edge = DISC.radius * 1.2;
  return regions.map((own) => {
    let cell: Vec[] = [
      { x: -edge, y: -edge },
      { x: edge, y: -edge },
      { x: edge, y: edge },
      { x: -edge, y: edge },
    ];
    for (const other of regions) if (other !== own) cell = clip(cell, own, other);
    return cell;
  });
}

/** Every border once. Neighbours share an edge, and drawing it twice would fill in its dashes. */
export function borders(cells: readonly Vec[][]): [Vec, Vec][] {
  const seen = new Map<string, [Vec, Vec]>();
  for (const cell of cells)
    cell.forEach((a, i) => {
      const b = cell[(i + 1) % cell.length] as Vec;
      const key = `${Math.round(a.x + b.x)},${Math.round(a.y + b.y)}`;
      if (!seen.has(key)) seen.set(key, [a, b]);
    });
  return [...seen.values()];
}

/** The part of a line that is on the disc, or null if none of it is. */
export function onDisc([a, b]: readonly [Vec, Vec]): [Vec, Vec] | null {
  const along = { x: b.x - a.x, y: b.y - a.y };
  // Where the line crosses the rim, as shares of the way from a to b.
  const p = (a.x * along.x + a.y * along.y) / (along.x ** 2 + along.y ** 2);
  const q = (a.x ** 2 + a.y ** 2 - DISC.radius ** 2) / (along.x ** 2 + along.y ** 2);
  const half = Math.sqrt(p * p - q);
  const [from, to] = [Math.max(0, -p - half), Math.min(1, -p + half)];
  // Never on it, half is not a number, and no comparison holds.
  if (!(from < to)) return null;
  const at = (t: number): Vec => ({ x: a.x + along.x * t, y: a.y + along.y * t });
  return [at(from), at(to)];
}

/** Keep the part of a convex shape that is nearer to `own` than to `other`. */
function clip(shape: Vec[], own: Vec, other: Vec): Vec[] {
  const nx = other.x - own.x;
  const ny = other.y - own.y;
  const limit = (nx * (own.x + other.x) + ny * (own.y + other.y)) / 2;
  const side = (p: Vec) => nx * p.x + ny * p.y - limit;
  return shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length] as Vec;
    const da = side(a);
    const db = side(b);
    const out: Vec[] = da <= 0 ? [a] : [];
    if (da <= 0 !== db <= 0) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    return out;
  });
}
