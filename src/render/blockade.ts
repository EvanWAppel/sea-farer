import { BLOCKADE as B, GUARDS } from "../content/breaking-in";
import { dist, type Vec } from "../sim/geometry";
import { guard, inside, sideAt } from "../sim/inner";
import type { Game } from "../sim/state";
import { regionAt, type World } from "../sim/world";
import { type Camera, inView } from "./camera";
import { PAPER } from "./ink";

/** Only edges of deep cells facing the inner circle. Sample just across each edge. */
export function linesOfGuard(world: World, cells: Vec[][]) {
  const lines: { a: Vec; b: Vec; mid: Vec; length: number; side: number }[] = [];
  for (const sea of world.regions) {
    if (sea.ring !== "deep") continue;
    const cell = cells[sea.id] as Vec[];
    for (const [i, a] of cell.entries()) {
      const b = cell[(i + 1) % cell.length] as Vec;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const d = dist(mid, sea);
      const next = regionAt(world, {
        x: mid.x + (mid.x - sea.x) / d,
        y: mid.y + (mid.y - sea.y) / d,
      });
      if (!inside(next)) continue;
      const side = next.ring === "inner" ? next : sideAt(world, mid);
      lines.push({ a, b, mid, side: side.id, length: dist(a, b) });
    }
  }
  return lines;
}

export function drawBlockades(
  ctx: CanvasRenderingContext2D,
  g: Game,
  cam: Camera,
  lines: ReturnType<typeof linesOfGuard>,
) {
  const size = Math.max(B.hull, B.mark / cam.zoom);
  for (const { a, b, mid, side, length } of lines) {
    if (!inView(cam, mid, length / 2 + size) || g.inner.open.includes(side)) continue;
    const by = guard(g, side);
    const flag = new Path2D(B.pennants[by]);
    const count = Math.max(1, Math.floor(length / Math.max(B.spacing, 2 * size)));
    const heading = Math.atan2(b.y - a.y, b.x - a.x);
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count;
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      if (!inView(cam, p, size)) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(heading);
      ctx.scale(size / 16, size / 16);
      ctx.fillStyle = GUARDS[by].colour;
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-9, -4);
      ctx.lineTo(5, -4);
      ctx.lineTo(11, 0);
      ctx.lineTo(5, 4);
      ctx.lineTo(-9, 4);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.stroke(flag);
      ctx.fill(flag);
      ctx.restore();
    }
  }
}
