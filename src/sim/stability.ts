import type { Game, GameEvent, Holding } from "./state";

/** Something moving an island's stability, in points a day. The screens turn each into words. */
export interface Force {
  what:
    | "fed"
    | "hungry"
    | "visited"
    | "forgotten"
    | "guarded"
    | "bare"
    | "region"
    | "calm"
    | "resentful";
  by: number;
}

/** Everything moving this island's stability now. Their sum is the change in a day. */
export function forcesOn(_game: Game, _holding: Holding): Force[] {
  return []; // T-403
}

/** Provisions it eats in a day, and days until they run out at this rate. */
export function appetiteOf(_game: Game, _holding: Holding): { perDay: number; lasts: number } {
  return { perDay: 0, lasts: 0 }; // T-403
}

/** Days until it is lost if nothing changes, or null if it is holding steady or rising. */
export function daysLeft(_game: Game, _holding: Holding): number | null {
  return null; // T-404
}

/** Eating, making, building, paying and stability, for every island held, over a stretch of time. */
export function passHoldings(_game: Game, _days: number): GameEvent[] {
  return []; // T-403, T-404
}
