import { FORM as C, ICE, SEA } from "../content/seas/kopekiya";
import { LABEL, VIEW } from "../content/view";
import { TAU } from "../sim/geometry";
import { barefoot, ice, visiting } from "../sim/seas/kopekiya-water";
import type { Game } from "../sim/state";
import { type Camera, inView } from "./camera";
import type { ChartArt } from "./chart";
import { lettering, look } from "./ink";

type Pen = CanvasRenderingContext2D;
export function drawForm(ctx: Pen, game: Game, art: ChartArt, cam: Camera, time: number) {
  const form = art.plates.find((p) => p.sea.name === SEA);
  if (!form || !inView(cam, form.sea, form.radius) || cam.zoom < VIEW.zoom.islands) return;
  const { sea, path } = form;
  const warm = game.seas[SEA]?.facts.forged;
  const px = 1 / cam.zoom;
  ctx.save();
  ctx.clip(path);
  for (const i of game.world.islands) {
    if (i.region !== sea.id || !inView(cam, i, i.reach)) continue;
    if (!visiting(game, i.id)) {
      ctx.fillStyle = C.black;
      const width = Math.max(C.bar * px, i.reach);
      const height = C.depth * px * look.text;
      ctx.fillRect(i.x - width / 2, i.y - height / 2, width, height);
      continue;
    }
    if (cam.zoom < VIEW.zoom.regions) continue;
    ctx.save();
    ctx.translate(i.x, i.y);
    const size = Math.min(C.tower, i.reach / 3);
    ctx.scale(size, size);
    const top = i.name === "Blankograd" ? -3 : -1.5;
    ctx.fillStyle = C.shadow;
    ctx.fillRect(-1, -1, 2, 1.8);
    ctx.fillStyle = C.concrete;
    ctx.fillRect(-0.7, top, 1.2, 0.8 - top);
    ctx.fillStyle = warm ? C.warm : C.shadow;
    for (let row = top + 0.15; row < 0.7; row += 0.32) {
      for (let col = -0.58; col < 0.5; col += 0.36) ctx.fillRect(col, row, 0.22, 0.15);
    }
    ctx.fillStyle = C.snow;
    ctx.fillRect(-0.76, top, 1.32, warm ? 0.03 : 0.13);
    ctx.restore();
  }
  if (!warm && cam.zoom >= VIEW.zoom.regions) {
    ctx.fillStyle = C.snow;
    const h = cam.height * px,
      w = cam.width * px;
    for (let n = 0; n < C.flakes; n++) {
      const x = cam.x - w / 2 + ((n * Math.SQRT2) % 1) * w;
      const y = cam.y - h / 2 + ((((n * Math.sqrt(3)) % 1) * h + time * C.fall) % h);
      ctx.fillRect(x, y, 2 * px, 2 * px);
    }
  }
  ctx.strokeStyle = C.edge;
  ctx.fillStyle = C.snow;
  ctx.lineWidth = 2 * px;
  for (const { x, y } of ice(game, sea)) {
    if (!inView(cam, { x, y }, ICE.radius)) continue;
    ctx.beginPath();
    for (let n = 0; n < 7; n++) {
      const a = (n * TAU) / 7;
      const r = ICE.radius * (n % 2 ? 0.81 : 1);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (barefoot(game) && cam.zoom >= VIEW.zoom.regions) {
    ctx.save();
    ctx.translate(game.ship.x, game.ship.y);
    ctx.scale(px, px);
    ctx.fillStyle = C.shadow;
    for (const side of [-1, 1]) {
      const x = side * 4,
        y = side * 2 + 31;
      ctx.beginPath();
      ctx.ellipse(x, y, 2.5, 5, 0, 0, TAU);
      ctx.fill();
      for (let n = 0; n < 4; n++) ctx.fillRect(x - 3 + n * 2, y - 8, 1.5, 2);
    }
    ctx.restore();
  }
  ctx.restore();
}
export function formName(ctx: Pen, g: Game, text: string, x: number, y: number, region: number) {
  if (g.world.regions[region]?.name !== SEA) return false;
  const shore = g.world.islands.find((i) => i.region === region && i.name === text);
  if (shore && !visiting(g, shore.id)) return true;
  ctx.save();
  ctx.font = lettering(shore ? LABEL.island : LABEL.size, "bold", C.font);
  ctx.lineWidth = 4;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = C.shadow;
  ctx.fillText(text, x, y);
  ctx.restore();
  return true;
}
