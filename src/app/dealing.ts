import { WRECKAGE } from "../content/battle";
import { LOOKS } from "../content/boats";
import { FITTINGS } from "../content/fittings";
import { GOOD_IDS, GOODS, type Good, type Goods } from "../content/goods";
import type { HullId } from "../content/hulls";
import { NEWS } from "../content/powers";
import { MARKET } from "../content/text";
import { CREW } from "../content/tuning";
import {
  addedWeight,
  capacity,
  fitsOn,
  freeFuel,
  freight,
  noGoods,
  reserveRoom,
  roomFor,
  roomIn,
} from "../sim/cargo";
import { barToFit } from "../sim/fittings";
import { depotHere } from "../sim/holdings";
import { dealsIn, type Market, termsFor } from "../sim/market";
import { boatPrices } from "../sim/meeting";
import type { Ship } from "../sim/sailing";
import type { Boat, Game } from "../sim/state";
import { strengthOf } from "../sim/strength";
import { effectsOf } from "../sim/trades";
import { most, type Prices, pricesAt } from "./prices";
import { daysUntil, wordsFor } from "./words";

/** How another ship looks next to the player's, in a few words. */
export function looksLike(
  game: Pick<Game, "ship" | "people" | "perks" | "trades">,
  them: Ship,
): string {
  const you = strengthOf(game.ship, effectsOf(game), "warning");
  return wordsFor(strengthOf(them, undefined, "warning") / you, LOOKS);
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
  /** Why you can't have one. */
  cant: "none" | "full" | "poor" | null;
  /** Why they won't take one, if you have one to sell and they won't. */
  wont: "unwanted" | "broke" | "full" | null;
  /** Set when one is worth buying, or selling, more than usual. */
  mark: "cheap" | "dear" | null;
  /** Which way news has moved the price, for now. */
  news: "up" | "down" | null;
}

function refusalOf(limit: number, purse: number, price: number): Row["wont"] {
  if (price === 0) return "unwanted";
  if (purse < price) return "broke";
  return limit < 1 ? "full" : null;
}

function lackOf(theirs: number, room: number, coin: number, price: number): Row["cant"] {
  if (theirs === 0) return "none";
  if (room < 1) return "full";
  return coin < price ? "poor" : null;
}

function rowFor(game: Game, good: Good, theirs: number, limit: number, prices: Prices): Row {
  const yours = game.ship.hold[good];
  const room = roomFor(game, good);
  const mostToBuy = most(Math.min(theirs, room), game.coin, prices.buy);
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
    cant: lackOf(theirs, room, game.coin, prices.buy(1)),
    wont: yours > 0 ? refusalOf(limit, prices.purse, prices.sell(1)) : null,
    mark: null,
    news: null,
  };
}

/** Everything either boat could trade with the other. */
export function barterRows(game: Game, boat: Boat): Row[] {
  const { hold } = boat.ship;

  return GOOD_IDS.filter(
    (g) => g !== "bitumen" && g !== "longBox" && hold[g] + game.ship.hold[g] > 0,
  ).map((good) => {
    const { asks, gives } = boatPrices(good);
    const limit = fitsOn(boat.ship, roomIn(boat.ship), good);
    return rowFor(game, good, hold[good], limit, {
      buy: (n) => n * asks,
      sell: (n) => n * gives,
      purse: boat.coin,
    });
  });
}

/** What is going on in a port, which price it moves, and for how much longer. */
export function marketNews(game: Game, { news }: Market): string | null {
  if (!news) return null;
  const { what, good, times, until } = news;
  return MARKET.news(NEWS[what].about, GOODS[good].name, times > 1, daysUntil(game, until));
}

/**
 * Everything a market deals in, with what is plentiful or short there marked, and what is in the
 * news. A port deals in every good. Home's market has no row for the ones it leaves out.
 */
export function marketRows(game: Game, port: Market): Row[] {
  port = termsFor(game, port);
  const { news } = port;
  return GOOD_IDS.filter((good) => dealsIn(port, good)).map((good) => ({
    ...rowFor(game, good, port.stock[good] ?? 0, Number.POSITIVE_INFINITY, pricesAt(port, good)),
    mark: port.makes.includes(good) ? "cheap" : port.lacks.includes(good) ? "dear" : null,
    news: news?.good !== good ? null : news.times > 1 ? "up" : "down",
  }));
}

