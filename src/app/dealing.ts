import { LOOKS } from "../content/boats";
import { MEETING } from "../content/fight-words";
import { GOOD_IDS, GOODS, type Good, type Goods } from "../content/goods";
import { roomFor, roomIn, weightOf } from "../sim/cargo";
import type { Port } from "../sim/market";
import { boatPrices } from "../sim/meeting";
import type { Ship } from "../sim/sailing";
import type { Boat, Game } from "../sim/state";
import { strengthOf } from "../sim/strength";
import { most, type Prices, pricesAt } from "./prices";
import { wordsFor } from "./words";

/** How another ship looks next to the player's, in a few words. */
export function looksLike(game: Pick<Game, "ship">, them: Ship): string {
  return wordsFor(strengthOf(them) / strengthOf(game.ship), LOOKS);
}

/** What they said, out of things that are all equally useless. The same one for the same moment. */
export function gossipFor(game: Pick<Game, "tick">, boat: number): string {
  const { gossip } = MEETING;
  return gossip[(game.tick + boat) % gossip.length] as string;
}

/** One good that could change hands: how much each side has, and what could be moved for how much. */
export interface Row {
  good: Good;
  theirs: number;
  yours: number;
  /** Coin for one, */
  buys: number;
  sells: number;
  /** and the most that could be bought or sold now, with what that comes to. */
  mostToBuy: number;
  mostToSell: number;
  buyAll: number;
  sellAll: number;
  /** Set when one is worth buying, or selling, more than usual. */
  mark: "cheap" | "dear" | null;
}

function rowFor(game: Game, good: Good, theirs: number, limit: number, prices: Prices): Row {
  const yours = game.ship.hold[good];
  const mostToBuy = most(Math.min(theirs, roomFor(game, good)), game.coin, prices.buy);
  const mostToSell = most(Math.min(yours, limit), prices.purse, prices.sell);
  return {
    good,
    theirs,
    yours,
    buys: prices.buy(1),
    sells: prices.sell(1),
    mostToBuy,
    mostToSell,
    buyAll: prices.buy(mostToBuy),
    sellAll: prices.sell(mostToSell),
    mark: null,
  };
}

/** Everything either boat could trade with the other. */
export function barterRows(game: Game, boat: Boat): Row[] {
  const { hold } = boat.ship;
  const room = roomIn(boat.ship) - weightOf(hold);
  return GOOD_IDS.filter((g) => hold[g] + game.ship.hold[g] > 0).map((good) => {
    const { asks, gives } = boatPrices(good);
    const limit = Math.max(0, Math.floor(room / GOODS[good].weight));
    return rowFor(game, good, hold[good], limit, {
      buy: (n) => n * asks,
      sell: (n) => n * gives,
      purse: boat.coin,
    });
  });
}

/** Everything a port deals in, with what is plentiful or short there marked. */
export function marketRows(game: Game, port: Port): Row[] {
  return GOOD_IDS.map((good) => ({
    ...rowFor(game, good, port.stock[good], Number.POSITIVE_INFINITY, pricesAt(port, good)),
    mark: port.makes.includes(good) ? "cheap" : port.lacks.includes(good) ? "dear" : null,
  }));
}

/** The most valuable load that fits: the most coin for its weight first. */
export function bestLoad(hold: Goods, room: number): Partial<Goods> {
  const worth = (g: Good) => GOODS[g].value / GOODS[g].weight;
  const take: Partial<Goods> = {};
  let left = room;
  for (const good of [...GOOD_IDS].sort((a, b) => worth(b) - worth(a))) {
    const n = Math.min(hold[good], Math.floor(left / GOODS[good].weight));
    if (n <= 0) continue;
    take[good] = n;
    left -= n * GOODS[good].weight;
  }
  return take;
}

export function loadWeight(load: Partial<Goods>): number {
  return GOOD_IDS.reduce((sum, g) => sum + (load[g] ?? 0) * GOODS[g].weight, 0);
}
