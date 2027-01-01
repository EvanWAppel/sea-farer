import { SEA_CLAIMS } from "../content/claiming";
import { GOOD_IDS, GOODS, type Good, type Goods } from "../content/goods";
import { HARBOUR_MARKET } from "../content/harbour";
import { CLAIM } from "../content/holdings";
import { LEVELS } from "../content/levels";
import { PORTS } from "../content/ports";
import { type NewsId, OPINION } from "../content/powers";
import { EDGE, MARKET as NIGHT_MARKET } from "../content/seas/bleeding-edge";
import { SITE_KINDS } from "../content/sites";
import { type Band, SITES } from "../content/tuning";
import { roomFor } from "./cargo";
import { please } from "./dealings";
import { gain } from "./experience";
import { dist } from "./geometry";
import { domainOn } from "./holdings";
import { atHome, noPort, openPortHere } from "./port";
import { meet } from "./powers";
import { bandOf, landOf } from "./regions";
import { int, next, pick, type Rng, seedRng } from "./rng";
import { glowTerms } from "./seas/afterglow";
import { priceChange } from "./seas/reasonable";
import { weighted } from "./sites";
import { type Applicant, type Game, type GameEvent, type Person, refuse, ticksIn } from "./state";
import type { Island, World } from "./world";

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
  /** What it thinks of the player, from 0 to 100. */
  goodwill: number;
  /** Somebody looking for a berth, or nobody, until this tick. Left out until it is first asked. */
  berth?: { person: Person | null; until: number };
  /** The same for somebody looking for a ship to command. */
  bridge?: { captain: Applicant | null; until: number };
  /** What is moving the price of one good here, for now. Left out if nothing is. */
  news?: { what: NewsId; good: Good; times: number; until: number };
}

/**
 * Somewhere goods are bought and sold: a port, or home once it has a market (T-H15). This is all of
 * a port that a price depends on. Only some ports handle oil. The priests sell bitumen
 * separately. The usual stock is zero for goods a port never trades. Home omits them entirely.
 */
export type Market = Pick<Port, "makes" | "lacks" | "news"> & {
  cut?: number;
  stock: Partial<Goods>;
  usual: Partial<Goods>;
};

/** Whether this good is bought and sold here at all. */
export const dealsIn = (market: Market, good: Good): boolean => (market.usual[good] ?? 0) > 0;

type Land = Pick<World, "regions" | "islands" | "home">;

/** What home's own waters give, whatever the planet. */
const HOME_GOODS: readonly Good[] = SITES.homeLand.map((kind) => SITE_KINDS[kind].good);

export function makePorts(rng: Rng, world: Land): Port[] {
  const places = harbours(rng, world);
  const home = world.islands.find((i) => i.id === world.home);
  if (!home) throw new Error("no home island");
  const [nearest] = places.toSorted((a, b) => dist(a.island, home) - dist(b.island, home));
  return places.map((place) => {
    const { island, band } = place;
    const makes = draw(rng, PORTS.made[band], int(rng, ...PORTS.makes), []);
    // Whatever you gather first can be sold to whoever you meet first.
    const first = place === nearest ? [pick(rng, without(HOME_GOODS, makes))] : [];
    const more = int(rng, ...PORTS.lacks) - first.length;
    const lacks = [...first, ...draw(rng, PORTS.wanted[band], more, [...makes, ...first])];
    return openPort(island.id, makes, lacks);
  });
}

/** A port on its first day, before anybody has bought anything or met the player. */
export function openPort(island: number, makes: Good[], lacks: Good[]): Port {
  const usual = usualFor(makes, lacks);
  return { island, makes, lacks, stock: { ...usual }, usual, goodwill: CLAIM.starts };
}

/** Have a port deal in oil as well. */
export function sellOil(port: Port): void {
  port.usual.oil = PORTS.keeps.oil;
  port.stock.oil = PORTS.keeps.oil;
}

