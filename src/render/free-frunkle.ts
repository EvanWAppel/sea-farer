import { FRUNKLE } from "../content/seas/free-frunkle";
import { graffiti } from "../sim/seas/free-frunkle";
import type { Game } from "../sim/state";
import type { Island } from "../sim/world";

export function drawBrick(ctx: CanvasRenderingContext2D, g: Game, i: Island, px: number) {
  if (!i.seen || i.name !== "Tell Ushmu") return;
  const { ink, clay, width, height, offset } = FRUNKLE.brick;
  ctx.save();
  ctx.translate(i.x, i.y);
  ctx.scale(px, px);
  ctx.translate(0, -offset);
  ctx.fillStyle = clay;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1;
  ctx.fillRect(-width / 2, -height / 2, width, height);
  ctx.strokeRect(-width / 2, -height / 2, width, height);
  ctx.fillStyle = ink;
  for (let x = -width / 2 + 4; x < width / 2; x += 7) {
    ctx.beginPath();
    ctx.moveTo(x, -13);
    ctx.lineTo(x + 5, -13);
    ctx.lineTo(x + 2, -8);
    ctx.fill();
  }
  ctx.font = "bold 10px serif";
  ctx.textAlign = "center";
  for (const [n, text] of graffiti(g).entries()) ctx.fillText(text, 0, 1 + n * 11, width - 6);
  ctx.restore();
}
