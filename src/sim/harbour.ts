import { HARBOUR_LEVELS, type HarbourLevel } from "../content/harbour";
import { freshStock } from "./market";
import { atHome, canAfford, pay } from "./port";
import { type Game, type GameEvent, type Refusal, refuse, ticksIn } from "./state";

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

export type ImproveBar = Extract<Refusal, "not-home" | "top-level" | "improving" | "short">;

/** What stands in the way of beginning the next level now, or null if nothing does. */
export function barToImprove(game: Game): ImproveBar | null {
  if (!atHome(game)) return "not-home";
  const next = nextLevel(game);
  if (!next) return "top-level";
  if (game.harbour.ready !== null) return "improving";
  return canAfford(game, next.needs) ? null : "short";
}

/** Begin the step up to home's next level. The goods go at once, and the days start running. */
export function improve(game: Game): GameEvent[] {
  const bar = barToImprove(game);
  if (bar) return refuse(bar);
  const { needs, days } = nextLevel(game) as HarbourLevel;
  pay(game, needs);
  game.harbour.ready = game.tick + ticksIn(days);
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

/** Finish the level being built, once its days are up, wherever the ship is. */
export function passHarbour(game: Game): GameEvent[] {
  const { harbour } = game;
  if (harbour.ready === null || game.tick < harbour.ready) return [];
  const was = levelOf(game);
  harbour.level += 1;
  harbour.ready = null;
  const now = levelOf(game);
  enrich(game, was.sites, now.sites);
  if (now.market) harbour.market ??= freshStock();
  return [{ type: "improved", level: harbour.level }];
}
