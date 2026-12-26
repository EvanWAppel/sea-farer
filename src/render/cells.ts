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
