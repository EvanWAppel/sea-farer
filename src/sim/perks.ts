import { PERK_PAIRS, type PerkId, type PerkPair } from "../content/perks";
import { levelOf } from "./experience";
import { type Game, type GameEvent, type Refusal, refuse } from "./state";

/** Picking one of the two things that a level brings (M12, T-1202). What each does is in `PERKS`. */

type Chooser = Pick<Game, "xp" | "perks">;

/** The pair a perk is one of. */
export function pairOf(id: PerkId): PerkPair {
  const pair = PERK_PAIRS.find(({ of }) => of.includes(id));
  if (!pair) throw new Error(`no pair has ${id}`);
  return pair;
}

/** Which of a pair the player has, or null if neither. */
export const pickedOf = ({ perks }: Pick<Game, "perks">, { of }: PerkPair): PerkId | null =>
  of.find((id) => perks.includes(id)) ?? null;

/** The choices that are the player's to make now, the earliest first. They wait for as long as it takes. */
export const choicesFor = (game: Chooser): PerkPair[] =>
  PERK_PAIRS.filter((pair) => pair.level <= levelOf(game) && pickedOf(game, pair) === null);

/** What stands in the way of picking this one, or null. */
export function barToPick(game: Chooser, id: PerkId): Extract<Refusal, "level" | "chosen"> | null {
  const pair = pairOf(id);
  if (pickedOf(game, pair) !== null) return "chosen";
  return pair.level > levelOf(game) ? "level" : null;
}

/** Pick it, for good. */
export function choosePerk(game: Game, id: PerkId): GameEvent[] {
  const bar = barToPick(game, id);
  if (bar) return refuse(bar);
  game.perks.push(id);
  return [];
}
