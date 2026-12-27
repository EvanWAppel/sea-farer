import { ON_CHART } from "../content/empire-words";
import { TAU, type Vec } from "../sim/geometry";
import { controlled, landOf } from "../sim/regions";
import { isHungry } from "../sim/stability";
import { type Game, type Holding, ticksIn } from "../sim/state";
import { toScreen } from "./camera";
import type { Scene } from "./chart";
import { INK, PAPER, RED, SERIF } from "./ink";

/** The outline of each region, given its corners. */
export function realmArt(cells: readonly (readonly Vec[])[]): Path2D[] {
  return cells.map((corners) => {
    const path = new Path2D();
    for (const { x, y } of corners) path.lineTo(x, y);
    path.closePath();
    return path;
  });
}

/** The regions you control: washed in your colour, inside a solid line where others have dashes. */
export function drawRealm(
  ctx: CanvasRenderingContext2D,
  regions: readonly Path2D[],
  game: Game,
  px: number,
): void {
  const ours = controlled(game);
  regions.forEach((cell, id) => {
    if (!ours[id]) return;
    ctx.save();
    ctx.clip(cell);
    ctx.fillStyle = RED;
    ctx.globalAlpha = 0.09;
    ctx.fill(cell);
    // Clipped to the cell, so half of each line shows, inside its own border.
    ctx.strokeStyle = RED;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 18 * px;
    ctx.stroke(cell);
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 3.4 * px;
    ctx.stroke(cell);
    ctx.restore();
  });
}

/** What the chart says is wrong on an island: raiders on their way, or something less. */
function markOn(holding: Holding): "raid" | "trouble" | null {
  if (holding.raid) return "raid";
  return holding.stage !== "calm" || isHungry(holding) ? "trouble" : null;
}

/** Flags on the islands held, with whatever is wrong beside them. Names too, on the whole chart. */
export function drawHoldings(ctx: CanvasRenderingContext2D, scene: Scene, whole: boolean): void {
  const { camera, game, point } = scene;
  const placed = game.holdings.map((holding) => {
    const island = landOf(game, holding.island);
    return { holding, name: island.name, ...toScreen(camera, island) };
  });
  // Something aboard may want to go there too, and its flag flies the other way.
  const wanted = new Set(game.trades.map((t) => t.to));
  const size = whole ? 0.72 : 1;
  for (const { holding, x, y } of placed) {
    const mark = markOn(holding);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    drawPennant(ctx);
    ctx.translate(wanted.has(holding.island) ? 26 : 13, -13);
    if (mark === "trouble") drawTrouble(ctx);
    if (mark === "raid") drawRaid(ctx);
    ctx.restore();
  }
  // Words last, so that no flag is planted in one.
  for (const { holding, name, x, y } of placed) {
    if (!holding.raid) continue;
    const days = (holding.raid.lands - game.tick) / ticksIn(1);
    const level = y - 13 * size + 4;
    const text = whole ? ON_CHART.raidAt(name, days) : ON_CHART.raid(days);
    // On the whole chart the region's name is in its middle, so write away from that.
    if (whole && outward(game, holding) < 0) label(ctx, text, x - 16 * size, level, "right");
    else label(ctx, text, x + (wanted.has(holding.island) ? 39 : 26) * size, level);
  }
  if (!point) return;
  for (const { holding, name, x, y } of placed)
    if (point.islands.includes(holding.island)) {
      drawPointer(ctx, x, y, point.left);
      if (whole && !holding.raid) label(ctx, name, x + 25, y - 9);
    }
}

/** Swallow-tailed, and flown to the left, so it can't be taken for the flag at home. */
function drawPennant(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = RED;
  ctx.beginPath();
  for (const [dx, dy] of [
    [0, -20],
    [-14, -20],
    [-10, -15.5],
    [-14, -11],
    [0, -11],
  ] as const)
    ctx.lineTo(dx, dy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(-1, -21, 2, 21);
}

/** A paper triangle with a stroke and a dot in it. */
function drawTrouble(ctx: CanvasRenderingContext2D): void {
  ctx.lineJoin = "round";
  ctx.fillStyle = "#fbf4e0";
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(7.5, 6);
  ctx.lineTo(-7.5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = RED;
  ctx.fillRect(-0.9, -2.5, 1.8, 4.6);
  ctx.fillRect(-0.9, 3, 1.8, 1.8);
}

/** A solid red disc with two crossed blades. */
function drawRaid(ctx: CanvasRenderingContext2D): void {
  ctx.lineCap = "round";
  ctx.fillStyle = RED;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.8;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(5 * side, -5);
    ctx.lineTo(-4.5 * side, 4.5);
    ctx.moveTo(-5 * side, 1.6);
    ctx.lineTo(-1.6 * side, 5);
    ctx.stroke();
  }
}

/** Rings closing in on a place, over and over. */
function drawPointer(ctx: CanvasRenderingContext2D, x: number, y: number, left: number): void {
  ctx.strokeStyle = RED;
  for (const lag of [0, 0.5]) {
    const beat = 1 - ((left * 0.7 + lag) % 1);
    ctx.globalAlpha = 0.25 + beat * 0.75;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, 52 - beat * 28, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Which side of its region an island is on: less than nothing for the left. */
function outward(game: Game, { island }: Holding): number {
  const { x, region } = landOf(game, island);
  return x - (game.world.regions[region]?.x ?? 0);
}

function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  side: "left" | "right" = "left",
): void {
  ctx.font = `italic 700 13px ${SERIF}`;
  ctx.textAlign = side;
  ctx.lineJoin = "round";
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 4;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = RED;
  ctx.fillText(text, x, y);
}
