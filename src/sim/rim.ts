import type { HazardKind, RelicKind } from "../content/rim";
import type { Vec } from "./geometry";
import type { Rng } from "./rng";
import { type Game, type GameEvent, refuse } from "./state";
import type { World } from "./world";

/** A place in the sea that does something to a ship. */
export interface Hazard extends Vec {
  id: number;
  kind: HazardKind;
  region: number;
  reach: number;
  /** Where in its round it was when the planet was made, from 0 to 1. */
  phase: number;
  known: boolean;
}

/** Old machinery in the water. It works while it is fed. */
export interface Relic extends Vec {
  id: number;
  kind: RelicKind;
  region: number;
  /** The tick it stops, if it is going. */
  until: number | null;
  known: boolean;
}

type Land = Pick<World, "regions" | "islands" | "home" | "sites" | "ports">;

export function makeHazards(_rng: Rng, _land: Land): Hazard[] {
  return [];
}

export function makeRelics(_rng: Rng, _land: Land): Relic[] {
  return [];
}

/** What the water does to the player's ship this tick. */
export function weather(_game: Game): GameEvent[] {
  return [];
}

/** Hazards and relics coming into sight, and relics running down. */
export function passRim(_game: Game): GameEvent[] {
  return [];
}

export function feed(_game: Game, _relic: number): GameEvent[] {
  return refuse("not-now");
}
