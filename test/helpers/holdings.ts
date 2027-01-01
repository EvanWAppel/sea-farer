import { GOOD_IDS } from "../../src/content/goods";
import { recordClaim } from "../../src/sim/claiming";
import type { Game } from "../../src/sim/game";
import { passHoldings } from "../../src/sim/stability";
import type { Holding } from "../../src/sim/state";
import { type Island, islandById } from "../../src/sim/world";
import { anchorBy, freshGame } from "./game";
import { hold as holdAny } from "./upkeep";

/** Islands nobody has a harbour on, outside the hub, easiest first. */
export function emptyIslands(game: Game): Island[] {
  const { world, home } = game;
  return world.islands
    .filter(
      (i) =>
        i.id !== home &&
        world.regions[i.region]?.ring !== "hub" &&
        !game.domains.some((d) => d.island === i.id) &&
        !world.ports.some((p) => p.island === i.id),
    )
    .sort(
      (a, b) =>
        (world.regions[a.region]?.difficulty ?? 0) - (world.regions[b.region]?.difficulty ?? 0),
    );
}

/** Make an island the player's, as an outpost with one hand and nothing in it. */
export const hold = (game: Game, island: number, more: Partial<Holding> = {}): Holding => {
  const holding = holdAny(game, island, { how: "outpost", stability: 65, garrison: 1, ...more });
  recordClaim(game, islandById(game.world, island), holding.how);
  return holding;
};

/** A new game at anchor beside an island with nothing on it, with an empty hold. */
export function gameByEmptyIsland(seed = "outpost"): { game: Game; island: Island } {
  const game = freshGame(seed);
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

/** Let one of the required holdings fall after its fair warning. */
export function revolt(g: Game, island: number) {
  const h = g.holdings.find((h) => h.island === island);
  if (!h) throw Error("Missing holding");
  g.tick += 100000;
  Object.assign(h, { stability: 0, stage: "unrest", meal: 1, warned: 0 });
  h.stores.provisions = 0;
  passHoldings(g, 1 / 480);
  if (g.holdings.includes(h)) throw Error("The island didn't revolt");
}
