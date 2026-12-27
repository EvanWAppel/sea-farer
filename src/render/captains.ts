import type { Vec } from "../sim/geometry";
import { placeOf } from "../sim/powers";
import { landOf } from "../sim/regions";
import type { Boat, Captain, Game } from "../sim/state";
import { type Camera, inView, toScreen } from "./camera";
import { label } from "./holdings";
import { INK, PAPER, RED } from "./ink";
import { courseOf, drawHead } from "./powers";

/**
 * The player's captains: a small ship with the player's flag for a sail, where a power's fleet is a
 * round seal. They are drawn in screen pixels, over the land.
 */

/** Long and short, where a fleet's course has strokes of one length. */
const DASHES = [10, 4, 2, 4];
/** Marks that would lie on top of each other stand this far apart. */
const APART = 25;
/** How far below the middle of an island whoever is there is drawn, to be clear of its flag. */
const BELOW = 24;
/** On the whole chart they are smaller, as flags are. */
const SMALL = 0.72;

interface Spot extends Vec {
  captain: Captain;
}

/** Where each captain is drawn who isn't a boat in sight. Several in one harbour stand in a row. */
function spotsOf(game: Game, camera: Camera, boats: readonly Boat[]): Spot[] {
  const met = new Set(boats.map((b) => b.captain));
  const berthed = new Map<number, number>();
  return game.captains.flatMap((captain) => {
    if (met.has(captain.id)) return [];
    const { leg, island } = captain;
    const land = landOf(game, island);
    const at = leg ? placeOf(game, { ...leg, to: island }) : land;
    if (!inView(camera, at, 60 / camera.zoom)) return [];
    const { x, y } = toScreen(camera, at);
    if (leg) return [{ captain, x, y }];
    const rank = berthed.get(island) ?? 0;
    berthed.set(island, rank + 1);
    return [{ captain, x, y: y + BELOW + rank * APART }];
  });
}

/** On the whole chart there is no room for a row, so whoever shares a harbour shares a mark and a number. */
function drawSmall(ctx: CanvasRenderingContext2D, spots: readonly Spot[]): void {
  const berthed = new Map<number, Spot[]>();
  for (const spot of spots) {
    const { leg, island } = spot.captain;
    if (leg) drawMark(ctx, spot.x, spot.y, SMALL);
    else berthed.set(island, [...(berthed.get(island) ?? []), spot]);
  }
  for (const [{ x, y }, ...rest] of berthed.values() as Iterable<[Spot, ...Spot[]]>) {
    const at = y - BELOW * (1 - SMALL);
    drawMark(ctx, x, at, SMALL);
    if (rest.length > 0) label(ctx, String(rest.length + 1), x + 11, at + 5);
  }
}

const isEnd = ({ from, to }: { from: number; to: number }, island: number): boolean =>
  island === from || island === to;

/** Their courses, and where on them they are. */
export function drawCaptains(
  ctx: CanvasRenderingContext2D,
  game: Game,
  camera: Camera,
  boats: readonly Boat[],
  whole: boolean,
): void {
  if (game.captains.length === 0) return;
  const met = new Set(boats.map((b) => b.captain));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const { id, leg, island, order } of game.captains) {
    // An escort who is in sight is only ever on the way to the player.
    if (!leg || (order?.kind === "escort" && met.has(id))) continue;
    const points = courseOf(game, { ...leg, to: island }).map((at) => toScreen(camera, at));
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    // The line of a supply run is there already, on the whole chart, and dashes take long to draw.
    const drawn =
      whole && order?.kind === "supply" && isEnd(order, leg.from) && isEnd(order, island);
    if (!drawn) {
      ctx.setLineDash(DASHES);
      ctx.beginPath();
      for (const { x, y } of points) ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawHead(ctx, points.at(-2) as Vec, points.at(-1) as Vec);
  }
  const spots = spotsOf(game, camera, boats);
  if (whole) drawSmall(ctx, spots);
  else for (const { x, y } of spots) drawMark(ctx, x, y, 1);
}

/** Whose each mark is, close enough in for there to be room. Over everything else, as there are never many. */
export function drawCaptainNames(
  ctx: CanvasRenderingContext2D,
  game: Game,
  camera: Camera,
  boats: readonly Boat[],
): void {
  for (const { captain, x, y } of spotsOf(game, camera, boats))
    label(ctx, captain.name, x + 14, y + 6);
}

const HULL: readonly Vec[] = [
  { x: -10, y: 4 },
  { x: 10, y: 4 },
  { x: 6, y: 10 },
  { x: -6, y: 10 },
];
/** The player's flag, flown the way it is over an island. */
const SAIL: readonly Vec[] = [
  { x: 1, y: -11 },
  { x: 11, y: -11 },
  { x: 7.5, y: -5 },
  { x: 11, y: 1 },
  { x: 1, y: 1 },
];

function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  for (const [corners, fill] of [
    [HULL, INK],
    [SAIL, RED],
  ] as const) {
    ctx.beginPath();
    for (const p of corners) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    // An edge of paper, so that it stands out from the land and from the lines under it.
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.fillRect(-1, -12, 2, 17);
  ctx.restore();
}

/** Half the length of a stroke across a route. */
const RUNG = 3.5;

/** Every supply run as a line between its two ends, crossed all the way along like a ladder. One for each pair. */
export function drawRoutes(ctx: CanvasRenderingContext2D, game: Game, camera: Camera): void {
  const { world } = game;
  const runs = new Map<string, { from: number; to: number }>();
  for (const { order } of game.captains)
    if (order?.kind === "supply") {
      const [a, b] = [Math.min(order.from, order.to), Math.max(order.from, order.to)];
      runs.set(`${a} ${b}`, { from: a, to: b });
    }
  if (runs.size === 0) return;
  ctx.strokeStyle = RED;
  ctx.lineCap = "butt";
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  for (const run of runs.values()) {
    const points = courseOf({ world, tick: 0 }, { ...run, left: 0, lands: 1 }).map((at) =>
      toScreen(camera, at),
    );
    points.forEach((p, i) => {
      const last = points[i - 1];
      if (!last) return;
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      if (i % 2 === 0) return;
      const angle = Math.atan2(p.y - last.y, p.x - last.x) + Math.PI / 2;
      const [dx, dy] = [Math.cos(angle) * RUNG, Math.sin(angle) * RUNG];
      const [mx, my] = [(p.x + last.x) / 2, (p.y + last.y) / 2];
      ctx.moveTo(mx - dx, my - dy);
      ctx.lineTo(mx + dx, my + dy);
    });
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}
