import { TRADE } from "../content/network";
import { VIEW } from "../content/view";
import { tradeBoat } from "../sim/network";
import type { Game } from "../sim/state";
import { islandById } from "../sim/world";
import { type Camera, toScreen } from "./camera";
import { PAPER, SEA_INK } from "./ink";

/** One path under the names. Keep every link even when the boats would crowd out the flags. */
export function drawNetwork(ctx: CanvasRenderingContext2D, game: Game, camera: Camera) {
  if (!game.holdings.length) return;
  ctx.save();
  ctx.beginPath();
  const boats = [];
  for (const h of game.holdings) {
    if (h.link === null) continue;
    const a = toScreen(camera, islandById(game.world, h.island));
    const b = toScreen(camera, islandById(game.world, h.link));
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    if (camera.zoom >= VIEW.zoom.islands && Math.hypot(b.x - a.x, b.y - a.y) >= TRADE.minSpan)
      boats.push(h);
  }
  ctx.globalAlpha = TRADE.opacity;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = TRADE.under;
  ctx.stroke();
  ctx.strokeStyle = SEA_INK;
  ctx.lineWidth = TRADE.width;
  ctx.stroke();
  ctx.fillStyle = SEA_INK;
  ctx.strokeStyle = PAPER;
  const r = TRADE.size;
  for (const h of boats) {
    const boat = tradeBoat(game, h);
    if (!boat) continue;
    const at = toScreen(camera, boat);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(boat.angle);
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(-r, -r / 2);
    ctx.lineTo(-r, r / 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
