import { ASHORE } from "../content/empire-words";
import type { Good } from "../content/goods";
import { PORT_WORDS } from "../content/ports";
import { MARKET } from "../content/text";
import { mostHands } from "../sim/fittings";
import { type Market, quote } from "../sim/market";
import { canAfford, hasSomeOf, hireBill, repairBill } from "../sim/port";
import type { Game } from "../sim/state";
import { worksOf } from "./drives";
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

export function pricesAt(port: Market, good: Good): Prices {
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
    const says = partly ? MARKET.partly(coin) : PORT_WORDS.repairCost(coin, worksOf(game.ship));
    return { says, can: game.coin > 0 };
  }
  const goods = listGoods(bill);
  if (goods === "") return { says: PORT_WORDS.sound, can: false };
  if (!hasSomeOf(game, bill)) return { says: ASHORE.short(goods), can: false };
  const all = canAfford(game, bill);
  const says = all ? ASHORE.mendGoods(goods, worksOf(game.ship)) : ASHORE.mendPartly(goods);
  return { says, can: true };
}

/** Signing on one more hand, paid for the same way. */
export function hiring(game: Game): Service {
  const { ship, coin } = game;
  if (ship.hands >= mostHands(ship)) return { says: PORT_WORDS.crewFull, can: false };
  const bill = hireBill(game);
  if ("coin" in bill) {
    const cost = PORT_WORDS.hireCost(bill.coin);
    const can = coin >= bill.coin;
    return { says: can ? cost : `${cost} ${MARKET.cantAfford(bill.coin - coin)}`, can };
  }
  const can = canAfford(game, bill);
  return { says: (can ? ASHORE.hireGoods : ASHORE.short)(listGoods(bill)), can };
}
