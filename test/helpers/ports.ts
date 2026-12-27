import { GOOD_IDS } from "../../src/content/goods";
import { type Game, newGame } from "../../src/sim/game";
import type { Port } from "../../src/sim/market";
import { islandById } from "../../src/sim/world";
import { anchorBy } from "./game";

/** A new game with the ship at anchor in its first independent port, with an empty hold. */
export function gameInPort(seed = "harbour"): { game: Game; port: Port } {
  const game = newGame(seed);
  const [port] = game.world.ports;
  if (!port) throw new Error("no ports");
  anchorBy(game, islandById(game.world, port.island));
  for (const id of GOOD_IDS) game.ship.hold[id] = 0;
  return { game, port };
}
