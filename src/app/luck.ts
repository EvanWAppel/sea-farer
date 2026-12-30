import type { StarterId } from "../content/drives";
import { embark, type Game } from "../sim/game";

/** Nobody else's, as near as makes no difference. The one thing in a game that comes from outside it. */
const newLuck = (): string =>
  [...crypto.getRandomValues(new Uint32Array(2))]
    .map((n) => n.toString(16).padStart(8, "0"))
    .join("");

/** Keep ship names distinct even when two players give their characters the same name. */
export function freshGame(drive: StarterId, taken: readonly string[], testing = false): Game {
  for (;;) {
    const game = embark(newLuck(), drive, testing);
    if (!taken.includes(game.called)) return game;
  }
}
