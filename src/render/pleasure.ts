import { engraving as e, rules, SEA } from "../content/seas/pleasure";
import { VIEW } from "../content/view";
import { pins } from "../sim/seas/pleasure";
import type { Game } from "../sim/state";
import type { Region } from "../sim/world";
import { type Camera, inView } from "./camera";
import { look } from "./ink";

/** Branch the two washes under the chart lettering, clipped to the sea's plate. */
export function veins(ctx: CanvasRenderingContext2D, sea: Region, radius: number, cam: Camera) {
  const px = 1 / cam.zoom;
  ctx.save();
  ctx.translate(sea.x, sea.y);
  const n = Math.ceil(radius / e.gap);
  const red = new Path2D(e.veins[0]),
    blue = new Path2D(e.veins[1]);
  ctx.lineWidth = e.width * px;
  ctx.fillStyle = e.ink;
  ctx.font = `${e.label.size * look.text * px}px serif`;
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = j * e.gap,
        y = i * e.gap;
      if (!inView(cam, { x: sea.x + x, y: sea.y + y }, e.gap)) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = e.wash;
      ctx.strokeStyle = e.red;
      ctx.stroke(red);
      ctx.strokeStyle = e.blue;
      ctx.stroke(blue);
      if (cam.zoom >= e.detail) {
        ctx.globalAlpha = e.label.opacity;
        const number = 1 + (((i + n) * (2 * n + 1) + j + n) % e.numbers);
        ctx.fillText(String(number), e.label.x, e.label.y);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawTender(ctx: CanvasRenderingContext2D, g: Game, cam: Camera) {
  if (cam.zoom < VIEW.zoom.islands) return;
  const sea = g.world.regions.find((r) => r.name === SEA);
  if (!sea || !inView(cam, sea, e.range)) return;
  ctx.save();
  const px = 1 / cam.zoom;
  ctx.strokeStyle = e.ink;
  ctx.lineWidth = e.outline * px;
  ctx.fillStyle = e.paper;
  const bone = new Path2D(e.bone);
  for (const p of pins(sea)) {
    if (
      cam.zoom >= VIEW.zoom.regions &&
      Math.abs(g.ship.y - p.y) < Math.abs(g.ship.x - p.x) * e.side
    )
      continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fill(bone);
    ctx.stroke(bone);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(sea.x + rules.buoy.x, sea.y + rules.buoy.y, e.buoy, 0, 2 * Math.PI);
  ctx.fillStyle = e.red;
  ctx.fill();
  ctx.stroke();
  const land = g.world.islands.find((i) => i.region === sea.id);
  if (land?.seen) {
    ctx.translate(land.x, land.y);
    const scale = land.reach / e.reach;
    ctx.scale(scale, scale);
    ctx.globalAlpha = e.tint;
    ctx.fill(new Path2D(e.organ));
    ctx.globalAlpha = 1;
    ctx.fillStyle = e.ink;
    ctx.fill(new Path2D(e.house));
    ctx.fillRect(...e.bench);
  }
  ctx.restore();
}
