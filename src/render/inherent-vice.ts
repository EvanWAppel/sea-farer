import { ALIBI, places, rules as r, SEA } from "../content/seas/inherent-vice-words";
import { TAU } from "../sim/geometry";
import { perksOf } from "../sim/sea-memory";
import { offset, tail } from "../sim/seas/inherent-vice-water";
import { inView } from "./camera";
import type { ChartArt, Scene } from "./chart";
import { lettering, look } from "./ink";

type Pen = CanvasRenderingContext2D;
function boat(ctx: Pen, fishing: boolean) {
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.quadraticCurveTo(12, 14, -21, 9);
  ctx.lineTo(-21, -9);
  ctx.quadraticCurveTo(12, -14, 27, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-11, -5, 11, 10);
  if (fishing) {
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(-29, -27);
    ctx.lineTo(-29, -14);
    ctx.stroke();
  }
}

// A strip of water that never ripples. Draw after the flow, before any lettering.
function horizon(ctx: Pen, hole: unknown, px: number) {
  const { width, depth } = r.canvas;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-width / 2, -depth / 2, width, depth);
  if (typeof hole === "number") {
    ctx.moveTo(hole - 33, 16);
    ctx.lineTo(hole - 25, 34);
    ctx.lineTo(hole + 21, 34);
    ctx.lineTo(hole + 37, 16);
    ctx.lineTo(hole + 6, 16);
    ctx.lineTo(hole + 3, -36);
    ctx.lineTo(hole - 23, 6);
    ctx.lineTo(hole - 3, 6);
    ctx.lineTo(hole - 3, 16);
    ctx.closePath();
  }
  ctx.clip("evenodd");
  ctx.fillStyle = "#efac52";
  ctx.fillRect(-width / 2, -depth / 2, width, depth);
  ctx.fillStyle = "#baccad";
  ctx.fillRect(-width / 2, -depth / 4, width, depth);
  ctx.strokeStyle = "#fff5c4";
  ctx.lineWidth = px;
  ctx.beginPath();
  ctx.moveTo(-width / 2, -depth / 4);
  ctx.lineTo(width / 2, -depth / 4);
  ctx.stroke();
  ctx.restore();
}

export function drawVice(ctx: Pen, art: ChartArt, { game, camera }: Scene, time: number) {
  const plate = art.plates.find((s) => s.sea.name === SEA);
  if (!plate || !inView(camera, plate.sea, plate.radius) || camera.zoom < r.detail) return;
  const px = 1 / camera.zoom;
  ctx.save();
  ctx.clip(plate.path);
  const at = offset(plate.sea, r.canvas);
  ctx.save();
  ctx.translate(at.x, at.y);
  horizon(ctx, game.seas[SEA]?.facts.hole, px);
  ctx.restore();

  const c = r.circle,
    centre = offset(plate.sea, c);
  ctx.strokeStyle = "#ad5c1a";
  ctx.fillStyle = "#f4d16e";
  ctx.lineWidth = 2 * px;
  for (let i = 0; i < c.lanes; i++) {
    ctx.save();
    ctx.translate(centre.x, centre.y);
    ctx.rotate((TAU * i) / c.lanes);
    ctx.beginPath();
    ctx.arc(0, 0, c.radius, c.gap, TAU / c.lanes - c.gap);
    ctx.lineTo(
      c.radius * Math.cos(TAU / c.lanes - c.gap) - 35,
      c.radius * Math.sin(TAU / c.lanes - c.gap),
    );
    ctx.stroke();
    ctx.rotate((TAU * time) / c.seconds);
    ctx.translate(c.radius, 0);
    ctx.rotate(Math.PI / 2);
    boat(ctx, false);
    ctx.restore();
  }
  const grey = tail(game);
  if (grey) {
    ctx.save();
    ctx.translate(grey.x, grey.y);
    ctx.rotate(grey.heading);
    ctx.fillStyle = "#89928d";
    ctx.strokeStyle = "#353534";
    boat(ctx, grey.fishing);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(camera.x - (camera.width * px) / 2, camera.y - (camera.height * px) / 2);
  ctx.scale(px, px);
  ctx.fillStyle = "#512909";
  ctx.globalAlpha = r.blinds.alpha;
  for (let y = 0; y < camera.height; y += r.blinds.gap) {
    ctx.fillRect(0, y, camera.width, r.blinds.shade);
    ctx.fillRect(0, y + r.blinds.shade + 2, camera.width, 1);
  }
  ctx.restore();
  if (perksOf(game).some((p) => p.name === "Believer")) {
    const town = game.world.islands.find((i) => i.region === plate.sea.id && i.name === ALIBI);
    if (town) {
      ctx.translate(town.x, town.y + town.reach + 48 * look.text * px);
      ctx.scale(px, px);
      ctx.font = lettering(13, "bold");
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#ffde84";
      ctx.strokeText(places.hq, 0, 0);
      ctx.fillStyle = "#36210e";
      ctx.fillText(places.hq, 0, 0);
    }
  }
  ctx.restore();
}
