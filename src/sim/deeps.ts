import { HULLS } from "../content/hulls";
import { type Depth, DISC, HULL, ROUGH, TICKS_PER_SECOND, TOO_DEEP } from "../content/tuning";
import { needsGuide, withoutGuide } from "./deep-passage";
import {
  type Crossing,
  canReach,
  crossingAt,
  depthAt,
  draftBetween,
  fitStart,
  isWithin,
  reachedFrom,
  shorePoint,
  shortAt,
  watersOf,
} from "./depths";
import { dist, polar, type Vec } from "./geometry";
import { onRim } from "./regions";
import type { Ship } from "./sailing";
import { type Game, type GameEvent, ticksIn } from "./state";
import { type Access, accessOf, bearingOf, fitness, highest } from "./waterway";
import { regionAt, type World } from "./world";

/** What water too deep for the player's ship does to it. Where that is, is in `depths.ts`. */

/** How deep the sea is where the player is. */
export const depthHere = ({ world, ship }: Game): Depth => depthAt(world, ship);

/** How many bands too deep the sea is for the player's ship, where it is or at some other place. */
export const tooDeepAt = ({ world, ship }: Game, at: Vec = ship): number =>
  shortAt(world, at, accessOf(ship));

/** Where the player sets out from, for somewhere else: nearest fit water if the ship has strayed out of its depth. */
const startOf = (game: Pick<Game, "world" | "ship">): Vec =>
  fitStart(game.world, game.ship, accessOf(game.ship));

/** Whether the player's ship can get to a place without going into water too deep for it. */
export const canGetTo = (game: Game | Pick<Game, "world" | "ship">, to: Vec): boolean =>
  (!("deep" in game) || !needsGuide(game, to)) &&
  canReach(game.world, startOf(game), to, accessOf(game.ship));

/** The least fitness that opens the way. Zero for a local trip or a passage governed by depth. */
export function crossingNeeded(world: Game["world"], from: Vec, to: Vec) {
  if (draftBetween(world, from, to) !== "deep") return 0;
  for (let n = 0; n <= highest; n++)
    if (canReach(world, from, to, { draft: "deep", fitness: n })) return n;
  return 0;
}
export const crossingTo = (game: Game, to: Vec) => crossingNeeded(game.world, startOf(game), to);

/** A bearing can cross into another gap without touching the intervening shelf.
 * If the previous departure isn't an end of this gap, take the end just passed.
 * The same fallback is used for ships already at sea in old saves. */
function shore(world: World, c: Crossing, ship: Ship, from: Vec) {
  const stop = watersOf(world).stops.get(c)?.shelf;
  if (stop && (ship.departure === stop.region || isWithin(stop, from.x, from.y))) return stop;
  if (ship.departure === c.from.region) return c.from;
  if (ship.departure === c.to.region) return c.to;
  return dist(from, c.start) <= dist(from, c.end) ? c.from : c.to;
}
function origin(world: World, ship: Ship, at: Vec) {
  const c = crossingAt(world, at);
  return c
    ? (world.regions[shore(world, c, ship, at).region] ?? regionAt(world, at))
    : regionAt(world, at);
}

/** On the same side of the disc all lesser crossings lead home. From the farthest
 * sea either side leads home. The two arcs otherwise meet only at Arcadia. */
function towardHome(world: World, ship: Ship, from: Vec, to: Vec, roughness: number) {
  const start = origin(world, ship, from);
  if (start.ring === "stopover" && onRim(start)) {
    const shelf = watersOf(world).shelves[start.id];
    if (shelf && isWithin(shelf, to.x, to.y)) return true;
    return start.x * to.x >= 0 && Math.abs(bearingOf(to)) < Math.abs(bearingOf(start));
  }
  return (
    start.ring === "rim" &&
    (start.difficulty === highest || (start.difficulty >= roughness && start.x * to.x >= 0))
  );
}
export function outcome(short: number, home: boolean) {
  return short <= 0 ? "fit" : short === 1 || home ? "battered" : "back";
}
export function forecast(world: World, ship: Ship, c: Crossing, at?: Vec) {
  const middle = at ?? { x: (c.start.x + c.end.x) / 2, y: (c.start.y + c.end.y) / 2 };
  return outcome(c.roughness - fitness(ship), towardHome(world, ship, ship, middle, c.roughness));
}

/** Passage for the pilot. A one-step shortfall opens the water but never changes
 * the actual rating used by handling, wear or the ocean. */
