import { map as m, rules, SEA } from "../content/seas/neighbours";
import { locals } from "../content/seas/neighbours-words";
import { type Game, ticksIn } from "../sim/state";
import type { Region } from "../sim/world";
import { type Camera, inView } from "./camera";

function bunting(game: Game) {
  const start = game.seas[SEA]?.facts.holiday;
  return typeof start === "number" && (game.tick - start) % ticksIn(rules.year) < ticksIn(1);
}
export function quarterKey(game: Game) {
  return [game.seas[SEA]?.facts.end, bunting(game)].join();
}

/** Within the plate's clip. Keep the seams uneven even after the quarters are pinned. */
export function quarters(
  ctx: CanvasRenderingContext2D,
  game: Game,
  sea: Region,
  radius: number,
  camera: Camera,
) {
  const f = game.seas[SEA]?.facts;
  const px = 1 / camera.zoom;
  ctx.save();
  ctx.translate(sea.x, sea.y);
  ctx.globalAlpha = m.grain;
  for (const [i, ink] of m.inks.entries()) {
    const x = i % 2 ? 1 : -1,
      y = i < 2 ? -1 : 1;
    ctx.fillStyle = ink;
    ctx.fillRect(x * m.offset, y * m.offset, x * radius, y * radius);
  }
  const edges = new Path2D();
  for (const axis of [0, 1]) {
    for (const side of [-1, 1]) {
      for (let n = -Math.ceil(radius / m.tooth); n <= Math.ceil(radius / m.tooth); n++) {
        const along = n * m.tooth;
        const off =
          m.offset * (side + Math.sin(3 * n + axis) * 0.8 + Math.cos(n * 7 + side) * 0.35);
        const x = axis ? off : along,
          y = axis ? along : off;
        if (n === -Math.ceil(radius / m.tooth)) edges.moveTo(x, y);
        else edges.lineTo(x, y);
      }
    }
  }
  ctx.globalAlpha = 0.66;
  ctx.strokeStyle = m.edge;
  ctx.lineWidth = 4 * px;
  ctx.stroke(edges);
  ctx.strokeStyle = m.seam;
  ctx.lineWidth = 1.2 * px;
  ctx.stroke(edges);
  for (const sign of [-1, 1]) {
    for (const other of [-1, 1]) {
      ctx.save();
      if (f?.end === "share") {
        ctx.translate(sign * m.corner, other * m.offset);
        ctx.rotate(sign * 0.3);
        ctx.strokeStyle = m.seam;
        ctx.lineWidth = 2 * px;
        ctx.beginPath();
        ctx.moveTo(0, -50);
        ctx.lineTo(0, 50);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -50, 16, 0, Math.PI * 2);
        ctx.fillStyle = m.pin;
        ctx.fill();
        ctx.stroke();
      } else if (f?.end === "job") {
        ctx.translate(sign * m.corner, other * m.corner);
        ctx.scale(6, 6);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = m.scribble;
        ctx.stroke(new Path2D(m.face));
      }
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  for (const [x, y] of rules.rocks) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rules.rockRadius, rules.rockRadius);
    ctx.fillStyle = m.rock;
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = (px * 2) / rules.rockRadius;
    const shape = new Path2D(m.crag);
    ctx.fill(shape);
    ctx.stroke(shape);
    ctx.restore();
  }
  if (bunting(game)) {
    for (let n = -6; n <= 6; n++) {
      ctx.fillStyle = n % 2 ? m.pin : m.edge;
      ctx.beginPath();
      ctx.moveTo(n * 70, 0);
      ctx.lineTo(n * 70 + 68, 0);
      ctx.lineTo(n * 70 + 34, 65);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Little scenes at the water's edge, under the chart lettering. */
export function drawQuays(ctx: CanvasRenderingContext2D, game: Game, camera: Camera) {
  if (camera.zoom < m.quayZoom) return;
  const sea = game.world.regions.find((s) => s.name === SEA);
  if (!sea) return;
  const record = game.seas[SEA];
  const end = record?.facts.end;
  function round(x: number, y: number, r: number, ink: string) {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
  for (const i of game.world.islands) {
    if (i.region !== sea.id || !i.seen || !inView(camera, i, i.reach + 150)) continue;
    ctx.save();
    ctx.translate(i.x, i.y - i.reach);
    ctx.scale(1 / camera.zoom, 1 / camera.zoom);
    ctx.translate(0, -20);
    ctx.strokeStyle = m.seam;
    ctx.lineWidth = 1.25;
    if (i.name === locals[5].island) {
      for (const [n, ink] of m.inks.entries()) {
        ctx.save();
        ctx.rotate((n * Math.PI) / 2);
        round(0, -11, 6, ink);
        round(0, -16, 4, m.swaddle);
        ctx.beginPath();
        ctx.moveTo(-5, -13);
        ctx.lineTo(4, -8);
        ctx.stroke();
        ctx.restore();
      }
      round(0, 0, 4, m.toy);
    }
    if (
      i.name === locals[7].island &&
      record?.answers[i.id] !== undefined &&
      Math.floor(game.tick / ticksIn(1)) % m.benchDays === 0
    ) {
      ctx.save();
      ctx.strokeStyle = m.bench;
      ctx.lineWidth = 2;
      ctx.stroke(new Path2D("M-22 0H22M-17 0v8M17 0v8M-22 -6H22"));
      for (const side of [-1, 1]) {
        round(side * 9, -5, 5, side > 0 ? m.inks[0] : m.inks[2]);
        round(side * 9, -13, 4, m.edge);
      }
      ctx.fillStyle = m.edge;
      ctx.fill(new Path2D("M-5 -5H5L0 -10Z"));
      ctx.restore();
    }
    if (end) {
      ctx.translate(0, 32);
      for (const [n, ink] of m.inks.entries()) {
        const x = (n - 1.5) * 16;
        round(x, 0, 5, ink);
        round(x, -8, 4, m.edge);
        if (end === "job") {
          ctx.save();
          ctx.translate(x + 6, 0);
          ctx.fillStyle = m.edge;
          ctx.fillRect(-6, -24, 12, 9);
          ctx.strokeRect(-6, -24, 12, 9);
          ctx.stroke(new Path2D("M0 -15V0M-4 -22L4 -17M4 -22L-4 -17"));
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }
}
