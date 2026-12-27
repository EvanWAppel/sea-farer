import type { Gear } from "../content/goods";
import type { HullId } from "../content/hulls";
import type { Boat, Game, GameEvent, Refusal } from "./state";

/** Building, keeping and changing ships (T-501, T-505). */

/** Lay down a new hull at the yard here. */
export function buildShip(_game: Game, _hull: HullId): GameEvent[] {
  throw new Error("T-501");
}

/** Change to a ship that is laid up here, leaving this one in its place. */
export function takeShip(_game: Game, _which: number): GameEvent[] {
  throw new Error("T-505");
}

/** Sell a ship that is laid up here. */
export function sellShip(_game: Game, _which: number): GameEvent[] {
  throw new Error("T-505");
}

/** Send a beaten boat to a harbour of the player's, with some hands to sail it. Null if it has gone. */
export function sendHome(_game: Game, _boat: Boat): Refusal | null {
  throw new Error("T-505");
}

/** Move a fitting from the locker to the ship, or back. */
export function putOn(_game: Game, _id: Gear): GameEvent[] {
  throw new Error("T-501");
}

export function takeOff(_game: Game, _id: Gear): GameEvent[] {
  throw new Error("T-501");
}

/** Ships that are finished, or have been brought home. */
export function passFleet(_game: Game): GameEvent[] {
  return [];
}

/** What becomes of the ships kept on an island that isn't yours any more. */
export function loseFleet(_game: Game, _island: number): void {}
