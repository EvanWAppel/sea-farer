import { HULLS } from "../../src/content/hulls";
import type { SiteKind } from "../../src/content/sites";
import { type Command, type Game, type GameEvent, newGame, step } from "../../src/sim/game";
import { polar, TAU, type Vec } from "../../src/sim/geometry";
import { type Site, siteInReach } from "../../src/sim/sites";
import { coastRadius, type Island, islandById } from "../../src/sim/world";
import { fresh } from "./fresh";

/** For repeated test setups only. Tests of generation and replay call newGame directly. */
export const freshGame = fresh((seed: string) => newGame(seed));

/** Keep the test coast, but give it the wind and neighbours of an ordinary easy sea. */
export function ordinaryWaters(world: Game["world"]) {
  world.regions = world.regions.map((r) => ({ ...r, difficulty: r.difficulty || 1 }));
}

/** No weather, and none to come. For tests about something else, and for making their own. */
export function clearTheSky(game: Game): Game {
  Object.assign(game.sky, { systems: [], took: null, brews: 1e9 });
  return game;
}

/** A game with the ship lifted out of harbour into open water, sails furled, under a clear sky. */
export function gameAt(pos: Vec, heading = 0, seed = "test"): Game {
  const game = clearTheSky(freshGame(seed));
  Object.assign(game.ship, { ...pos, heading, speed: 0, turn: 0, sail: 0, anchored: false });
  return game;
}

/** Remove the land and everything to gather, for tests about wind and water only. */
export function openSea(game: Game): Game {
  game.world.islands = game.world.islands.filter((i) => i.id === game.home);
  game.neon.islands = game.neon.islands.filter((id) => id === game.home);
  game.world.sites = [];
  game.world.ports = [];
  game.world.landmarks = [];
  // Nor is anything in the water that would push a ship about.
  Object.assign(game.world, { hazards: [], relics: [] });
  clearTheSky(game);
  noPowers(game);
  const home = game.world.islands[0];
  if (home) Object.assign(home, { x: -4200, y: -4200 });
  return game;
}

/** Nobody else holds anything, or will. For tests that take the land away, or where they would be in the way. */
export function noPowers(game: Game): void {
  for (const power of game.powers) power.seat = null;
  Object.assign(game, { domains: [], fleets: [] });
}

/** A steady wind blowing east at the hub, so a test can choose its angle. */
export function calmWind(game: Game): Game {
  game.world.wind = { heading: 0, phases: [0, 0, 0, 0] };
  return game;
}

/**
 * Pass some time, in which nothing happens by itself: a card would stop the clock, and a storm would
 * have something off the ship.
 */
export function run(game: Game, steps: number, commands: Command[] = []): GameEvent[] {
  clearTheSky(game);
  game.nextEvent = Math.max(game.nextEvent, game.tick + steps + 1);
  return runOn(game, steps, commands);
}

/** The same, with whatever may happen. */
export function runOn(game: Game, steps: number, commands: Command[] = []): GameEvent[] {
  const events = step(game, commands);
  for (let i = 1; i < steps; i++) events.push(...step(game, []));
  return events;
}

/** Put the ship at anchor just off an island's coast. If there is a card to read there, it has been. */
export function anchorBy(game: Game, island: Island, angle = 0): void {
  for (const l of game.world.landmarks) if (l.island === island.id) l.told = true;
  const off = polar(angle, coastRadius(island, angle) + HULLS.skiff.radius + 40);
  const at = { x: island.x + off.x, y: island.y + off.y };
  Object.assign(game.ship, { ...at, speed: 0, turn: 0, sail: 0, anchored: true, aground: null });
}

/** At anchor off an island, on a side with no place to work in reach. False if it has no such side. */
export function anchorClear(game: Game, island: Island): boolean {
  for (let turn = 0; turn < 64; turn++) {
    anchorBy(game, island, (turn / 64) * TAU);
    if (!siteInReach(game)) return true;
  }
  return false;
}

/** At home, and beside none of its places to work, so that home is what the ship is at. */
export function anchorHome(game: Game): void {
  if (!anchorClear(game, islandById(game.world, game.home)))
    throw new Error("home has a site on every side");
}

/** The first site of a kind out in the world: not one of home's own, which never mind being worked. */
export function siteOf(game: Game, kind: SiteKind): Site {
  const site = game.world.sites
    .filter((s) => s.kind === kind && s.region !== islandById(game.world, game.home).region)
    .sort(
      (a, b) =>
        (game.world.regions[a.region]?.difficulty ?? 0) -
        (game.world.regions[b.region]?.difficulty ?? 0),
    )[0];
  if (!site) throw new Error(`no ${kind} on this planet`);
  return site;
}

/** One of the home island's own sites. */
export function homeSite(game: Game, kind: SiteKind): Site {
  const site = game.world.sites.find((s) => s.kind === kind && s.home);
  if (!site) throw new Error(`no ${kind} at home`);
  return site;
}

/** Put the ship at anchor beside a place to work. */
export function anchorAt(game: Game, site: Site): void {
  if (site.island === null) {
    Object.assign(game.ship, { x: site.x, y: site.y, speed: 0, sail: 0, anchored: true });
    return;
  }
  const island = islandById(game.world, site.island);
  anchorBy(game, island, Math.atan2(site.y - island.y, site.x - island.x));
}

export const ofType = <T extends GameEvent["type"]>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
