import { HUB_MARK } from "../content/hub-words";
import { ISLANDS } from "../content/tuning";
import { TAU } from "../sim/geometry";
import { hubIsland } from "../sim/hub";
import type { Game } from "../sim/state";
import { type Camera, toScreen } from "./camera";
import { forShow, GLOW, lettering, PAPER } from "./ink";

/** Around the island in the middle on the whole chart, from when it opens until it is settled. */
export function drawHubMark(
  ctx: CanvasRenderingContext2D,
  game: Game,
  camera: Camera,
  time: number,
): void {
  const { stage } = game.hub;
  if (stage !== "open" && stage !== "asking") return;
  const { x, y } = toScreen(camera, hubIsland(game));
  const inner = Math.max(12, ISLANDS.hubSize * camera.zoom) + 7;
  const ring = (r: number, colour: string, width: number, strength: number) => {
    ctx.globalAlpha = strength;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
  };
  ring(inner, PAPER, 6, 0.9);
  ring(inner, GLOW, 2.5, 1);
  const beat = (forShow(time) * 0.4 + 0.35) % 1;
  ring(inner + beat * 18, GLOW, 2, 0.8 * (1 - beat));
  ctx.globalAlpha = 1;
  ctx.font = lettering(15, "italic 700");
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 4;
  ctx.fillStyle = GLOW;
  ctx.strokeText(HUB_MARK, x, y + 5);
  ctx.fillText(HUB_MARK, x, y + 5);
}
