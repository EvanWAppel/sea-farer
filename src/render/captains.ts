import { VIEW } from "../content/view";
import { whereabouts } from "../sim/convoy";
import type { Vec } from "../sim/geometry";
import { calls } from "../sim/itinerary";
import type { Boat, Captain, Course, Game, Supply } from "../sim/state";
import type { Access } from "../sim/waterway";
import { accessOf } from "../sim/waterway";
import { type Camera, inView, toScreen } from "./camera";
import { label } from "./holdings";
import { GLOW, INK, PAPER, RED } from "./ink";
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
function spotsOf(game: Game, camera: Camera, boats: readonly Boat[], whole: boolean): Spot[] {
  const met = new Set(boats.map((b) => b.captain));
  const berthed = new Map<number, number>();
  return game.captains.flatMap((captain) => {
    if (met.has(captain.id)) return [];
    const { leg, island } = captain;
    const at = whereabouts(game, captain);
    // A plotted destination may be in view even after the captain has sailed out of it.
    if (!captain.course && !inView(camera, at, 60 / camera.zoom)) return [];
    const { x, y } = toScreen(camera, at);
    if (leg || captain.course) return [{ captain, x, y }];
    const rank = berthed.get(island) ?? 0;
    berthed.set(island, rank + 1);
    return [{ captain, x, y: y + (whole ? BELOW * SMALL : BELOW + rank * APART) }];
  });
}

/** On the whole chart there is no room for a row, so whoever shares a harbour shares a mark and a number. */
function drawSmall(ctx: CanvasRenderingContext2D, spots: readonly Spot[]): void {
  const berthed = new Map<number, Spot[]>();
  for (const spot of spots) {
    const { leg, island } = spot.captain;
    if (leg || spot.captain.course) drawMark(ctx, spot.x, spot.y, SMALL);
    else berthed.set(island, [...(berthed.get(island) ?? []), spot]);
  }
  for (const [{ x, y }, ...rest] of berthed.values() as Iterable<[Spot, ...Spot[]]>) {
    drawMark(ctx, x, y, SMALL);
    if (rest.length > 0) label(ctx, String(rest.length + 1), x + 11, y + 5);
  }
}

/** Each adjacent pair including the homeward leg, counted just once on a two-port run. */
function legs(order: Supply) {
  const ports = calls(order);
  const pairs = ports.map((port, i) => {
    const other = ports[(i + 1) % ports.length] as number;
    return { from: Math.min(port, other), to: Math.max(port, other) };
  });
  return pairs.length === 2 ? pairs.slice(0, 1) : pairs;
}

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
  for (const { id, leg, island, order, course, ship } of game.captains) {
    // An escort who is in sight is only ever on the way to the player.
    if (!leg || course || (order?.kind === "escort" && met.has(id))) continue;
    const points = courseOf(game, { ...leg, to: island }, accessOf(ship)).map((at) =>
      toScreen(camera, at),
    );
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    // The line of a supply run is there already, on the whole chart, and dashes take long to draw.
    const drawn =
      whole &&
      order?.kind === "supply" &&
      legs(order).some(
        ({ from, to }) => from === Math.min(leg.from, island) && to === Math.max(leg.from, island),
      );
    if (!drawn) {
      ctx.setLineDash(DASHES);
      ctx.beginPath();
      for (const { x, y } of points) ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawHead(ctx, points.at(-2) as Vec, points.at(-1) as Vec);
  }
  const spots = spotsOf(game, camera, boats, whole);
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
  for (const { captain, x, y } of spotsOf(game, camera, boats, false))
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
  const runs = new Map<string, { from: number; to: number; draft: Access }>();
  for (const { order, ship } of game.captains)
    if (order?.kind === "supply") {
      const draft = accessOf(ship);
      for (const leg of legs(order))
        runs.set([leg.from, leg.to, JSON.stringify(draft)].join(" "), { ...leg, draft });
    }
  if (runs.size === 0) return;
  ctx.strokeStyle = RED;
  ctx.lineCap = "butt";
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  for (const run of runs.values()) {
    const points = courseOf({ world, tick: 0 }, { ...run, left: 0, lands: 1 }, run.draft).map(
      (at) => toScreen(camera, at),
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

/** The ship under the pointer must be the one on the paper, even partway through a tick. */
export function shipMarks(
  game: Game,
  camera: Camera,
  ship: Vec,
  boats: readonly Boat[],
  shown: Vec = ship,
) {
  const marks: (Vec & {
    id: number | null;
    position: Vec;
    pin: Vec | undefined;
    course: Course | undefined;
  })[] = [];
  const add = (
    id: number | null,
    position: Vec,
    course: Course | undefined,
    spot = toScreen(camera, position),
  ) => {
    const pin = id === null && shown !== ship ? toScreen(camera, ship) : undefined;
    marks.push({ x: spot.x, y: spot.y, id, position, course, pin });
  };
  add(null, ship, game.course, toScreen(camera, shown));
  for (const boat of boats) {
    if (boat.captain === undefined) continue;
    const captain = game.captains.find((c) => c.id === boat.captain);
    if (captain) add(captain.id, boat.ship, captain.course);
  }
  for (const spot of spotsOf(game, camera, boats, camera.zoom < VIEW.zoom.regions)) {
    const { captain } = spot;
    add(captain.id, whereabouts(game, captain), captain.course, spot);
  }
  return marks;
}

/** A compass divider's dotted line marks a destination. A ring singles out the ship taking orders. */
export function drawCourses(
  ctx: CanvasRenderingContext2D,
  game: Game,
  camera: Camera,
  ship: Vec,
  boats: readonly Boat[],
  selected: number | null | undefined,
  shown?: Vec,
) {
  if (selected === undefined && !game.course && !game.captains.some((c) => c.course)) return;
  ctx.save();
  for (const { id, x, y, course, pin } of shipMarks(game, camera, ship, boats, shown)) {
    const chosen = id === selected;
    if (!chosen && !course) continue;
    ctx.globalAlpha = chosen ? 1 : 0.75;
    if (course && !course.arrived) {
      const target = toScreen(camera, course);
      // Keep the thin crosshairs on whole pixels.
      target.x = Math.round(target.x);
      target.y = Math.round(target.y);
      ctx.beginPath();
      ctx.moveTo(pin?.x ?? x, pin?.y ?? y);
      ctx.lineTo(target.x, target.y);
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = GLOW;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(target.x, target.y, 7, 0, 2 * Math.PI);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.moveTo(target.x - 11, target.y);
      ctx.lineTo(target.x + 11, target.y);
      ctx.moveTo(target.x, target.y - 11);
      ctx.lineTo(target.x, target.y + 11);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, chosen ? 20 : 16, 0, 2 * Math.PI);
    ctx.lineWidth = 4;
    ctx.strokeStyle = PAPER;
    ctx.stroke();
    ctx.strokeStyle = chosen ? GLOW : INK;
    ctx.lineWidth = 2;
    if (!chosen) ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}
