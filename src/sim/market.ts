import type { Good, Goods } from "../content/goods";
import type { Rng } from "./rng";
import type { Game, GameEvent } from "./state";
import type { World } from "./world";

/** An unaligned island with a harbour. It trades, mends and has hands looking for work. */
export interface Port {
  island: number;
  /** Goods there are plenty of, so they are cheap, and goods it is short of. */
  makes: Good[];
  lacks: Good[];
  /** What it has now. Buying and selling move this, and the price with it. */
  stock: Goods;
  /** What it settles back to when left alone. */
  usual: Goods;
}

export function makePorts(_rng: Rng, _world: Pick<World, "regions" | "islands" | "home">): Port[] {
  return []; // T-310
}

/** What one more of this costs to buy here, and what one fetches, in whole coins. */
export function priceOf(_port: Port, _good: Good): { buy: number; sell: number } {
  throw new Error("T-310 is not built yet");
}

export function buy(_game: Game, _good: Good, _amount: number): GameEvent[] {
  throw new Error("T-310 is not built yet");
}

export function sell(_game: Game, _good: Good, _amount: number): GameEvent[] {
  throw new Error("T-310 is not built yet");
}

/** Stocks drift back toward what is usual. */
export function passPorts(_game: Game, _days: number): void {
  // T-310
}
