import { LEVELS } from "../content/levels";
import type { Game, GameEvent } from "./state";

/** The player's experience and level (T-W02, D-079). What earns it, and how much, is in `LEVELS`. */

/** The highest level there is. */
export const TOP_LEVEL = LEVELS.from.length;

/** The experience a level begins at. */
export function xpFor(level: number): number {
  const from = LEVELS.from[level - 1];
  if (from === undefined) throw new Error(`no level ${level}`);
  return from;
}

/** The level this much experience comes to, from 1. */
export const levelAt = (xp: number): number => LEVELS.from.findLastIndex((from) => xp >= from) + 1;

/** The player's level. */
export const levelOf = ({ xp }: Pick<Game, "xp">): number => levelAt(xp);

/** How far the player is through their level, from 0 to 1. At the top level, all the way. */
export function progressOf({ xp }: Pick<Game, "xp">): number {
  const level = levelAt(xp);
  if (level >= TOP_LEVEL) return 1;
  const from = xpFor(level);
  return (xp - from) / (xpFor(level + 1) - from);
}

/** Add experience. Says so if that reaches a level, and every level on the way to it. */
export function gain(game: Pick<Game, "xp">, xp: number): GameEvent[] {
  const was = levelAt(game.xp);
  game.xp += xp;
  const now = levelAt(game.xp);
  return Array.from({ length: now - was }, (_, i) => ({ type: "level", level: was + i + 1 }));
}
