import type { SiteKind } from "../../src/content/sites";
import type { Band } from "../../src/content/tuning";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { noGoods } from "../../src/sim/cargo";
import type { Game, GameEvent } from "../../src/sim/game";
import { passQueues } from "../../src/sim/queue";
import { bandOrHub, bonusOf, regionOf } from "../../src/sim/regions";
import { passHoldings } from "../../src/sim/stability";
import { type Holding, ticksIn } from "../../src/sim/state";

import { freshGame } from "./game";

const STEP = TICKS_PER_SECOND / 2;

/** Hold an island, as if it had just been taken by agreement, with nobody and nothing there. */
export function hold(game: Game, island: number, some: Partial<Holding> = {}): Holding {
  const holding: Holding = {
    link: null,
    linkedAt: null,
    island,
    how: "agreement",
    since: game.tick,
    stores: noGoods(),
    jobs: [],
    stability: 75,
    stage: "calm",
    warned: game.tick,
    garrison: 0,
    buildings: [],
    building: null,
    visited: game.tick,
    meal: 0,
    making: 0,
    saidHungry: false,
    quiet: 0,
    raid: null,
    rested: 0,
    ...some,
  };
  // Whoever had it, the test wants it to be the player's.
  game.domains = game.domains.filter((d) => d.island !== island);
  game.holdings.push(holding);
  return holding;
}

/** A planet with nothing to gather and no harbours, so that only what a test adds is going on. */
export function bareGame(seed = "upkeep"): Game {
  const game = freshGame(seed);
  game.world.sites = [];
  game.world.ports = [];
  return game;
}

/** Islands in a region other than home. */
export function islandsIn(game: Game, region: number): number[] {
  const { islands } = game.world;
  return islands.filter((i) => i.region === region && i.id !== game.home).map((i) => i.id);
}

/** Islands in a difficulty band, away from home's region, in one that gives nothing to do with stability or food. */
export function islandsOut(game: Game, ring: Band): number[] {
  const region = game.world.regions.find(
    (r) => bandOrHub(r) === ring && r.id !== regionOf(game, game.home) && bonusOf(r.id) !== "calm",
  );
  if (!region) throw new Error(`no ${ring} region`);
  return islandsIn(game, region.id);
}

export function firstOut(game: Game, ring: Band = "easy"): number {
  return islandsOut(game, ring)[0] as number;
}

/** Put a place to work on an island. */
export function addSite(game: Game, island: number, kind: SiteKind): void {
  const { sites, islands } = game.world;
  const { x, y, region } = islands[island] as (typeof islands)[number];
  const rest = { stock: 20, max: 20, unease: 0, shutUntil: null, known: true, home: false };
  sites.push({ id: sites.length, kind, region, island, x, y, ...rest });
}

/** Let time pass on the islands and their queues and nowhere else, at the game's own pace. */
export function pass(game: Game, days: number, each?: () => void): GameEvent[] {
  const events: GameEvent[] = [];
  for (const end = game.tick + ticksIn(days); game.tick < end; ) {
    game.tick += STEP;
    for (let tick = 0; tick < STEP; tick++) events.push(...passQueues(game));
    events.push(...passHoldings(game, STEP / ticksIn(1)));
    each?.();
  }
  return events;
}