/** What a port that makes and lacks these settles back to. None has any oil until it is given some. */
function usualFor(makes: readonly Good[], lacks: readonly Good[]): Goods {
  const usual = GOOD_IDS.map((good) => [
    good,
    Math.ceil(PORTS.keeps[good] * standing(good, makes, lacks, "stock")),
  ]);
  return { ...Object.fromEntries(usual), oil: 0 } as Goods;
}

/**
 * Have some ports deal in oil, by the difficulty of their waters. Each draws from a generator of its own, made
 * from the seed, so that it moves nothing else on the planet.
 */
export function bringOil(seed: string, { regions, islands }: Land, ports: Port[]): void {
  for (const port of ports) {
    const region = regions[islands.find((i) => i.id === port.island)?.region ?? 0];
    if (!region || region.ring === "hub")
      throw new Error(`port ${port.island} is in no outer region`);
    if (next(seedRng(`oil:${seed}:${port.island}`)) >= PORTS.oil[bandOf(region)]) continue;
    sellOil(port);
  }
}

/** What home's market deals in: everything but what is left to the rest of the planet. */
export const HOME_DEALS: readonly Good[] = GOOD_IDS.filter(
  (good) => !HARBOUR_MARKET.without.includes(good),
);

/** Home's market is an ordinary port's in what it does deal in: it makes nothing and lacks nothing. */
const HOME_USUAL: Partial<Goods> = (() => {
  const usual = usualFor([], []);
  return Object.fromEntries(HOME_DEALS.map((good) => [good, usual[good]]));
})();

/** What home's market has on the day it opens. */
export const freshStock = (): Partial<Goods> => ({ ...HOME_USUAL });

/**
 * The market at home, if home has one yet. Its stock is the real thing, kept with the harbour and
 * not among the ports: home is nobody's port, with no goodwill to win and nothing to claim.
 */
export function homeMarket({ harbour }: Pick<Game, "harbour">): Market | null {
  const { market: stock } = harbour;
  return stock && { makes: [], lacks: [], stock, usual: HOME_USUAL };
}

/** A quote keeps the live stock. The spread depends on the player's name abroad. */
export function termsFor(game: Game, market: Market): Market {
  const island =
    "island" in market && typeof market.island === "number" ? market.island : game.home;
  const change =
    priceChange(game, island) +
    SEA_CLAIMS.reduce((sum, s) => sum + (s.markup?.(game, island) ?? 0), 0);
  const glow = glowTerms(game, island);
  if (glow === "closed") market = { ...market, usual: { ...market.usual, glow: 0 } };
  if (glow === "cheap" && !market.makes.includes("glow"))
    market = {
      ...market,
      makes: [...market.makes, "glow"],
      lacks: market.lacks.filter((g) => g !== "glow"),
    };
  return change ? { ...market, cut: Math.max(0, PORTS.cut + change) } : market;
}

/** Where the ship can trade now, and the port that is, unless it is home. */
function trading(game: Game): { market: Market; port: Port | null } | null {
  // At home, home's market: the port a narrow channel puts in reach as well is somewhere else.
  const home = atHome(game) ? homeMarket(game) : null;
  if (home) return { market: termsFor(game, home), port: null };
  const port = openPortHere(game);
  return port && { market: termsFor(game, port), port };
}

/** The market that buying and selling here would be done at, if there is one. */
export const marketHere = (game: Game): Market | null => trading(game)?.market ?? null;

/** Which islands have a harbour: a few of the larger ones in each region but the hub. */
function harbours(rng: Rng, world: Land): { island: Island; band: Band }[] {
  return world.regions.flatMap((region) => {
    if (region.ring === "hub") return [];
    const band = bandOf(region);
    const [fewest, most] = PORTS.harbours[band];
    const wanted = int(rng, fewest, most);
    const free = world.islands
      .filter((i) => i.region === region.id && i.id !== world.home)
      .sort((a, b) => b.reach - a.reach)
      .slice(0, PORTS.largest);
    const chosen: { island: Island; band: Band }[] = [];
    while (chosen.length < wanted && free.length > 0) {
      const [island] = free.splice(int(rng, 0, free.length - 1), 1);
      chosen.push({ island: island as Island, band });
    }
    return chosen;
  });
}

