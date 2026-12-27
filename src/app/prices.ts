import type { Good } from "../content/goods";
import { type Port, priceOf } from "../sim/market";
import type { Game } from "../sim/state";

/** What amounts of one good cost and fetch, and how much coin the other side has to pay with. */
export interface Prices {
  buy: (amount: number) => number;
  sell: (amount: number) => number;
  purse: number;
}

/**
 * The most of something, up to a limit, that this much coin covers. It stops early if one more would
 * change nothing, which is how a port that has seen enough of a good says so.
 */
export function most(limit: number, coin: number, price: (amount: number) => number): number {
  let n = 0;
  while (n < limit && price(n + 1) <= coin && price(n + 1) > price(n)) n++;
  return n;
}

// --- SWITCH OVER HERE once the market is merged: quote(), repairBill() and hireBill() are the truth.

export function pricesAt(port: Port, good: Good): Prices {
  const { buy, sell } = priceOf(port, good);
  return { buy: (n) => n * buy, sell: (n) => n * sell, purse: Number.POSITIVE_INFINITY };
}

/** Coin to make the ship good in a port that isn't home, or null if nothing is wrong with it. */
export function repairPrice(_game: Game): number | null {
  return null;
}

/** Coin to sign on one hand in a port that isn't home. */
export function hirePrice(_game: Game): number {
  return 0;
}
