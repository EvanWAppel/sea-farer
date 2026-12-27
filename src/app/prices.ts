import type { Good } from "../content/goods";
import { type Port, quote } from "../sim/market";
import { hireBill, repairBill } from "../sim/port";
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

export function pricesAt(port: Port, good: Good): Prices {
  return {
    buy: (n) => quote(port, good, "buy", n),
    sell: (n) => quote(port, good, "sell", n),
    purse: Number.POSITIVE_INFINITY,
  };
}

/** Coin to make the ship good in a port that isn't home, or null if nothing is wrong with it. */
export function repairPrice(game: Game): number | null {
  const bill = repairBill(game);
  if (!("coin" in bill)) throw new Error("home is paid in timber");
  return bill.coin === 0 ? null : bill.coin;
}

/** Coin to sign on one hand in a port that isn't home. */
export function hirePrice(game: Game): number {
  const bill = hireBill(game);
  if (!("coin" in bill)) throw new Error("home is paid in provisions");
  return bill.coin;
}
