import { BONUS_IDS, type BonusId } from "../content/holdings";
import type { Game } from "./state";

/** What controlling this region gives. It belongs to the planet, not to chance. */
export function bonusOf(region: number): BonusId {
  return BONUS_IDS[region % BONUS_IDS.length] as BonusId;
}

/** How many islands the player holds in a region, home included. */
export function heldIn(_game: Game, _region: number): number {
  return 0; // T-402
}

/** Whether the player controls a region. An island in unrest doesn't count. */
export function controls(_game: Game, _region: number): boolean {
  return false; // T-402
}

/** Whether the player controls this region and it gives this. */
export function hasBonus(game: Game, region: number, bonus: BonusId): boolean {
  return bonusOf(region) === bonus && controls(game, region);
}
