import type { RoleId } from "../content/crew";
import type { Game, GameEvent } from "./state";

/** Hands with names, who are paid, and can be lost (T-506). */

/** Take on whoever is looking for a berth at this port. */
export function signOn(_game: Game): GameEvent[] {
  throw new Error("T-506");
}

/** Put somebody ashore. */
export function dismiss(_game: Game, _role: RoleId): GameEvent[] {
  throw new Error("T-506");
}

/** Wages, and people at ports looking for a berth, over a stretch of time. */
export function passPeople(_game: Game, _days: number): GameEvent[] {
  return [];
}

/** Decide whether anybody with a name was among the hands just lost. `was` is how many there were. */
export function mourn(_game: Game, _was: number): GameEvent[] {
  return [];
}