export function sailingAccess(world: World, ship: Ship, at: Vec = ship): Access {
  const access = accessOf(ship);
  if (typeof access === "string") return access;
  const start = origin(world, ship, at);
  const current = crossingAt(world, at);
  return {
    ...access,
    fitness: Math.min(
      highest,
      Math.max(access.fitness + 1, onRim(start) ? start.difficulty : 0, current?.roughness ?? 0),
    ),
  };
}
export function canPlot(world: World, ship: Ship, from: Vec, to: Vec) {
  const access = sailingAccess(world, ship, from);
  if (access === "ocean") return true;
  const end = regionAt(world, to);
  const gap = crossingAt(world, to);
  const n = gap?.roughness ?? end.difficulty;
  if ((gap || onRim(end)) && n > fitness(ship) + 1 && !towardHome(world, ship, from, to, n))
    return false;
  return canReach(world, fitStart(world, from, access), to, access);
}

/** The chart's pools are symmetric. Trim the opposite arm when only the
 * homeward voyage allows a ship this far out. */
export function reachableWaters(world: World, ship: Ship, from: Vec = ship) {
  const access = sailingAccess(world, ship, from);
  const reached = new Set(reachedFrom(world, from, access));
  if (typeof access !== "string" && access.fitness > fitness(ship) + 1) {
    for (const shelf of watersOf(world).shelves)
      if (reached.has(shelf) && !canPlot(world, ship, from, shelf)) reached.delete(shelf);
  }
  return reached;
}

export function crossingWear(ship: Ship, crossing: Crossing, from: Vec = ship, ticks = 1) {
  const short = Math.max(0, crossing.roughness - fitness(ship));
  const pace =
    ((ROUGH.usual * HULLS[ship.kind].speed) / HULLS.skiff.speed) * (ROUGH.speed[short] as number);
  // Count ground gained on either shore. Tacking across the line costs only time.
  const { start, end, length } = crossing;
  const along =
    (Math.abs((ship.x - from.x) * (end.x - start.x) + (ship.y - from.y) * (end.y - start.y)) *
      TICKS_PER_SECOND) /
    length;
  const rate = along * (1 - ROUGH.time) + pace * ROUGH.time * ticks;
  return (
    (((ROUGH.loss[short] as number) * rate) / length) * (ship.anchored ? TOO_DEEP.anchored : 1)
  );
}

/** Hull lost a second out there. What counts is the way across, so a faster ship loses more. */
export function wearOf({ kind, anchored }: Pick<Ship, "kind" | "anchored">, bands: number): number {
  const wears = (TOO_DEEP.wears[bands] as number) * (HULLS[kind].speed / HULLS.skiff.speed);
  return anchored ? wears * TOO_DEEP.anchored : wears;
}

/** Look just one warning interval down the current course, including narrow gaps between shelves. */
export function dangerAhead(game: Game): Vec | null {
  const { ship } = game;
  if (ship.anchored || ship.speed < TOO_DEEP.going) return null;
  const step = polar(ship.heading, (ship.speed * TOO_DEEP.warning) / TOO_DEEP.looks);
  for (let i = 1; i <= TOO_DEEP.looks; i++) {
    const at = { x: ship.x + step.x * i, y: ship.y + step.y * i };
    if (tooDeepAt(game, at) > 0) return at;
  }
  return null;
}

export function depthAhead(game: Game): Depth | null {
  const at = dangerAhead(game);
  return at ? depthAt(game.world, at) : null;
}
/** Mildest first. "ahead": this course soon leads into water too deep. "in": it is there already. */
export const DEPTH_RISKS = ["none", "ahead", "in"] as const;
export type DepthRisk = (typeof DEPTH_RISKS)[number];

export function depthRisk(game: Game): DepthRisk {
  if (tooDeepAt(game) > 0) return "in";
  return depthAhead(game) ? "ahead" : "none";
}

function onWayBack(world: World, ship: Ship, c: Crossing, from: Vec, course?: Vec) {
  const start = shore(world, c, ship, from);
  if (start !== c.from && start !== c.to) {
    // On the easier side even a tack away from home is safe. A ship that
    // lost a fitting on the other side can still turn back to the stop.
    if (course && towardHome(world, ship, from, course, c.roughness)) return true;
    return (
      Math.abs(bearingOf(ship)) < Math.abs(bearingOf(start)) ||
      (ship.departure === start.region && dist(ship, start) < dist(from, start))
    );
  }
  if (world.regions[start.region]?.difficulty === c.roughness) return true;
  if (ship.departure !== start.region) return false;
  if (course && regionAt(world, course).id === start.region) return true;
  const here = start === c.from ? c.start : c.end;
  const there = start === c.from ? c.end : c.start;
  return (ship.x - from.x) * (there.x - here.x) + (ship.y - from.y) * (there.y - here.y) < 0;
}

