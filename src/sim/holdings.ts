import type { Good, Goods } from "../content/goods";
import type { BuildingId } from "../content/holdings";
import type { Game, GameEvent, Holding, Job } from "./state";

const unbuilt = (task: string): never => {
  throw new Error(`${task} is not built yet`);
};

export function holdingOn(game: Pick<Game, "holdings">, island: number): Holding | null {
  return game.holdings.find((h) => h.island === island) ?? null;
}

/** Somewhere goods are kept: home, or an island you hold. `stores` is the real thing, not a copy. */
export interface Depot {
  island: number;
  stores: Goods;
  /** Null for home. */
  holding: Holding | null;
  /** Whether there is a workshop, and what it is making. */
  workshop: boolean;
  job: Job | null;
  /** Whether ships are mended and hands signed on here. */
  harbour: boolean;
  /** The most of any one good it keeps. */
  room: number;
}

/** The depot the ship is anchored at, if it is. */
export function depotHere(_game: Game): Depot | null {
  return null; // T-401
}

/** Why the island here can't be claimed this way now, or null if it can. */
export type ClaimBar = "not-here" | "held" | "goodwill" | "no-coin" | "short" | "no-hands" | "home";

/** The ways the island the ship is anchored at could be claimed, and what stands in the way of each. */
export function claimsHere(
  _game: Game,
): { island: number; how: "agreement" | "outpost" | "force"; bar: ClaimBar | null }[] {
  return []; // T-401
}

/** Coin a port wants for coming over to you, at its present goodwill. */
export function askingPrice(_goodwill: number): number {
  return unbuilt("T-401");
}

export function claim(_game: Game, _how: "agreement" | "outpost"): GameEvent[] {
  return unbuilt("T-401");
}

/** Add an island to what you hold. Used by every way of claiming one. */
export function takeIsland(_game: Game, _island: number, _how: Holding["how"]): GameEvent[] {
  return unbuilt("T-401");
}

/** Move hands between the ship and the garrison: positive puts them ashore. */
export function station(_game: Game, _hands: number): GameEvent[] {
  return unbuilt("T-405");
}

export function build(_game: Game, _building: BuildingId): GameEvent[] {
  return unbuilt("T-405");
}

/** Let an island go. */
export function abandon(_game: Game, _island: number): GameEvent[] {
  return unbuilt("T-401");
}

/** Put a good into or out of a depot's stores, within its room. */
export function shelve(_depot: Depot, _good: Good, _amount: number): number {
  return unbuilt("T-401");
}