const without = (goods: readonly Good[], gone: readonly Good[]) =>
  goods.filter((g) => !gone.includes(g));

/** Draw this many different goods, none of them in `not`. */
function draw(rng: Rng, chances: Partial<Goods>, count: number, not: readonly Good[]): Good[] {
  const drawn: Good[] = [];
  while (drawn.length < count) {
    const left = Object.entries(chances).filter(
      ([g]) => !drawn.includes(g as Good) && !not.includes(g as Good),
    );
    drawn.push(weighted<Good>(rng, Object.fromEntries(left)));
  }
  return drawn;
}

/** How this port's stock or price of a good compares with an ordinary port's. */
function standing(
  good: Good,
  makes: readonly Good[],
  lacks: readonly Good[],
  of: "stock" | "price",
): number {
  if (makes.includes(good)) return PORTS.plenty[of];
  return lacks.includes(good) ? PORTS.scarce[of] : 1;
}

export type Way = "buy" | "sell";

/**
 * What the unit that takes the stock from `level` to one fewer costs, and what bringing it back
 * fetches. Every unit is dearer to buy than to put back, so going in circles only loses money.
 */
function priceAt(port: Market, good: Good, level: number): Record<Way, number> {
  const keeps = port.usual[good];
  // Not dealt in here: there is none to be had at any price, and nothing is given for one.
  if (!keeps) return { buy: Number.POSITIVE_INFINITY, sell: 0 };
  const crowd = (1 + level / keeps) / 2;
  const usual = GOODS[good].value * standing(good, port.makes, port.lacks, "price");
  const news = port.news?.good === good ? port.news.times : 1;
  const fair = usual * news * crowd ** -PORTS.curve;
  const cut = port.cut ?? PORTS.cut;
  const buy = Math.max(1, Math.round(fair * (1 + cut)));
  return { buy, sell: Math.min(buy - 1, Math.round(fair * (1 - cut))) };
}

/** What one more of this costs to buy here, and what one fetches, in whole coins. */
export function priceOf(port: Market, good: Good): { buy: number; sell: number } {
  const stock = port.stock[good] ?? 0;
  return { buy: priceAt(port, good, stock).buy, sell: priceAt(port, good, stock + 1).sell };
}

/** Go through up to `most` units one at a time, as the price moves. Changes nothing. */
function reckon(port: Market, good: Good, way: Way, most: number, purse: number) {
  const stock = port.stock[good] ?? 0;
  let amount = 0;
  let coin = 0;
  while (amount < most) {
    if (way === "buy" && amount >= stock) break;
    const level = way === "buy" ? stock - amount : stock + amount + 1;
    const price = priceAt(port, good, level)[way];
    // Too dear for the purse, or they have so many that they won't give a coin for another.
    if (way === "buy" ? coin + price > purse : price === 0) break;
    coin += price;
    amount++;
  }
  return { amount, coin };
}

/**
 * The total in coin for this many units, without doing it. Asking for more than they have, or more
 * than they would pay anything for, gives the total for as many as they would do.
 */
export function quote(port: Market, good: Good, way: Way, amount: number): number {
  return reckon(port, good, way, amount, Number.POSITIVE_INFINITY).coin;
}

/** Change what a port thinks of the player, by this many points. */
export function warm(port: Port, by: number): void {
  port.goodwill = Math.min(CLAIM.most, Math.max(-CLAIM.most, port.goodwill + by));
}

/**
 * A port likes being sold what it doesn't make, what it lacks most of all, and being bought what it
 * does make. The other way round it minds as much, or one crate could go back and forth all day.
 */