/** Include the tick of arrival, before the record of departure is cleared. */
export function returningHome({ world, ship, course }: Game, from: Vec) {
  const c = crossingAt(world, ship) ?? crossingAt(world, from);
  if (c) return onWayBack(world, ship, c, from, course);
  // A beat into the wind can briefly bring her back over the departure shelf.
  if (ship.anchored) return false;
  const start = regionAt(world, from);
  if (start.ring === "stopover" && onRim(start) && !course)
    return Math.abs(bearingOf(ship)) < Math.abs(bearingOf(from));
  if (!course || course.arrived) return false;
  const end = regionAt(world, course);
  return (
    onRim(start) &&
    onRim(end) &&
    (start.difficulty > end.difficulty ||
      (start.difficulty === end.difficulty && start.ring === "rim" && end.ring === "stopover")) &&
    // Arcadia's islands straddle the meridian where the two ways home meet.
    (end.difficulty === 0 || towardHome(world, ship, from, course, start.difficulty))
  );
}

/** Other damage still counts. Never put back a point lost to a storm or a rock. */
export function passLeak(ship: Ship, spare: boolean, rate = 1) {
  const floor = spare ? Math.min(ship.hull, ROUGH.spared) : 0;
  ship.hull = Math.max(floor, ship.hull - (rate * HULL.leak) / 60 / TICKS_PER_SECOND);
}

/** One tick in a rim gap, for the flagship or a captain. Keep the departure
 * even on a fit crossing in case the ship loses a fitting halfway across. */
export function passCrossing(
  game: Game,
  ship: Ship,
  c: Crossing,
  from: Vec,
  ticks = 1,
  course?: Vec,
) {
  const start = shore(game.world, c, ship, from);
  const home = onWayBack(game.world, ship, c, from, course);
  ship.departure = start.region;
  const short = c.roughness - fitness(ship);
  if (short <= 0) return false;
  if (outcome(short, home) === "back") {
    const here =
      start === c.from
        ? c.start
        : start === c.to
          ? c.end
          : shorePoint(start, Math.atan2(ship.y - start.y, ship.x - start.x));
    const heading = Math.atan2(start.y - here.y, start.x - here.x);
    const off = polar(heading, ROUGH.inset);
    Object.assign(ship, {
      x: here.x + off.x,
      y: here.y + off.y,
      heading,
      sail: 0,
      rudder: 0,
      speed: 0,
      turn: 0,
      anchored: false,
      aground: null,
    });
    delete ship.departure;
    delete ship.rounding;
    return true;
  }
  const floor = home ? Math.min(ship.hull, ROUGH.spared) : 0;
  // Divide a crossing's loss over the two exposed lengths. Mending at
  // the stop doesn't buy a discount on the water beyond it.
  const exposed = watersOf(game.world).stops.get(c)?.exposed ?? c.length;
  const wear = crossingWear(ship, c, from, ticks) * (c.length / exposed);
  ship.hull = Math.max(floor, ship.hull - wear / TICKS_PER_SECOND);
  return false;
}

/** A tick of it, after the ship has sailed. `was` is how it stood before that. */
export function passDepth(game: Game, was: DepthRisk, from: Vec): GameEvent[] {
  const { ship } = game;
  const now = depthRisk(game);
  const events: GameEvent[] = [];
  if (now === "in" && was !== "in") events.push({ type: "too-deep", depth: depthHere(game) });
  if (now !== "in" && was === "in") events.push({ type: "deep-left" });
  if (now === "ahead" && was === "none") events.push({ type: "deep-ahead" });
  const before = ship.hull;
  // Nothing turns her back from the edge.
  const over = Math.hypot(ship.x, ship.y) > DISC.radius;
  const crossing = over ? null : crossingAt(game.world, ship);
  if (crossing) {
    if (passCrossing(game, ship, crossing, from, 1, game.course)) {
      delete game.course;
      game.tick += ticksIn(ROUGH.turnDays);
      return [{ type: "turned-back" }];
    }
  } else {
    delete ship.departure;
    if (now === "in") ship.hull -= wearOf(ship, tooDeepAt(game)) / TICKS_PER_SECOND;
  }
  if (before >= HULL.holed && ship.hull < HULL.holed) events.push({ type: "holed" });
  return events;
}

/** Keep plotted rim passages on the rim even when a straight chord would cut across the deep. */
export function helmAccess(game: Game, ship: Ship) {
  const access = sailingAccess(game.world, ship);
  return access === "ocean" && withoutGuide(game) ? "deep" : access;
}
