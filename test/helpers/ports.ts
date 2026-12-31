import { GOOD_IDS, type Good } from "../../src/content/goods";
import { PORTS } from "../../src/content/ports";
import type { Game } from "../../src/sim/game";
import type { Port } from "../../src/sim/market";
import { islandById } from "../../src/sim/world";
import { anchorClear, freshGame } from "./game";

/**
 * A new game with the ship at anchor in its first independent port, with an empty hold. It is beside
 * none of the island's places to work, so that the port is all there is to see to.
 */
export function gameInPort(seed = "harbour"): { game: Game; port: Port } {
  const game = freshGame(seed);
  const port = game.world.ports.find(
    (p) => islandById(game.world, p.island).region === islandById(game.world, game.home).region,
  );
  if (!port) throw new Error("no ports");
  if (!anchorClear(game, islandById(game.world, port.island)))
    throw new Error("the first port has a site on every side");
  for (const id of GOOD_IDS) game.ship.hold[id] = 0;
  return { game, port };
}

/** A port that makes or lacks only what a test says, at rest. */
export function plainPort(makes: Good[] = [], lacks: Good[] = []): Port {
  const stock = Object.fromEntries(
    GOOD_IDS.map((g) => {
      const share = makes.includes(g)
        ? PORTS.plenty.stock
        : lacks.includes(g)
          ? PORTS.scarce.stock
          : 1;
      return [g, Math.ceil(PORTS.keeps[g] * share)];
    }),
  ) as Port["stock"];
  return { island: 1, makes, lacks, stock, usual: { ...stock }, goodwill: 0 };
}
