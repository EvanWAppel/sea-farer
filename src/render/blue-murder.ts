import { ink as c } from "../content/seas/blue-murder";
import { rules as r, SEA } from "../content/seas/blue-murder-words";
import { TAU } from "../sim/geometry";
import { coracles, rocks, tide } from "../sim/seas/blue-murder";
import { graffiti } from "../sim/seas/free-frunkle";
import { type Game, ticksIn } from "../sim/state";
import { coastRadius, type Island } from "../sim/world";
import { type Camera, inView } from "./camera";
import { look } from "./ink";

type Pen = CanvasRenderingContext2D;

function chalk(ctx: Pen, g: Game, px: number) {
  const f = g.seas[SEA]?.facts;
  ctx.save();
  const size = Math.max(px, 2) * (1 - Number(f?.visits ?? 0) * r.shrink);
  ctx.scale(size, size);
  ctx.strokeStyle = c.rock;
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D(c.chalk));
  // The flock is always in the way.
  ctx.fillStyle = c.rock;
  ctx.strokeStyle = c.thumb;
  ctx.lineWidth = 0.7;
  ctx.translate(0, 13);
  const sheep = new Path2D(c.cloud);
  ctx.fill(sheep);
  ctx.stroke(sheep);
  ctx.fillStyle = c.thumb;
  ctx.beginPath();
  ctx.arc(9, -3, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.scale(px, px);
  ctx.font = `bold ${12 * look.text}px serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = c.paint;
  ctx.strokeStyle = c.rock;
  ctx.lineWidth = 4;
  for (const [i, line] of graffiti(g).entries()) {
    const y = (40 + 15 * i) * look.text;
    ctx.strokeText(line, 0, y);
    ctx.fillText(line, 0, y);
  }
  ctx.restore();
}

function cottages(ctx: Pen, clear: boolean) {
  for (const x of [-20, 0, 20]) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.strokeStyle = c.paint;
    ctx.fillStyle = c.rock;
    const cottage = new Path2D(c.cottage);
    ctx.fill(cottage);
    ctx.stroke(cottage);
    if (!clear) {
      ctx.translate(0, -17);
      ctx.fillStyle = c.thumb;
      ctx.fill(new Path2D(c.cloud));
      ctx.stroke(new Path2D("M-4 1L-6 6M1 1L-1 6M6 1L4 6"));
    }
    ctx.restore();
  }
}

function parade(ctx: Pen, i: Island, px: number, time: number) {
  const crab = new Path2D(c.shell);
  for (let n = 0; n < 6; n++) {
    const angle = (n - 3) * 0.18 + time * 0.12;
    const radius = coastRadius(i, angle) + 7 * px;
    ctx.save();
    ctx.translate(Math.cos(angle) * radius, Math.sin(angle) * radius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.scale(px, px);
    ctx.fillStyle = c.crab;
    ctx.strokeStyle = c.crab;
    ctx.fill(crab);
    ctx.stroke(crab);
    if (n === 5) ctx.stroke(new Path2D("M3 -1V-12L10 -10 3 -7"));
    ctx.restore();
  }
}

export function drawBlueMurder(ctx: Pen, g: Game, camera: Camera, time: number) {
  const sea = g.world.regions.find((s) => s.name === SEA);
  if (!sea) return;
  const px = 1 / camera.zoom;
  const { low } = tide(g);
  const m = g.seas[SEA];
  for (const rock of rocks(sea)) {
    if (!inView(camera, rock, r.rockRadius)) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.scale(r.rockRadius / 16, r.rockRadius / 16);
    ctx.lineWidth = px / 2;
    ctx.strokeStyle = c.thumb;
    ctx.fillStyle = low ? c.rock : c.paint;
    ctx.globalAlpha = low ? 1 : 0.38;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 17, -0.3, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke(new Path2D(c.print));
    ctx.restore();
  }
  if (camera.zoom < c.zoom) return;
  const fort = low && g.world.islands.find((i) => i.region === sea.id && i.name === "Highwater");
  if (fort) {
    ctx.save();
    ctx.setLineDash([6 * px, 5 * px]);
    ctx.strokeStyle = c.rock;
    ctx.lineWidth = 3 * px;
    ctx.beginPath();
    for (const i of g.world.islands) {
      if (i.region !== sea.id || (i.name !== "Thrice" && i.name !== "Leftover")) continue;
      const angle = Math.atan2(i.y - fort.y, i.x - fort.x);
      const start = coastRadius(fort, angle),
        end = coastRadius(i, angle + Math.PI);
      ctx.moveTo(fort.x + start * Math.cos(angle), fort.y + start * Math.sin(angle));
      ctx.lineTo(i.x - end * Math.cos(angle), i.y - end * Math.sin(angle));
    }
    ctx.stroke();
    ctx.restore();
  }
  for (const i of g.world.islands) {
    if (i.region !== sea.id || !inView(camera, i, i.reach)) continue;
    ctx.save();
    ctx.translate(i.x, i.y);
    if (i.name === "Upstanding" && i.seen) chalk(ctx, g, px);
    if (low && m?.pressed) parade(ctx, i, px, time);
    if (i.name === "Thrice" && i.seen) {
      ctx.scale(px, px);
      const meet = g.claims.problems.find((p) => p.island === i.id && p.step === null);
      cottages(
        ctx,
        !!meet && m?.answers[i.id] !== undefined && g.tick - meet.since < ticksIn(r.evening),
      );
    }
    ctx.restore();
  }
  for (const at of coracles(g, sea, look.still)) {
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(time * 4);
    ctx.scale(px, px);
    ctx.lineWidth = 2;
    ctx.fillStyle = c.hide;
    ctx.strokeStyle = c.paint;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.stroke(new Path2D("M-10 -9L11 9M-4 1L0 -4 5 0"));
    ctx.restore();
  }
}
