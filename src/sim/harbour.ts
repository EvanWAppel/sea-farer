import { HARBOUR_LEVELS, type HarbourLevel } from "../content/harbour";
import { depotHere, depotOn } from "./holdings";
import { freshStock } from "./market";

import { barToQueue, enqueue } from "./queue";
import { type Game, type GameEvent, type Job, type Refusal, refuse } from "./state";

/** The home harbour's levels (T-H14, T-H15): what it is, the step up, and what a step brings. */

/** What home is at the level it has reached. */
export function levelOf({ harbour }: Pick<Game, "harbour">): HarbourLevel {
  const level = HARBOUR_LEVELS[harbour.level - 1];
  if (!level) throw new Error(`no harbour level ${harbour.level}`);
  return level;
}

/** The level after this one, being built or not. Null at the top. */
export const nextLevel = ({ harbour }: Pick<Game, "harbour">): HarbourLevel | null =>
  HARBOUR_LEVELS[harbour.level] ?? null;

/** What is built at home and whether more is going up, which is all a picture of it shows. */
export const builtAt = (
  game: Pick<Game, "harbour" | "jobs">,
): { level: number; going: boolean } => ({
  level: game.harbour.level,
  going: improving(game) !== null,
});

/** The step up to home's next level, if it is on home's queue, in hand or still waiting. */
export const improving = ({ jobs }: Pick<Game, "jobs">): Extract<Job, { level: number }> | null =>
  jobs.flatMap((job) => ("level" in job ? [job] : []))[0] ?? null;

export type ImproveBar = Extract<
  Refusal,
  "not-home" | "top-level" | "improving" | "level" | "queue-full" | "short"
>;

/**
 * What stands in the way of putting the next level on home's queue now, or null if nothing does.
 * Only one step is ever on it: the one after can't be asked for until this one is built.
 */
export function barToImprove(game: Game): ImproveBar | null {
  if (depotHere(game)?.stores !== game.stores) return "not-home";
  if (!nextLevel(game)) return "top-level";
  if (improving(game)) return "improving";
  return barToQueue(game, game, { level: game.harbour.level + 1 });
}

/** Put the step up to home's next level on its queue. The goods go at once. */
export function improve(game: Game): GameEvent[] {
  const bar = barToImprove(game);
  if (bar) return refuse(bar);
  const home = depotOn(game, game.home);
  if (!home) throw new Error("home has no queue");
  enqueue(game, home, { level: game.harbour.level + 1 });
  return [];
}

/**
 * Home's own sites hold more, and keep the share of it they had. What grows back in a day is a
 * share of what a site holds, so that is more by as much.
 */
function enrich({ world }: Game, was: number, now: number): void {
  for (const site of world.sites) {
    if (!site.home || site.max <= 0) continue;
    // Sizes are whole numbers, so what it held at the first level can be told from any other.
    const max = Math.round(Math.round(site.max / was) * now);
    site.stock = Math.min(max, (site.stock * max) / site.max);
    site.max = max;
  }
}

/** The work on a level is done, wherever the ship is: home is that now. */
export function reachLevel(game: Game, level: number): GameEvent[] {
  const { harbour } = game;
  if (level !== harbour.level + 1) throw new Error(`level ${level} after ${harbour.level}`);
  const was = levelOf(game);
  harbour.level = level;
  const now = levelOf(game);
  enrich(game, was.sites, now.sites);
  if (now.market) harbour.market ??= freshStock();
  return [{ type: "improved", level: harbour.level }];
}