/** The most valuable load that fits, after `food` provisions for the crew. */
export function bestLoad(hold: Goods, room: number, food = 0, ship?: Ship): Partial<Goods> {
  const worth = (g: Good) => GOODS[g].value / GOODS[g].weight;
  const { weight } = GOODS.provisions;
  const reserved = ship ? Math.min(hold.provisions, reserveRoom(ship, "provisions")) : 0;
  const meals = Math.max(
    reserved,
    Math.min(food, hold.provisions, reserved + Math.floor(room / weight)),
  );
  const take: Partial<Goods> = {};
  let left = room - (meals - reserved) * weight;
  if (ship) {
    const oil = Math.min(hold.oil, reserveRoom(ship, "oil"));
    if (oil) take.oil = oil;
    const free = freeFuel(ship);
    const coal = Math.min(free, hold.coal);
    const bitumen = Math.min(free - coal, hold.bitumen);
    if (bitumen) take.bitumen = bitumen;
    const timber = Math.min(free - coal - bitumen, hold.timber);
    if (coal) take.coal = coal;
    if (timber) take.timber = timber;
  }
  for (const good of [...GOOD_IDS].sort((a, b) => worth(b) - worth(a))) {
    const kept = good === "provisions" ? meals : (take[good] ?? 0);
    const n = Math.min(hold[good] - kept, Math.floor(left / GOODS[good].weight));
    if (n + kept <= 0) continue;
    take[good] = n + kept;
    left -= n * GOODS[good].weight;
  }
  return take;
}

/** Provisions still wanted aboard to last the crew a few days, given what is there already. */
export function foodFor(hands: number, aboard: Goods): number {
  return Math.max(0, Math.ceil(hands * CREW.eats * CREW.packs) - aboard.provisions);
}

/** Provisions that stay aboard when everything else goes ashore on an island: a day or so of meals. */
export function foodKept(game: Game): number {
  const { ship } = game;
  const wanted = Math.ceil(ship.hands * CREW.eats * effectsOf(game).appetite * CREW.keeps);
  return Math.min(ship.hold.provisions, wanted);
}

/**
 * What "everything ashore" puts in the stores here, and how much of each, as far as there is room. An
 * island of yours has to be fed, so provisions go too, but home has no use for them.
 */
export function everythingAshore(game: Game): [Good, number][] {
  const hold = freight(game.ship);
  const depot = depotHere(game);
  if (!depot) return [];
  const food = depot.holding ? game.ship.hold.provisions - foodKept(game) : hold.provisions;
  return GOOD_IDS.map((good): [Good, number] => [
    good,
    Math.min(good === "provisions" ? food : hold[good], depot.room - depot.stores[good]),
  ]).filter(([, n]) => n > 0);
}

export const loadWeight = addedWeight;

/** Whether one more of this could go in the load. */
export function canAdd(
  load: Partial<Goods>,
  good: Good,
  hold: Goods,
  room: number,
  ship?: Ship,
): boolean {
  const more = (load[good] ?? 0) < hold[good];
  return more && loadWeight({ ...load, [good]: (load[good] ?? 0) + 1 }, ship) <= room;
}

/** Fittings that don't come along to another ship. Muskets do: people are holding them. */
export function gearLeft(old: Pick<Ship, "gear">, next: Pick<Ship, "gear">): string[] {
  const there = [...next.gear];
  return old.gear
    .filter((g) => {
      const same = there.indexOf(g);
      if (same >= 0) there.splice(same, 1);
      return g !== "muskets" && same < 0;
    })
    .map((g) => FITTINGS[g].name.toLowerCase());
}

/** Whether the muskets would go to the locker, there being no place for them in the other ship. */
export const isLocked = (old: Pick<Ship, "gear">, next: Pick<Ship, "gear" | "kind">): boolean =>
  old.gear.includes("muskets") && barToFit(next, "muskets") === "no-slot";

/** What floats up from a ship of this kind, and how much of it there is room to take aboard. */
export function wreckageOf(game: Game, kind: HullId): { floats: Goods; fits: Goods } {
  const floats = noGoods(Object.fromEntries(WRECKAGE[kind]));
  const fits = noGoods();
  // Best first, as it is gathered.
  const ship = { ...game.ship, hold: { ...game.ship.hold } };
  for (const [good, n] of WRECKAGE[kind]) {
    fits[good] = Math.min(n, fitsOn(ship, capacity(game), good));
    ship.hold[good] += fits[good];
  }
  return { floats, fits };
}
