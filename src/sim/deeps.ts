import { HULL_IDS, HULLS, type HullId } from "../content/hulls";
import { type Depth, HULL, ROUGH, TICKS_PER_SECOND, TOO_DEEP } from "../content/tuning";
import {
  type Crossing,
  canReach,
  crossingAt,
  depthAt,
  draftBetween,
  fitStart,
  shortAt,
} from "./depths";
import { polar, type Vec } from "./geometry";
import type { Ship } from "./sailing";
import type { Game, GameEvent } from "./state";
import { accessOf, fitness, highest } from "./waterway";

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
export const canGetTo = (game: Pick<Game, "world" | "ship">, to: Vec): boolean =>
  canReach(game.world, startOf(game), to, accessOf(game.ship));

/** The smallest hull that could. */
export function hullFor(game: Pick<Game, "world" | "ship">, to: Vec): HullId {
  const from = startOf(game);
  return (
    HULL_IDS.find((kind) =>
      canReach(
        game.world,
        from,
        to,
        accessOf({
          kind,
          drive: game.ship.drive,
          gear: HULLS[kind].slots.plate ? game.ship.gear : [],
        }),
      ),
    ) ?? "frigate"
  );
}

/** The least fitness that opens the way. Zero for a local trip or a passage governed by depth. */
export function crossingNeeded(world: Game["world"], from: Vec, to: Vec) {
  if (draftBetween(world, from, to) !== "deep") return 0;
  for (let n = 0; n <= highest; n++)
    if (canReach(world, from, to, { draft: "deep", fitness: n })) return n;
  return 0;
}
export const crossingTo = (game: Game, to: Vec) => crossingNeeded(game.world, startOf(game), to);

export function crossingWear(ship: Ship, crossing: Crossing, from: Vec = ship) {
  const short = Math.max(0, crossing.roughness - fitness(ship));
  const pace =
    ((ROUGH.usual * HULLS[ship.kind].speed) / HULLS.skiff.speed) * (ROUGH.speed[short] as number);
  // Count ground gained on either shore. Tacking across the line costs only time.
  const { start, end, length } = crossing;
  const along =
    (Math.abs((ship.x - from.x) * (end.x - start.x) + (ship.y - from.y) * (end.y - start.y)) *
      TICKS_PER_SECOND) /
    length;
  const rate = along * (1 - ROUGH.time) + pace * ROUGH.time;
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

/** A tick of it, after the ship has sailed. `was` is how it stood before that. */
export function passDepth(game: Game, was: DepthRisk, from: Vec): GameEvent[] {
  const { ship } = game;
  const now = depthRisk(game);
  const events: GameEvent[] = [];
  if (now === "in" && was !== "in") events.push({ type: "too-deep", depth: depthHere(game) });
  if (now !== "in" && was === "in") events.push({ type: "deep-left" });
  if (now === "ahead" && was === "none") events.push({ type: "deep-ahead" });
  if (now !== "in") return events;
  const before = ship.hull;
  const crossing = crossingAt(game.world, ship);
  ship.hull -=
    (crossing ? crossingWear(ship, crossing, from) : wearOf(ship, tooDeepAt(game))) /
    TICKS_PER_SECOND;
  if (before >= HULL.holed && ship.hull < HULL.holed) events.push({ type: "holed" });
  return events;
}
