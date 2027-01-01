import { print as p, rules as r, UNITED, words as w } from "../content/seas/the-united-words";
import { depthAt } from "../sim/depths";
import { dist, polar, TAU, type Vec } from "../sim/geometry";
import { diver, facts } from "../sim/seas/dive";
import { atMouth, cell, wreckAt } from "../sim/seas/submarine";
import { banks, fleetSize, gone, parade, plain } from "../sim/seas/the-united";
import type { Game } from "../sim/state";
import { coastRadius, type Island, regionAt } from "../sim/world";
import { type Camera, inView } from "./camera";
import { lettering } from "./ink";

export const surveyKey = (g: Game) => [plain(g), facts(g)?.marks].join();
export function chartDepth(g: Game, at: Vec) {
  const sea = regionAt(g.world, at);
  if (atMouth(g, sea, at)) return w.deepWater;
  if (sea.name === UNITED && banks(sea).some((b) => dist(at, b) < r.sand)) return "";
  if (plain(g) || facts(g)?.[cell(at)]) return w.feet(r.depth[depthAt(g.world, at)]);
  if (sea.name === UNITED) return w.feet(r.official);
}
export function posterScale(g: Game, i: Island) {
  return g.world.regions[i.region]?.name === UNITED && !gone(g, i.name) ? p.scale : 1;
}
export function sounding(g: Game, b: ReturnType<typeof banks>[number]) {
  return plain(g) || facts(g)?.[b.seen] ? w.feet(b.feet) : w.feet(r.official);
}
type Pen = CanvasRenderingContext2D;
// The paper silhouette is larger than the coast. Leave the real shoreline visible.
export function poster(ctx: Pen, g: Game, camera: Camera) {
  const sea = g.world.regions.find((s) => s.name === UNITED);
  if (!sea || !inView(camera, sea, r.march * 2)) return;
  for (const i of g.world.islands) {
    if (i.region !== sea.id || !inView(camera, i, i.reach * 3)) continue;
    const scale = posterScale(g, i);
    ctx.save();
    ctx.translate(i.x, i.y);
    if (scale > 1) {
      ctx.globalAlpha = p.alpha;
      for (let n = 0; n < p.rays; n++) {
        ctx.rotate(TAU / p.rays);
        ctx.fillStyle = n % 2 ? p.plate : p.sand;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(i.reach * 3, -i.reach / 3);
        ctx.lineTo(i.reach * 3, i.reach / 3);
        ctx.fill();
      }
      ctx.beginPath();
      for (const [n, d] of i.coast.entries()) {
        const at = polar((TAU * n) / i.coast.length, d * scale);
        ctx.lineTo(at.x, at.y);
      }
      ctx.closePath();
      ctx.fillStyle = p.paper;
      ctx.fill();
      ctx.lineWidth = 3 / camera.zoom;
      ctx.strokeStyle = p.plate;
      ctx.stroke();
    } else {
      ctx.translate(0, -i.reach);
      ctx.fillStyle = p.paper;
      ctx.strokeStyle = p.plate;
      const fold = new Path2D("M-42 10L16 -32L42 10Z");
      ctx.fill(fold);
      ctx.stroke(fold);
    }
    ctx.restore();
    ctx.save();
    ctx.translate(i.x, i.y + coastRadius(i, Math.PI / 2));
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D("M-6 0V44M6 0V44M-6 6H6M-6 14H6M-6 22H6M-6 30H6M-6 38H6"));
    ctx.restore();
  }
}
function label(ctx: Pen, at: Vec, text: string, px: number) {
  ctx.font = lettering(p.font * px);
  ctx.textAlign = "center";
  ctx.lineWidth = 4 * px;
  ctx.strokeStyle = p.paper;
  ctx.fillStyle = p.ink;
  ctx.strokeText(text, at.x, at.y);
  ctx.fillText(text, at.x, at.y);
}
function iron(ctx: Pen, at: Vec, angle: number, px: number) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(angle);
  ctx.scale(px, px);
  ctx.fillStyle = p.ink;
  ctx.strokeStyle = p.paper;
  const hull = new Path2D("M-14 -5L8 -5L16 0L8 5H-14ZM-5 -3H3V3H-5Z");
  ctx.fill(hull, "evenodd");
  ctx.stroke(hull);
  ctx.restore();
}
export function soundings(ctx: Pen, g: Game, camera: Camera) {
  if (camera.zoom < p.zoom) return;
  const state = facts(g),
    px = 1 / camera.zoom,
    sub = diver(g);
  ctx.save();
  for (const sea of g.world.regions) {
    if (!inView(camera, sea, r.march * 2)) continue;
    if (sea.name === UNITED) {
      for (const b of banks(sea)) {
        const known = state?.[b.seen] || plain(g);
        ctx.beginPath();
        ctx.arc(b.x, b.y, r.sand, 0, TAU);
        if (known || dist(g.ship, b) <= r.sight) {
          ctx.fillStyle = p.sand;
          ctx.globalAlpha = p.alpha;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.strokeStyle = p.ink;
        ctx.lineWidth = px;
        ctx.stroke();
        label(ctx, b, sounding(g, b), px);
        if (state?.[b.stuck]) iron(ctx, { x: b.x, y: b.y + 20 * px }, -0.4, px);
      }
      const column = parade(g, sea);
      if (column[0]) label(ctx, { x: column[0].x, y: column[0].y - 20 * px }, w.parade, px);
      for (const boat of column) iron(ctx, boat, 0, px);
      if (state?.chase !== undefined) {
        const offset = polar(g.ship.heading, -r.trail);
        const n = fleetSize(g);
        for (let i = 1; i <= n; i++)
          iron(ctx, { x: g.ship.x + offset.x * i, y: g.ship.y + offset.y * i }, g.ship.heading, px);
        label(ctx, { x: g.ship.x + offset.x, y: g.ship.y + offset.y + 24 * px }, w.fleet(n), px);
      }
    }
    if (plain(g) || state?.[`wreck${sea.id}`] || (sub && sea.id === g.region)) {
      const wreck = wreckAt(g, sea);
      if (wreck && (plain(g) || state?.[`wreck${sea.id}`] || (sub && dist(sub, wreck) < r.sight)))
        label(ctx, wreck, w.wreck, px);
    }
    if (plain(g) && sea.ring !== "hub")
      label(
        ctx,
        { x: sea.x, y: sea.y + r.wreckOffset },
        w.feet(r.depth[depthAt(g.world, sea)]),
        px,
      );
  }
  if (sub) {
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = px;
    ctx.beginPath();
    ctx.moveTo(sub.x, sub.y);
    ctx.lineTo(g.ship.x, g.ship.y);
    ctx.stroke();
    ctx.fillStyle = p.water;
    ctx.beginPath();
    ctx.arc(sub.x, sub.y, 17 * px, 0, TAU);
    ctx.fill();
    iron(ctx, sub, sub.angle, px);
    const ahead = polar(sub.angle, r.reach);
    const to = { x: sub.x + ahead.x, y: sub.y + ahead.y };
    // The pencil mark already gives the exact depth here. A second label would
    // cover it with the surrounding shelf's depth.
    const sea = regionAt(g.world, to);
    const bank = sea.name === UNITED && banks(sea).some((b) => dist(to, b) <= r.sand);
    const depth = depthAt(g.world, to);
    if (!bank)
      label(
        ctx,
        to,
        depth === "ocean" || sea.id !== g.region || atMouth(g, sea, to)
          ? w.deepWater
          : w.feet(r.depth[depth]),
        px,
      );
  }
  ctx.restore();
}
