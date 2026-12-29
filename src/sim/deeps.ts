import { HULL_IDS, HULLS, type HullId } from "../content/hulls";
import { type Depth, HULL, TICKS_PER_SECOND, TOO_DEEP } from "../content/tuning";
import { bandsPast, canReach, depthAt, draftBetween, draftOf } from "./depths";
import { polar, type Vec } from "./geometry";
import type { Ship } from "./sailing";
import type { Game, GameEvent } from "./state";
import { islandById } from "./world";

/** What water too deep for the player's ship does to it. Where that is, is in `depths.ts`. */

/** How deep the sea is where the player is. */
export const depthHere = ({ world, ship }: Game): Depth => depthAt(world, ship);

/** How many bands too deep the sea is for the player's ship, where it is or at some other place. */
export const tooDeepAt = ({ world, ship }: Game, at: Vec = ship): number =>
  bandsPast(depthAt(world, at), draftOf(ship));

/** Where the player sets out from, for somewhere else: home, if the ship has strayed out of its depth. */
const startOf = (game: Pick<Game, "world" | "ship">): Vec =>
  bandsPast(depthAt(game.world, game.ship), draftOf(game.ship)) > 0
    ? islandById(game.world, game.world.home)
    : game.ship;

/** Whether the player's ship can get to a place without going into water too deep for it. */
export const canGetTo = (game: Pick<Game, "world" | "ship">, to: Vec): boolean =>
  canReach(game.world, startOf(game), to, draftOf(game.ship));

/** The smallest hull that could. */
export function hullFor(game: Pick<Game, "world" | "ship">, to: Vec): HullId {
  const needs = draftBetween(game.world, startOf(game), to);
  return HULL_IDS.find((id) => HULLS[id].draft === needs) as HullId;
}

/** Hull lost a second out there. What counts is the way across, so a faster ship loses more. */
export function wearOf({ kind, anchored }: Pick<Ship, "kind" | "anchored">, bands: number): number {
  const wears = (TOO_DEEP.wears[bands] as number) * (HULLS[kind].speed / HULLS.skiff.speed);
  return anchored ? wears * TOO_DEEP.anchored : wears;
}

/**
 * Where to look for it: ahead, as far as the ship could get in the time there is to be warned. Not as
 * far as it would at the speed it has, or every lull in the wind would take the warning back.
 */
function lookout({ ship }: Game): Vec {
  const off = polar(ship.heading, HULLS[ship.kind].speed * TOO_DEEP.warning);
  return { x: ship.x + off.x, y: ship.y + off.y };
}

/** Mildest first. "ahead": this course soon leads into water too deep. "in": it is there already. */
export const DEPTH_RISKS = ["none", "ahead", "in"] as const;
export type DepthRisk = (typeof DEPTH_RISKS)[number];

export function depthRisk(game: Game): DepthRisk {
  if (tooDeepAt(game) > 0) return "in";
  if (game.ship.anchored || game.ship.speed < TOO_DEEP.going) return "none";
  return tooDeepAt(game, lookout(game)) > 0 ? "ahead" : "none";
}

/** How deep it is where this heading leads. */
export const depthAhead = (game: Game): Depth => depthAt(game.world, lookout(game));

/** A tick of it, after the ship has sailed. `was` is how it stood before that. */
export function passDepth(game: Game, was: DepthRisk): GameEvent[] {
  const { ship } = game;
  const now = depthRisk(game);
  const events: GameEvent[] = [];
  if (now === "in" && was !== "in") events.push({ type: "too-deep", depth: depthHere(game) });
  if (now !== "in" && was === "in") events.push({ type: "deep-left" });
  if (now === "ahead" && was === "none") events.push({ type: "deep-ahead" });
  if (now !== "in") return events;
  const before = ship.hull;
  ship.hull -= wearOf(ship, tooDeepAt(game)) / TICKS_PER_SECOND;
  if (before >= HULL.holed && ship.hull < HULL.holed) events.push({ type: "holed" });
  return events;
}
