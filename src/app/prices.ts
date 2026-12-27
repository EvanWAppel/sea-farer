import { ASHORE } from "../content/empire-words";
import type { Good } from "../content/goods";
import { HULLS } from "../content/hulls";
import { PORT_WORDS } from "../content/ports";
import { MARKET } from "../content/text";
import { type Port, quote } from "../sim/market";
import { canAfford, hireBill, repairBill, toHand } from "../sim/port";
import type { Game } from "../sim/state";
import { listGoods } from "./words";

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

/** Something a harbour does for the ship: what it takes, or why it can't be done. */
export interface Service {
  says: string;
  can: boolean;
}

/** Mending, paid for in coin or in goods. It goes as far as either does. */
export function mending(game: Game): Service {
  const bill = repairBill(game);
  if ("coin" in bill) {
    const { coin } = bill;
    if (coin === 0) return { says: PORT_WORDS.sound, can: false };
    const partly = coin > game.coin && game.coin > 0;
    return { says: (partly ? MARKET.partly : PORT_WORDS.repairCost)(coin), can: game.coin > 0 };
  }
  const goods = listGoods(bill);
  if (goods === "") return { says: PORT_WORDS.sound, can: false };
  const some = (["timber", "canvas"] as const).some((g) => bill[g] > 0 && toHand(game, g) > 0);
  if (!some) return { says: ASHORE.short(goods), can: false };
  return { says: (canAfford(game, bill) ? ASHORE.mendGoods : ASHORE.mendPartly)(goods), can: true };
}

/** Signing on one more hand, paid for the same way. */
export function hiring(game: Game): Service {
  const { ship, coin } = game;
  if (ship.hands >= HULLS[ship.kind].maxHands) return { says: PORT_WORDS.crewFull, can: false };
  const bill = hireBill(game);
  if ("coin" in bill) {
    const cost = PORT_WORDS.hireCost(bill.coin);
    const can = coin >= bill.coin;
    return { says: can ? cost : `${cost} ${MARKET.cantAfford(bill.coin - coin)}`, can };
  }
  const can = canAfford(game, bill);
  return { says: (can ? ASHORE.hireGoods : ASHORE.short)(listGoods(bill)), can };
}
