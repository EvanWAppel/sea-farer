import { type PowerId, VIEW } from "../content/powers";
import { powerOf } from "./powers";
import {
  type Game,
  type GameEvent,
  type Holding,
  type Power,
  type Proposal,
  refuse,
} from "./state";

/** What there is between the player and the other powers, on paper and otherwise (T-603). */

/** A power thinks less of the player by this much. */
export function offend(game: Game, id: PowerId, by: number): void {
  const power = powerOf(game, id);
  power.view = Math.max(-VIEW.most, power.view - by);
}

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

/**
 * A power sets out to take an island of the player's with this strength, which it can pay for: see
 * `sendFleet`. Nothing yet, until its raid lands with it.
 */
export function launchAt(
  _game: Game,
  _power: Power,
  _holding: Holding,
  _strength: number,
): GameEvent[] {
  return [];
}
