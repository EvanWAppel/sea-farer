import type { PowerId } from "../content/powers";
import { type Game, type GameEvent, type Proposal, refuse } from "./state";

/** What there is between the player and the other powers, on paper and otherwise (T-603). */

export function gift(_game: Game, _to: PowerId, _coin: number): GameEvent[] {
  return refuse("not-now");
}

export function propose(_game: Game, _to: PowerId, _what: Proposal): GameEvent[] {
  return refuse("not-now");
}

export function answer(_game: Game, _to: PowerId, _yes: boolean): GameEvent[] {
  return refuse("not-now");
}

export function declare(_game: Game, _on: PowerId): GameEvent[] {
  return refuse("not-now");
}

/** Truces run out and tribute is paid, over the `days` that end now. */
export function passTerms(_game: Game, _days: number): GameEvent[] {
  return [];
}
