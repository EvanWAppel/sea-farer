import type { Good } from "../content/goods";
import type { Game, GameEvent } from "./state";

const unbuilt = (): never => {
  throw new Error("T-302 is not built yet");
};

export function hail(_game: Game, _boat: number): GameEvent[] {
  return unbuilt();
}

export function talk(_game: Game): GameEvent[] {
  return unbuilt();
}

export function demand(_game: Game): GameEvent[] {
  return unbuilt();
}

export function payToll(_game: Game): GameEvent[] {
  return unbuilt();
}

/** What a boat asks for one of a good, and what it gives. Null if it has none or wants none. */
export function boatPrices(_good: Good): { asks: number; gives: number } {
  return unbuilt();
}

export function barter(
  _game: Game,
  _way: "buy" | "sell",
  _good: Good,
  _amount: number,
): GameEvent[] {
  return unbuilt();
}

/** Chance from 0 to 1 that the other boat hands over its coin rather than fight. */
export function demandOdds(_game: Game): number {
  return unbuilt();
}

export function attack(_game: Game): GameEvent[] {
  return unbuilt();
}

/** Go separate ways. Refusing a toll this way starts a fight. */
export function part(_game: Game): GameEvent[] {
  return unbuilt();
}
