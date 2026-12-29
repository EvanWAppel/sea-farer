import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import type { Game, GameEvent } from "../../src/sim/game";
import { depotOn } from "../../src/sim/holdings";
import { inHand } from "../../src/sim/queue";
import type { Job } from "../../src/sim/state";
import { run } from "./game";

/** Experience enough for a level, the top one unless told otherwise, so that nothing waits on it. */
export function seasoned<G extends Pick<Game, "xp">>(game: G, level: number = TOP_LEVEL): G {
  game.xp = Math.max(game.xp, xpFor(level));
  return game;
}

/** Every queue there is: home's first, then each island's. */
export const queuesOf = (game: Game): Job[][] => [game.jobs, ...game.holdings.map((h) => h.jobs)];

/** Bring everything in hand, anywhere, to its last tick of work. */
export function nearlyDone(game: Game): void {
  for (const island of [game.home, ...game.holdings.map((h) => h.island)]) {
    const depot = depotOn(game, island);
    if (depot) for (const job of inHand(depot)) job.ticks = 1;
  }
}

/** Let whatever is in hand be finished, without playing through its days. */
export function finishWork(game: Game): GameEvent[] {
  nearlyDone(game);
  return run(game, 1);
}
