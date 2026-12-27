import { DISC } from "../content/tuning";
import { dist, TAU, type Vec } from "../sim/geometry";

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

/** As many sides as the rim has, for shapes that stop at it. */
const RIM = 96;

/** The part of a region that is on the disc, so that nobody has to clip it. Clips are slow. */
export const cutToDisc = (cell: readonly Vec[]): Vec[] =>
  Array.from({ length: RIM }, (_, i) => (i / RIM) * TAU).reduce<Vec[]>(
    (left, angle) =>
      cut(left, Math.cos(angle), Math.sin(angle), DISC.radius * Math.cos(Math.PI / RIM)),
    [...cell],
  );

/** A convex shape with every side moved in this far. Short sides may go altogether. */
export function inset(shape: readonly Vec[], by: number): Vec[] {
  const middle = {
    x: shape.reduce((sum, p) => sum + p.x, 0) / shape.length,
    y: shape.reduce((sum, p) => sum + p.y, 0) / shape.length,
  };
  return shape.reduce<Vec[]>(
    (left, a, i) => {
      const b = shape[(i + 1) % shape.length] as Vec;
      const length = dist(a, b);
      if (length === 0) return left;
      // Square to the side, and pointing out.
      const n = { x: (b.y - a.y) / length, y: (a.x - b.x) / length };
      const out = n.x * (middle.x - a.x) + n.y * (middle.y - a.y) < 0 ? 1 : -1;
      const [nx, ny] = [n.x * out, n.y * out];
      return cut(left, nx, ny, nx * a.x + ny * a.y - by);
    },
    [...shape],
  );
}

/** Keep the part of a convex shape that is nearer to `own` than to `other`. */
function clip(shape: Vec[], own: Vec, other: Vec): Vec[] {
  const nx = other.x - own.x;
  const ny = other.y - own.y;
  return cut(shape, nx, ny, (nx * (own.x + other.x) + ny * (own.y + other.y)) / 2);
}

/** Keep the part of a convex shape that is no further than `limit` in a direction. */
function cut(shape: Vec[], nx: number, ny: number, limit: number): Vec[] {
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
