import type { StarterId } from "../content/drives";
import { embark, type Game } from "../sim/game";

/** Nobody else's, as near as makes no difference. The one thing in a game that comes from outside it. */
const newLuck = (): string =>
  [...crypto.getRandomValues(new Uint32Array(2))]
    .map((n) => n.toString(16).padStart(8, "0"))
    .join("");

/**
 * A new game, with a ship that isn't called what the ship of another game that is kept is. They are all
 * on one planet, so its name is what they are told apart by.
 */
export function freshGame(drive: StarterId, taken: readonly string[], testing = false): Game {
  for (;;) {
    const game = embark(newLuck(), drive, testing);
    if (!taken.includes(game.called)) return game;
  }
}
