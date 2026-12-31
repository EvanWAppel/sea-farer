import { BIRCH } from "../content/contacts";
import { LOG_DRIFT as D } from "../content/drawing";
import { TAU } from "../sim/geometry";
import { coastRadius, type Island } from "../sim/world";
import { FOAM, SEA_INK } from "./ink";
import { scatter } from "./scatter";

function fromMouth(ctx: CanvasRenderingContext2D, island: Island, angle: number) {
  const r = coastRadius(island, angle);
  ctx.save();
  ctx.translate(island.x, island.y);
  ctx.rotate(angle);
  ctx.translate(r, 0);
  return r;
}

export function drawRivers(ctx: CanvasRenderingContext2D, island: Island) {
  if (!island.seen || island.name !== BIRCH) return;
  for (const angle of D.mouths) {
    const r = fromMouth(ctx, island, angle);
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, 0);
    ctx.bezierCurveTo(-r * 0.5, -r * 0.32, -r * 0.36, r * 0.22, 2, -5);
    ctx.lineTo(2, 5);
    ctx.bezierCurveTo(-r * 0.36, r * 0.27, -r * 0.5, -r * 0.29, -r * 0.78, 0);
    ctx.fillStyle = D.river;
    ctx.fill();
    ctx.strokeStyle = FOAM;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.quadraticCurveTo(3, -2, 12, 1);
    ctx.stroke();
    ctx.restore();
  }
}

function log(ctx: CanvasRenderingContext2D, length: number) {
  ctx.fillStyle = SEA_INK;
  ctx.beginPath();
  ctx.ellipse(0, 2, length + 2, 4, 0, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = D.shadow;
  ctx.fillStyle = D.bark;
  ctx.beginPath();
  ctx.roundRect(-length, -4, length * 2, 8, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = D.grain;
  ctx.fillRect(2 - length, -2, length * 1.35, 1.3);
  ctx.beginPath();
  ctx.ellipse(length - 2, 0, 2.6, 4, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = FOAM;
  ctx.beginPath();
  ctx.moveTo(-length - 4, 5);
  ctx.quadraticCurveTo(0, 8, length, 5);
  ctx.stroke();
}

/** Each piece follows its own eddy. Wrap while faded out beyond the mouth. */
export function drawDrift(ctx: CanvasRenderingContext2D, island: Island, time: number) {
  if (!island.seen || island.name !== BIRCH) return;
  for (const [index, angle] of D.mouths.entries()) {
    fromMouth(ctx, island, angle);
    for (let n = 0; n < D.logs; n++) {
      const t = (time / D.passage + (n + scatter(index, n, 15) * 0.55) / D.logs) % 1;
      const turn = TAU * scatter(index, n, 27) + time * 0.23;
      const spread = (scatter(index, n, 4) - 0.5) * 125;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 18, (1 - t) * 4);
      ctx.translate(t * D.reach, t * spread + Math.sin(turn) * t * 20);
      ctx.rotate(0.45 * Math.sin(turn) + t * spread * 0.017);
      log(ctx, 10 + scatter(index, n, 93) * 8);
      ctx.restore();
    }
    ctx.restore();
  }
}
