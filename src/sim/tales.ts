import { type Game, type GameEvent, refuse } from "./state";

/** Put a card up, if the player has come to where one is. */
export function passTales(_game: Game): GameEvent[] {
  return [];
}

/** Answer the card that is up. */
export function choose(_game: Game, _choice: number): GameEvent[] {
  return refuse("not-now");
}
