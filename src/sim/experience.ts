import { type DriveId, REFITS } from "../content/drives";
import { type Gear, type Good, RECIPES } from "../content/goods";
import { HULLS, type HullId } from "../content/hulls";
import { LEVELS, SEA_LEVELS } from "../content/levels";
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

type Sale = { drive: DriveId } | { hull: HullId } | { good: Good } | { gear: Gear | "tar" };

/** The price tag and the sale use the same level. A found core still goes
 * through REFITS at a shipyard, separate from a purchased engine. */
export function levelAtSea(item: Sale, distance: number): number | null {
  if ("good" in item) return null;
  if ("drive" in item) return item.drive === "nuclear" ? null : REFITS[item.drive].level;
  if ("hull" in item) return HULLS[item.hull].level;
  const recipe = Object.values(RECIPES).find(
    ({ makes }) => "gear" in makes && makes.gear === item.gear,
  );
  if (recipe) return recipe.level;
  const level = SEA_LEVELS[distance];
  if (!level) throw Error("missing seller level");
  return level;
}