function thank(game: Game, port: Port, good: Good, way: Way, coin: number): void {
  const liked = port.makes.includes(good) === (way === "buy");
  const rate = CLAIM.trade + (port.lacks.includes(good) ? CLAIM.wanted : 0);
  const trust =
    game.seas[NIGHT_MARKET]?.facts.rail &&
    (game.world.regions[landOf(game, port.island).region]?.difficulty ?? 0) > EDGE.difficulty
      ? EDGE.trust
      : 1;
  warm(port, coin * rate * (liked ? trust : -1));
  // Whoever holds the place feels the same, a little.
  const theirs = domainOn(game, port.island);
  if (theirs) {
    meet(game, theirs.by);
    please(game, theirs.by, coin * OPINION.trade * (liked ? 1 : -1));
  }
}

/** Same prices, cargo, goodwill and experience whether the player or a captain is at the pier. */
export function trade(
  game: Game,
  { market, port }: { market: Market; port: Port | null },
  hold: Goods,
  good: Good,
  way: Way,
  most: number,
  budget = game.coin,
): GameEvent[] {
  market = termsFor(game, market);
  const has = market.stock[good];
  if (has === undefined || !dealsIn(market, good)) return [];
  const deal = reckon(
    market,
    good,
    way,
    way === "buy" ? most : Math.min(hold[good], most),
    Math.min(game.coin, budget),
  );
  if (!deal.amount) return [];
  const sign = way === "sell" ? 1 : -1;
  market.stock[good] = has + sign * deal.amount;
  hold[good] -= sign * deal.amount;
  game.coin += sign * deal.coin;
  if (port) thank(game, port, good, way, deal.coin);
  if (way === "buy") return [{ type: "bought", good, ...deal }];
  return [{ type: "sold", good, ...deal }, ...gain(game, deal.coin * LEVELS.earns.sold)];
}

export function buy(game: Game, good: Good, amount: number): GameEvent[] {
  const here = trading(game);
  if (!here) return refuse(noPort(game));
  const { market } = here;
  // None to sell, or a good that isn't sold here at all.
  const has = market.stock[good];
  if (has === undefined || has < 1 || !dealsIn(market, good)) return refuse("short");
  const room = roomFor(game, good);
  if (room < 1) return refuse("hold-full");
  if (priceOf(market, good).buy > game.coin) return refuse("no-coin");
  return trade(game, here, game.ship.hold, good, "buy", Math.min(amount, room));
}

export function sell(game: Game, good: Good, amount: number): GameEvent[] {
  const here = trading(game);
  if (!here) return refuse(noPort(game));
  const { market } = here;
  const { hold } = game.ship;
  if (hold[good] < 1) return refuse("short");
  // They have seen enough of it, or it is a good that isn't bought here at all.
  const has = market.stock[good];
  if (has === undefined || priceOf(market, good).sell < 1) return refuse("not-now");
  return trade(game, here, hold, good, "sell", amount);
}

/** Stocks drift back toward what is usual, over the `days` that end now. Home's market too. */
export function passPorts(game: Game, days: number): void {
  const since = game.tick - Math.round(ticksIn(1) * days);
  const home = homeMarket(game);
  const markets: readonly Market[] = home ? [...game.world.ports, home] : game.world.ports;
  for (const good of GOOD_IDS) {
    // Whole units only, each on its own tick, so short waits add up to the same as long ones.
    const arrived = (tick: number) =>
      Math.floor((tick * PORTS.keeps[good]) / (PORTS.settles * ticksIn(1)));
    const moved = arrived(game.tick) - arrived(since);
    if (moved === 0) continue;
    for (const { stock, usual } of markets) {
      const has = stock[good];
      const keeps = usual[good];
      // What a market doesn't deal in never comes in.
      if (has === undefined || keeps === undefined) continue;
      const gap = keeps - has;
      stock[good] = has + Math.sign(gap) * Math.min(moved, Math.abs(gap));
    }
  }
}
