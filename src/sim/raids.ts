import type { Game, GameEvent, Holding } from "./state";

/** What an island can put up against a raid: hands, walls, and the islanders if they like you. */
export function defenceOf(_game: Game, _holding: Holding): number {
  return 0; // T-405
}

/** Chance from 0 to 1 of holding off a raid this strong without the player. */
export function holdOdds(_defence: number, _strength: number): number {
  return 0; // T-405
}

/** Raids gathering, announced, and landing. If the player is near, landing one starts a fight. */
export function passRaids(_game: Game, _days: number): GameEvent[] {
  return []; // T-405
}

/** Attack the port the ship is anchored at. Winning the fight takes the island. */
export function assault(_game: Game): GameEvent[] {
  throw new Error("T-401 is not built yet");
}

/** A fight over an island has ended, one way or another. Settles what it was about. */
export function settleStake(_game: Game, _events: readonly GameEvent[]): GameEvent[] {
  return []; // T-405
}
