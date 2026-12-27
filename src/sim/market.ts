import { GOOD_IDS, GOODS, type Good, type Goods } from "../content/goods";
import { CLAIM } from "../content/holdings";
import { PORTS } from "../content/ports";
import { type NewsId, OPINION } from "../content/powers";
import { SITE_KINDS } from "../content/sites";
import { SITES } from "../content/tuning";
import { roomFor } from "./cargo";
import { please } from "./dealings";
import { dist } from "./geometry";
import { domainOn } from "./holdings";
import { noPort, openPortHere } from "./port";
import { int, pick, type Rng } from "./rng";
import { weighted } from "./sites";
import { type Applicant, type Game, type GameEvent, type Person, refuse, ticksIn } from "./state";
import type { Island, Ring, World } from "./world";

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

type OuterRing = Exclude<Ring, "hub">;
type Land = Pick<World, "regions" | "islands" | "home">;

/** What home's own waters give, whatever the planet. */
const HOME_GOODS: readonly Good[] = SITES.starters.map((kind) => SITE_KINDS[kind].good);

export function makePorts(rng: Rng, world: Land): Port[] {
  const places = harbours(rng, world);
  const home = world.islands.find((i) => i.id === world.home);
  if (!home) throw new Error("no home island");
  const [nearest] = places.toSorted((a, b) => dist(a.island, home) - dist(b.island, home));
  return places.map((place) => {
    const { island, ring } = place;
    const makes = draw(rng, PORTS.made[ring], int(rng, ...PORTS.makes), []);
    // Whatever you gather first can be sold to whoever you meet first.
    const first = place === nearest ? [pick(rng, without(HOME_GOODS, makes))] : [];
    const more = int(rng, ...PORTS.lacks) - first.length;
    const lacks = [...first, ...draw(rng, PORTS.wanted[ring], more, [...makes, ...first])];
    const usual = Object.fromEntries(
      GOOD_IDS.map((good) => [
        good,
        Math.ceil(PORTS.keeps[good] * standing(good, makes, lacks, "stock")),
      ]),
    ) as Goods;
    return {
      island: island.id,
      makes,
      lacks,
      stock: { ...usual },
      usual,
      goodwill: CLAIM.starts,
    };
  });
}

/** Which islands have a harbour: a few of the larger ones in each region but the hub. */
function harbours(rng: Rng, world: Land): { island: Island; ring: OuterRing }[] {
  return world.regions.flatMap(({ id, ring }) => {
    if (ring === "hub") return [];
    const [fewest, most] = PORTS.harbours[ring];
    const wanted = int(rng, fewest, most);
    const free = world.islands
      .filter((i) => i.region === id && i.id !== world.home)
      .sort((a, b) => b.reach - a.reach)
      .slice(0, PORTS.largest);
    const chosen: { island: Island; ring: OuterRing }[] = [];
    while (chosen.length < wanted && free.length > 0) {
      const [island] = free.splice(int(rng, 0, free.length - 1), 1);
      chosen.push({ island: island as Island, ring });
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
function priceAt(port: Port, good: Good, level: number): Record<Way, number> {
  const crowd = (1 + level / port.usual[good]) / 2;
  const usual = GOODS[good].value * standing(good, port.makes, port.lacks, "price");
  const news = port.news?.good === good ? port.news.times : 1;
  const fair = usual * news * crowd ** -PORTS.curve;
  const buy = Math.max(1, Math.round(fair * (1 + PORTS.cut)));
  return { buy, sell: Math.min(buy - 1, Math.round(fair * (1 - PORTS.cut))) };
}

/** What one more of this costs to buy here, and what one fetches, in whole coins. */
export function priceOf(port: Port, good: Good): { buy: number; sell: number } {
  const stock = port.stock[good];
  return { buy: priceAt(port, good, stock).buy, sell: priceAt(port, good, stock + 1).sell };
}

/** Go through up to `most` units one at a time, as the price moves. Changes nothing. */
function reckon(port: Port, good: Good, way: Way, most: number, purse: number) {
  const stock = port.stock[good];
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
export function quote(port: Port, good: Good, way: Way, amount: number): number {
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
  warm(port, coin * rate * (liked ? 1 : -1));
  // Whoever holds the place feels the same, a little.
  const theirs = domainOn(game, port.island);
  if (theirs) please(game, theirs.by, coin * OPINION.trade * (liked ? 1 : -1));
}

export function buy(game: Game, good: Good, amount: number): GameEvent[] {
  const port = openPortHere(game);
  if (!port) return refuse(noPort(game));
  if (port.stock[good] < 1) return refuse("short");
  const room = roomFor(game, good);
  if (room < 1) return refuse("hold-full");
  if (priceOf(port, good).buy > game.coin) return refuse("no-coin");
  const deal = reckon(port, good, "buy", Math.min(amount, room), game.coin);
  port.stock[good] -= deal.amount;
  game.ship.hold[good] += deal.amount;
  game.coin -= deal.coin;
  thank(game, port, good, "buy", deal.coin);
  return [{ type: "bought", good, ...deal }];
}

export function sell(game: Game, good: Good, amount: number): GameEvent[] {
  const port = openPortHere(game);
  if (!port) return refuse(noPort(game));
  const { hold } = game.ship;
  if (hold[good] < 1) return refuse("short");
  if (priceOf(port, good).sell < 1) return refuse("not-now");
  const deal = reckon(port, good, "sell", Math.min(amount, hold[good]), Number.POSITIVE_INFINITY);
  port.stock[good] += deal.amount;
  hold[good] -= deal.amount;
  game.coin += deal.coin;
  thank(game, port, good, "sell", deal.coin);
  return [{ type: "sold", good, ...deal }];
}

/** Stocks drift back toward what is usual, over the `days` that end now. */
export function passPorts(game: Game, days: number): void {
  const since = game.tick - Math.round(ticksIn(1) * days);
  for (const good of GOOD_IDS) {
    // Whole units only, each on its own tick, so short waits add up to the same as long ones.
    const arrived = (tick: number) =>
      Math.floor((tick * PORTS.keeps[good]) / (PORTS.settles * ticksIn(1)));
    const moved = arrived(game.tick) - arrived(since);
    if (moved === 0) continue;
    for (const { stock, usual } of game.world.ports) {
      const gap = usual[good] - stock[good];
      stock[good] += Math.sign(gap) * Math.min(moved, Math.abs(gap));
    }
  }
}
