import type { BuildingId } from "../../src/content/holdings";
import type { HullId } from "../../src/content/hulls";
import { type Game, newGame } from "../../src/sim/game";
import type { Ship } from "../../src/sim/sailing";
import type { LaidUp } from "../../src/sim/state";
import { anchorHome } from "./game";
import { gameAtHolding } from "./holdings";

/** Lay a ship up on an island, sound and with nothing and nobody in it unless told otherwise. */
export function layUp(
  game: Game,
  kind: HullId,
  ship: Partial<Ship> = {},
  rest: Partial<Omit<LaidUp, "ship">> = {},
): LaidUp {
  const { hold } = game.ship;
  const empty = Object.fromEntries(Object.keys(hold).map((good) => [good, 0])) as typeof hold;
  const berthed: LaidUp = {
    called: `Spare ${game.laidUp.length}`,
    ship: { ...game.ship, hands: 0, gear: [], hull: 100, rig: 100, hold: empty, ...ship, kind },
    island: game.home,
    ready: game.tick,
    how: "kept",
    ...rest,
  };
  game.laidUp.push(berthed);
  return berthed;
}

/** A game at anchor beside home, with an empty hold. */
export function gameAtHome(seed = "fleet"): Game {
  const game = newGame(seed);
  anchorHome(game);
  game.ship.hold.provisions = 0;
  return game;
}

/** A game at anchor beside an island of the player's with these buildings on it. */
export const gameAtYard = (buildings: BuildingId[] = ["harbour", "yard"]) =>
  gameAtHolding({ buildings });
