import { A, lines, locals, PRINT as P, SEA } from "../content/seas/afterglow";
import { TICKS_PER_SECOND } from "../content/tuning";
import { TAU, type Vec } from "../sim/geometry";
import { litWater, obstacles, pursuit, shines } from "../sim/seas/afterglow";
import { graffiti } from "../sim/seas/free-frunkle";
import { reachAt } from "../sim/sky";
import { regionAt } from "../sim/world";
import { inView } from "./camera";
import type { Scene } from "./chart";
import { lettering, look } from "./ink";

type Pen = CanvasRenderingContext2D;

export function drawAfterglow(ctx: Pen, { game: g, camera, ship }: Scene) {
  const f = g.seas[SEA]?.facts;
  const px = 1 / camera.zoom,
    unit = px * look.text;
  const detail = camera.zoom >= P.minZoom;
  const sea = g.world.regions.find((r) => r.name === SEA);
  const local = sea && inView(camera, sea, 5000);
  if (!local && !shines(g) && f?.sick !== g.called) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = lettering(P.size * px, "bold", "sans-serif");
  function caption(at: Vec, label: string, offset: number) {
    const y = at.y + offset;
    ctx.strokeStyle = P.paper;
    ctx.lineWidth = 4 * unit;
    ctx.strokeText(label, at.x, y);
    ctx.fillStyle = P.ink;
    ctx.fillText(label, at.x, y);
  }
  function spot(at: Vec, r: number, fill: string) {
    ctx.beginPath();
    ctx.arc(at.x, at.y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = px;
    ctx.stroke();
  }
  if (local && detail) {
    for (const site of litWater(g)) {
      if (!inView(camera, site, A.water)) continue;
      spot(site, A.water, `${P.glow}66`);
      caption(site, lines.water, A.water - 14 * unit);
    }
    if (!f?.off)
      for (const storm of g.sky.systems) {
        const r = reachAt(storm, g.tick);
        if (
          storm.kind !== "storm" ||
          !r ||
          !inView(camera, storm, r) ||
          regionAt(g.world, storm) !== sea
        )
          continue;
        spot(storm, r, `${P.rain}29`);
        caption(storm, lines.rain, -r + 14 * unit);
      }
    for (const land of g.world.islands) {
      if (land.region !== sea.id || !inView(camera, land, land.reach)) continue;
      const n = locals.findIndex((p) => p.island === land.name) + 1;
      if (!land.seen) {
        const w = 106 * unit,
          h = 54 * unit;
        ctx.fillStyle = P.paper;
        ctx.fillRect(land.x - w / 2, land.y - h / 2, w, h);
        ctx.lineWidth = 3 * unit;
        ctx.strokeStyle = P.orange;
        ctx.strokeRect(land.x - w / 2, land.y - h / 2, w, h);
        caption(land, P.figure(n), -10 * unit);
        caption(land, P.scale, 10 * unit);
      } else {
        const mark = { x: land.x, y: land.y - land.reach - 16 * unit };
        spot(mark, 12 * unit, P.orange);
        ctx.fillStyle = P.ink;
        ctx.fillText(String(n), mark.x, mark.y);
        if (land.name === "Dud") {
          spot(land, (land.reach * (f?.bang !== undefined ? P.larger : 1)) / 2, P.orange);
          for (const [n, line] of graffiti(g, lines.frunkle).entries())
            caption(land, line, n * P.size * unit);
        }
      }
    }
  }
  if (shines(g)) spot(ship, P.halo * px, `${P.glow}99`);
  if (detail && f?.sick === g.called) caption(ship, P.sick, -P.halo * unit);
  const chase = pursuit(g);
  if (chase) {
    for (const [i, at] of obstacles(g).entries()) {
      spot(at, A.chase.debris, `${P.orange}88`);
      if (detail) caption(at, i ? P.anchor : P.chairs, 0);
    }
    ctx.save();
    ctx.translate(chase.x, chase.y);
    ctx.rotate(chase.angle);
    ctx.scale(px, px);
    ctx.fillStyle = P.orange;
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(4, 9);
    ctx.lineTo(-16, 9);
    ctx.lineTo(-16, -9);
    ctx.lineTo(4, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    caption(chase, P.target, -24 * unit);
  }
  ctx.restore();
}

export function drawBlast(ctx: Pen, { game, camera }: Scene) {
  const bang = game.seas[SEA]?.facts.bang;
  if (look.still || typeof bang !== "number") return;
  const part = (game.tick - bang) / (P.fade * TICKS_PER_SECOND);
  if (part < 0 || part >= 1) return;
  ctx.save();
  ctx.globalAlpha = Math.sin(Math.PI * part) ** 2;
  ctx.fillStyle = P.white;
  ctx.fillRect(0, 0, camera.width, camera.height);
  ctx.restore();
}
