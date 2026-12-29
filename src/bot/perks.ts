import { isSailing } from "../sim/drives";
import type { Command, Game } from "../sim/game";
import { choicesFor } from "../sim/perks";

/** The first choice there is to make, or null: the first of the two, unless that is only any use under sail. */
export function pickPerk(game: Game): Command | null {
  const [pair] = choicesFor(game);
  if (!pair) return null;
  const [one, other] = pair.of;
  return { type: "perk", id: one === "close" && !isSailing(game.ship) ? other : one };
}
