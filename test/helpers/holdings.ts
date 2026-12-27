import { GOOD_IDS } from "../../src/content/goods";
import { noGoods } from "../../src/sim/cargo";
import { type Game, newGame } from "../../src/sim/game";
import type { Holding } from "../../src/sim/state";
import { type Island, islandById } from "../../src/sim/world";
import { anchorBy } from "./game";

/** Islands nobody has a harbour on, outside the hub, nearest the start of the list first. */
export function emptyIslands(game: Game): Island[] {
  const { world, home } = game;
  return world.islands.filter(
    (i) =>
      i.id !== home &&
      world.regions[i.region]?.ring !== "hub" &&
      !world.ports.some((p) => p.island === i.id),
  );
}

/** Make an island the player's, as an outpost with one hand and nothing in it. */
export function hold(game: Game, island: number, more: Partial<Holding> = {}): Holding {
  const holding: Holding = {
    island,
    how: "outpost",
    since: game.tick,
    stores: noGoods(),
    job: null,
    stability: 65,
    stage: "calm",
    garrison: 1,
    buildings: [],
    building: null,
    visited: game.tick,
    meal: 0,
    making: 0,
    raid: null,
    rested: 0,
    ...more,
  };
  game.holdings.push(holding);
  return holding;
}

/** A new game at anchor beside an island with nothing on it, with an empty hold. */
export function gameByEmptyIsland(seed = "outpost"): { game: Game; island: Island } {
  const game = newGame(seed);
  const [island] = emptyIslands(game);
  if (!island) throw new Error("no empty islands");
  anchorBy(game, island);
  for (const id of GOOD_IDS) game.ship.hold[id] = 0;
  return { game, island };
}

/** The same, once the island is held. */
export function gameAtHolding(more: Partial<Holding> = {}) {
  const { game, island } = gameByEmptyIsland();
  return { game, island, holding: hold(game, island.id, more) };
}

/** Move an island so that a ship at anchor beside another one is just as near to it, or nearer. */
export function bringAlongside(game: Game, id: number, gap: number): void {
  const island = islandById(game.world, id);
  // Its coast, straight along from the ship, `gap` away.
  Object.assign(island, {
    x: game.ship.x + gap + (island.coast[island.coast.length / 2] ?? 0),
    y: game.ship.y,
  });
}
