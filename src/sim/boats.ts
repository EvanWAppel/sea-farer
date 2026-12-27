import type { Boat, Game, GameEvent } from "./state";

/** One tick for everybody else afloat: sailing, thinking, arriving, and hailing the player. */
export function passBoats(_game: Game): GameEvent[] {
  return []; // T-301
}

/** The nearest boat close enough to talk to that is willing to, if there is one. */
export function boatInReach(_game: Game): Boat | null {
  return null; // T-301
}

/** Boats the player can make out from here. */
export function boatsInSight(_game: Game): Boat[] {
  return []; // T-301
}
