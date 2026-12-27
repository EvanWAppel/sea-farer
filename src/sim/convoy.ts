import { TRAFFIC } from "../content/boats";
import { HULLS } from "../content/hulls";
import { classFor, fitOut, isSafe, match, roadstead, sightOf } from "./boats";
import { clearWaterNear } from "./field";
import { callHome, placeOf } from "./fleets";
import { dist, type Vec } from "./geometry";
import { holdingOn } from "./holdings";
import { landOf } from "./regions";
import { seedRng } from "./rng";
import type { Boat, Fleet, Game } from "./state";
import { strengthOf } from "./strength";
import { regionAt } from "./world";

/** Fleets as they are met: one boat each, for as long as the player is near enough to look (T-601). */

const fleetOf = (game: Game, { fleet }: Boat): Fleet | null =>
  game.fleets.find((f) => f.id === fleet) ?? null;

/** Give a boat to every fleet that has come near enough to the player and hasn't got one. */
export function callFleets(game: Game): void {
  // Just out of sight, however good the eyes aboard are.
  const near = Math.max(TRAFFIC.appear[1], sightOf(game) * 1.1);
  for (const fleet of game.fleets) {
    const at = placeOf(game, fleet);
    if (dist(at, game.ship) > near || !isSafe(at)) continue;
    if (!game.boats.some((b) => b.fleet === fleet.id)) game.boats.push(boatOf(game, fleet, at));
  }
}

/**
 * The boat a fleet is seen as. What it looks like is up to the fleet and not to chance, so that one
 * lost from sight and met again is the same ship.
 */
function boatOf(game: Game, { id, by, why, strength, to, robbed }: Fleet, at: Vec): Boat {
  const { seed, world } = game;
  const rng = seedRng(`fleet:${seed}:${id}`);
  const { ring } = regionAt(world, at);
  const waters = ring === "hub" ? "inner" : ring;
  const kind = why === "trade" ? "trader" : "patrol";
  const { cls, gadgets } = classFor(kind, by, ring);
  const build = match(rng, cls, waters, [1, 1], strength, gadgets);
  const island = landOf(game, to);
  const heading = Math.atan2(island.y - at.y, island.x - at.x);
  const clear = clearWaterNear(world, at, HULLS[build.kind].radius, 0, heading);
  const boat = fitOut(game, rng, kind, waters, build, clear);
  boat.ship.heading = heading;
  boat.bound = roadstead(game, island, boat.ship);
  if (robbed) boat.coin = 0;
  return Object.assign(boat, { flag: by, fleet: id });
}

/** Whether a boat has something better to do than chase anybody. */
export function isOnErrand(game: Game, boat: Boat): boolean {
  const fleet = fleetOf(game, boat);
  return fleet !== null && fleet.why !== "patrol";
}

/** The boat of whichever fleet is on its way to take this island, if it has one. */
export function boatBoundFor(game: Game, island: number): Boat | null {
  const sent = game.fleets.find((f) => f.why === "attack" && f.to === island);
  return game.boats.find((b) => sent && b.fleet === sent.id) ?? null;
}

/** After a fight, a fleet is no stronger than the ship that is left, and nor is the raid it is. */
export function countLosses(game: Game, boat: Boat): void {
  const fleet = fleetOf(game, boat);
  if (!fleet) return;
  fleet.strength = Math.min(fleet.strength, strengthOf(boat.ship));
  const raid = fleet.why === "attack" ? holdingOn(game, fleet.to)?.raid : null;
  if (raid) raid.strength = fleet.strength;
}

/** A fleet gives up its coin once, however often it is lost from sight and met again. */
export function wasRobbed(game: Game, boat: Boat): void {
  const fleet = fleetOf(game, boat);
  if (fleet) fleet.robbed = true;
}

/** A fleet's boat has been beaten, and that is the end of the fleet, and of the raid if it was one. */
export function loseFleet(game: Game, boat: Boat): void {
  callHome(game, (f) => f.id === boat.fleet);
}
