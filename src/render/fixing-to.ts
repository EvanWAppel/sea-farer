import { cloth as C, OURS, rules, SEA } from "../content/seas/fixing-to-words";
import { TAU } from "../sim/geometry";
import { dresser } from "../sim/seas/fixing-to-water";
import { inView } from "./camera";
import type { Scene } from "./chart";
import type { platesOf } from "./clay";
import { scatter } from "./scatter";

type Pen = CanvasRenderingContext2D;
function porch(ctx: Pen, ours: boolean, flags: boolean) {
  ctx.fillStyle = C.porch;
  ctx.fillRect(-1, -0.45, 2, 0.9);
  ctx.strokeStyle = C.rail;
  ctx.lineWidth = 0.045;
  ctx.strokeRect(-1, -0.45, 2, 0.9);
  for (let i = -4; i < 5; i++) ctx.strokeRect(i / 5, -0.45, 0, 0.9);
  if (ours && flags) {
    for (const x of [-0.8, -0.25, 0.45]) {
      ctx.fillStyle = C.rail;
      ctx.fillRect(x, -1, 0.04, 0.7);
      ctx.fillRect(x, -1, 0.45, 0.33);
      ctx.fillStyle = C.thread;
      ctx.fillRect(x + 0.08, -0.84, 0.3, 0.1);
      ctx.fillRect(x + 0.1, -0.95, 0.02, 0.14);
      ctx.fillRect(x + 0.1, -0.95, 0.12, 0.07);
    }
  } else if (!ours) {
    ctx.lineWidth = 0.085;
    ctx.beginPath();
    ctx.arc(0, -0.55, 0.85, 0.9, 2.2);
    ctx.moveTo(-0.32, 0.2);
    ctx.lineTo(-0.45, -0.8);
    ctx.moveTo(-0.35, -0.12);
    ctx.lineTo(0.26, -0.12);
    ctx.lineTo(0.34, 0.2);
    ctx.stroke();
  }
}

/** Clipped under the labels. Fireflies stay fixed even as the camera pans. */
export function quilt(
  ctx: Pen,
  plates: ReturnType<typeof platesOf>,
  { camera, game, wake }: Scene,
) {
  const plate = plates.find((p) => p.sea.name === SEA);
  if (!plate || !inView(camera, plate.sea, plate.radius)) return;
  const px = 1 / camera.zoom;
  const w = (camera.width * px) / 2,
    h = (camera.height * px) / 2;
  const f = game.seas[SEA]?.facts;
  ctx.save();
  ctx.clip(plate.path);
  const unit = Math.max(C.width, px * 48);
  ctx.globalAlpha = 0.19;
  for (let x = Math.floor((camera.x - w) / unit); x * unit < camera.x + w; x++) {
    for (let y = Math.floor((camera.y - h) / unit); y * unit < camera.y + h; y++) {
      ctx.fillStyle = C.blues[Math.floor(scatter(x, y, 1) * C.blues.length)] ?? C.ink;
      ctx.fillRect(x * unit, y * unit, unit, unit);
    }
  }
  ctx.globalAlpha = 0.82;
  ctx.strokeStyle = C.thread;
  ctx.lineWidth = px;
  ctx.setLineDash([C.stitch * px, C.stitch * px * 0.6]);
  for (const i of game.world.islands) {
    if (i.region !== plate.sea.id) continue;
    const ours = i.name === OURS;
    ctx.beginPath();
    for (const [n, r] of i.coast.entries()) {
      const a = (TAU * n) / i.coast.length;
      const x = i.x + r * Math.cos(a),
        y = i.y + r * Math.sin(a);
      if (n) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([]);
    ctx.translate(i.x, i.y);
    ctx.scale(i.reach / 2, i.reach / 2);
    porch(ctx, ours, f?.end !== "corrected");
    ctx.restore();
    if (!ours) continue;
    const at = dresser(i);
    ctx.fillStyle = C.rail;
    ctx.fillRect(at.x - 40, at.y - 25, 80, 50);
    ctx.strokeRect(at.x - 40, at.y - 25, 80, 50);
    if (f?.fire) {
      ctx.beginPath();
      ctx.arc(Number(f.x), Number(f.y), rules.blast, 0, TAU);
      ctx.stroke();
    }
    if (typeof f?.angle === "number") {
      ctx.beginPath();
      ctx.arc(i.x, i.y, i.reach + rules.slack, 0, TAU);
      ctx.stroke();
    }
    for (let n = 0; n < Math.min(Number(f?.patches ?? 0), C.limit); n++) {
      const a = n * 2.4,
        r = i.reach + C.patch * Math.sqrt(n + 1);
      ctx.save();
      ctx.translate(i.x + r * Math.cos(a), i.y + r * Math.sin(a));
      ctx.rotate(a);
      ctx.fillStyle = C.prints[n % C.prints.length] ?? C.porch;
      ctx.fillRect(0, 0, C.patch, C.patch);
      ctx.strokeRect(0, 0, C.patch, C.patch);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(C.patch, C.patch);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.fillStyle = C.fly;
  ctx.globalAlpha = 1;
  const gap = Math.max(C.spacing, px * 42);
  for (let x = Math.floor((camera.x - w) / gap); x * gap < camera.x + w; x++) {
    for (let y = Math.floor((camera.y - h) / gap); y * gap < camera.y + h; y++) {
      ctx.beginPath();
      ctx.arc((x + scatter(x, y, 2)) * gap, (y + scatter(x, y, 3)) * gap, px * C.glow, 0, TAU);
      ctx.fill();
    }
  }
  ctx.lineWidth = 2 * px;
  ctx.beginPath();
  for (const [n, p] of wake.entries()) {
    if (n) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.restore();
}
