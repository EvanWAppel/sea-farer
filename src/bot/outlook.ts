import { GOOD_IDS, GOODS, type Good, type Goods, type RecipeId } from "../content/goods";
import { type BuildingId, CLAIM, GUARD, RAIDS, STABILITY, SUPPLY } from "../content/holdings";
import { HULLS, type HullId } from "../content/hulls";
import { PORTS } from "../content/ports";
import { CREW, DAY_SECONDS } from "../content/tuning";
import { noGoods, roomIn, weightOf } from "../sim/cargo";
import type { Game } from "../sim/game";
import { dist, type Vec } from "../sim/geometry";
import { askingPrice, roomAt } from "../sim/holdings";
import { type Port, priceOf } from "../sim/market";
import { isTended } from "../sim/offices";
import { isShut, owned } from "../sim/port";
import { militiaOf } from "../sim/raids";
import { outerBand, regionOf } from "../sim/regions";
import { windIn } from "../sim/relics";
import { appetiteOf, daysLeft } from "../sim/stability";
import { type Holding, secondsOf, ticksIn } from "../sim/state";
import { islandById } from "../sim/world";
import { type Bot, safe, toBurn, toGather } from "./bot";
import { pantry, payroll, servedBy } from "./captains";
import { isThreatened } from "./envoys";
import type { Hunter } from "./hunt";
import type { War } from "./war";

/** What sort of empire to build. */
export interface Ambition {
  /** Islands to hold, or null to go on for as long as the ones it has are comfortable. */
  islands: number | null;
  /** Ways of claiming it may use. */
  ways: Holding["how"][];
  /** What to build on each island once there are enough of them, in order. */
  builds: BuildingId[];
  /** Captains to have, and how many of those are to patrol. The rest carry supplies. */
  captains?: number;
  patrols?: number;
  /**
   * Go on taking regions, one after another, with an office in each, and a bigger ship to do it with.
   * Islands anywhere else are not worth the trouble.
   */
  campaign?: boolean;
  /** Put what trade makes into the next ship up, one after another, as far as home can build them. */
  trades?: boolean;
}

/** The bot once it is armed: a landlord with one ship. It knows what a player would have seen. */
export interface Landlord {
  want: Ambition;
  /** Sees to the first muskets. */
  armer: Bot;
  /** Boats it is after, or has given up on, in a campaign. */
  hunter: Hunter;
  errand: Errand | null;
  /** The last errand it set out on, and when. */
  out: { errand: Errand; since: number } | null;
  /** The harbour it has begun to stock up in. It sells nothing more there, or it would go round in circles. */
  stocked: number | null;
  project: Project | null;
  /** What each harbour was like when it was last there. */
  notes: Record<number, PortNote>;
  /** Regions it has been to have a look at. */
  searched: number[];
  /** Islands that have lost a raid, and want walls. */
  sacked: number[];
  /** When it last finished each errand, so as not to run the same one in circles. */
  done: Record<string, number>;
  /** The fewest days any island has left, and when that was worked out. */
  comfort: { tick: number; days: number };
  /** The war it is in, or means to be, when the last one ended, and when it last thought about it. */
  war: War | null;
  peace: number;
  mused: number;
}

/** Somewhere to go, and why. */
export type Errand = { at: Vec; why: Why } & (
  | { island: number; site: null }
  | { island: null; site: number }
  | { island: null; site: null }
);
export type Why =
  | "visit"
  | "raid"
  | "food"
  | "mend"
  | "claim"
  | "build"
  | "kit"
  | "earn"
  | "look"
  | "middle"
  | "fuel";

/** Something to put together the goods for, and then to go and do. */
export type Project = { island: number; needs: Partial<Goods> } & (
  | { what: "claim"; how: Holding["how"] }
  | { what: "build"; building: BuildingId }
  | { what: "fit"; gear: RecipeId }
  | { what: "ship"; hull: HullId }
);

interface PortNote {
  tick: number;
  goodwill: number;
  militia: number;
  stock: Goods;
  sells: Goods;
  /** What it paid the first time, before anybody had sold it a hold full. */
  usual: Goods;
}

export const DAY = ticksIn(1);
/** Share of its top speed a ship makes good toward a place, dead upwind and dead downwind. */
const MAKES_GOOD = { upwind: 0.2, downwind: 0.5 };
/** Days of food to leave on an island: when there is coin for it, and when there isn't. */
const LARDER = { ample: 13, lean: 7 };
/** Days of it to keep aboard, and with coin to spare: every call for more takes about half a day. */
const PACKS = { usual: 2.5, rich: 4 };
/** Coin that is needed to make more. */
export const CAPITAL = 80;
export const entries = (goods: Partial<Goods>) => Object.entries(goods) as [Good, number][];

export const landAt = (game: Game, id: number) => islandById(game.world, id);

/** Days it takes to sail between two places on the wind there is now, more or less. */
export function daysBetween(game: Game, a: Vec, b: Vec): number {
  const heading = Math.atan2(b.y - a.y, b.x - a.x);
  const off = heading - windIn(game.world, a, secondsOf(game), heading).to;
  const { upwind, downwind } = MAKES_GOOD;
  const share = upwind + ((downwind - upwind) * (1 + Math.cos(off))) / 2;
  return dist(a, b) / (HULLS[game.ship.kind].speed * share * DAY_SECONDS);
}

/** Coin at which it can afford to feed a crew that is mostly for show. */
const RICH = 250;
/** Share of its berths a ship has filled when it goes out, before that and after. A pirate asks less of a full one. */
const CREWED = { rich: 0.75, poor: 0.5 };

/** Hands it won't sail with fewer than, if it can help it. */
export function crewKept({ ship, coin }: Game): number {
  const { minHands, maxHands } = HULLS[ship.kind];
  const share = CREWED[coin >= RICH ? "rich" : "poor"];
  return Math.max(3, minHands + 1, Math.floor(maxHands * share));
}

/** Food for the crew itself. */
export const crewFood = ({ ship, coin }: Game): number =>
  Math.ceil(ship.hands * CREW.eats * PACKS[coin >= RICH ? "rich" : "usual"]);

/** Food with which the crew can't put off looking for more. */
export const lastFood = ({ ship }: Game): number => ship.hands * CREW.eats;

/** What a campaign is fought from. One more of them, laid up at home, is for when this one is lost. */
export const FLAGSHIP: HullId = "sloop";

/** Hands an island needs to feel safe. Walls save some of them, unless a power could come for it. */
export function handsFor(game: Game, holding: Holding): number {
  const guard = GUARD[outerBand(game, regionOf(game, holding.island))];
  if (!holding.buildings.includes("fort") || isThreatened(game, holding)) return guard;
  return Math.ceil(guard / RAIDS.fort);
}

/** Provisions an island ought to have in store: none, where an office sees to that. */
export function larderFor(game: Game, holding: Holding): number {
  if (isTended(game, regionOf(game, holding.island))) return 0;
  const { perDay, grows } = appetiteOf(game, holding);
  const more = Math.max(0, handsFor(game, holding) - holding.garrison) * SUPPLY.hand;
  const days = game.coin > CAPITAL ? LARDER.ample : LARDER.lean;
  return Math.min(roomAt(holding, game), Math.ceil(Math.max(0, perDay + more - grows) * days) + 1);
}

/** Provisions the islands it feeds itself are short of, between them. */
export function foodAfield(game: Game): number {
  const served = servedBy(game);
  const own = game.holdings.filter((h) => !served.includes(h));
  return own.reduce((sum, h) => sum + Math.max(0, larderFor(game, h) - h.stores.provisions), 0);
}

/** The same, with what the shared pantry needs. */
export const foodOwed = (game: Game): number =>
  foodAfield(game) + Math.max(0, pantry(game) - game.stores.provisions);

/** Provisions aboard that the crew can spare. */
export const spareFood = (game: Game): number =>
  Math.max(0, game.ship.hold.provisions - crewFood(game));

/** Days of food left before the shared stock needs attention. */
const MANAGES = 1;

/** Days until something goes wrong on an island that a visit now could prevent. */
export function dueIn(game: Game, holding: Holding): number {
  const missing = handsFor(game, holding) - holding.garrison;
  const hands = missing > 0 && game.ship.hands > crewKept(game) ? 0.5 : Number.POSITIVE_INFINITY;
  return Math.min(spoilsIn(game, holding), hands);
}

/** Days until an island goes hungry, or thinks itself forgotten. Never, where an office sees to it. */
export function spoilsIn(game: Game, holding: Holding): number {
  if (isTended(game, regionOf(game, holding.island))) return Number.POSITIVE_INFINITY;
  const { lasts } = appetiteOf(game, holding);
  // Somebody else is seeing to it, unless it is about to go wrong.
  if (servedBy(game).includes(holding) && lasts > MANAGES) return Number.POSITIVE_INFINITY;
  const seen =
    holding.link !== null || holding.buildings.includes("hall")
      ? Number.POSITIVE_INFINITY
      : STABILITY.lately - (game.tick - holding.visited) / DAY;
  return Math.min(lasts - 1, seen);
}

/** The fewest days any island has left. Working it out is slow, so it only looks now and then. */
export function comfort(game: Game, me: Landlord): number {
  if (game.tick - me.comfort.tick > DAY / 4 || me.comfort.tick === 0)
    me.comfort = {
      tick: game.tick,
      days: Math.min(
        STABILITY.foresees,
        ...game.holdings.map((h) => daysLeft(game, h) ?? STABILITY.foresees),
      ),
    };
  return me.comfort.days;
}

/** Look round a harbour and write it down. */
export function note(game: Game, me: Landlord, port: Port): void {
  const sells = noGoods();
  for (const good of GOOD_IDS) sells[good] = priceOf(port, good).sell;
  me.notes[port.island] = {
    tick: game.tick,
    goodwill: port.goodwill,
    militia: militiaOf(game, port.island),
    stock: { ...port.stock },
    sells,
    usual: me.notes[port.island]?.usual ?? sells,
  };
}

/** Harbours on the chart that can be got back from. */
export const harbours = (game: Game): number[] =>
  game.world.ports
    .filter((p) => !isShut(game, p.island))
    .map((p) => landAt(game, p.island))
    .filter((i) => i.seen && safe(i, game))
    .map((i) => i.id);

/** How far things have settled there since the last visit, from 0 to 1. */
const settled = (game: Game, { tick }: PortNote) =>
  Math.min(1, (game.tick - tick) / (PORTS.settles * DAY));

/** What a harbour probably pays for one of these now. */
export function guessPrice(game: Game, me: Landlord, port: number, good: Good): number {
  const known = me.notes[port];
  if (!known) return GOODS[good].value * (1 - PORTS.cut);
  return known.sells[good] + (known.usual[good] - known.sells[good]) * settled(game, known);
}

/** How many of a good a harbour probably has. */
export function guessStock(game: Game, me: Landlord, port: number, good: Good): number {
  const known = me.notes[port];
  if (!known) return PORTS.keeps[good] / 2;
  const more = (PORTS.keeps[good] - known.stock[good]) * settled(game, known);
  return known.stock[good] + Math.max(0, more);
}

/** How far it looks for a buyer: a day or so in a skiff, and in whatever a campaign is fought from. */
const NEARBY = 8000;
const AFAR = 14_000;

/** The most any harbour within a day or so of here, but not `but`, probably pays for one. */
export function bestPrice(game: Game, me: Landlord, good: Good, but: number | null = null): number {
  let best = 0;
  for (const id of harbours(game)) {
    if (id === but || dist(landAt(game, id), game.ship) > (me.want.campaign ? AFAR : NEARBY))
      continue;
    best = Math.max(best, guessPrice(game, me, id, good));
  }
  return best;
}

/** Days of food left somewhere before that comes first. */
export const HUNGRY = 4;

/** Days until the first island runs out of food. */
export const hungriest = (game: Game): number =>
  Math.min(...game.holdings.map((h) => appetiteOf(game, h).lasts), Number.POSITIVE_INFINITY);

/** Cargo that isn't food, or there to burn, or wanted for the project in hand. */
export function forSale(game: Game, me: Landlord): Goods {
  const goods = { ...game.ship.hold };
  goods.provisions = Math.max(0, goods.provisions - crewFood(game) - foodOwed(game) - 8);
  for (const good of ["coal", "timber"] as const)
    goods[good] = Math.max(0, goods[good] - toBurn(game, good));
  // Nobody is let go hungry for the sake of some timber.
  const raw = hungriest(game) < HUNGRY ? {} : rawFor(game, me);
  for (const wanted of [me.project?.needs ?? {}, raw])
    for (const [good, n] of entries(wanted))
      if (good !== "provisions") goods[good] = Math.max(0, goods[good] - n);
  return goods;
}

/** The raw goods that the project will take, whether or not it has them yet. */
function rawFor(game: Game, me: Landlord): Goods {
  const none = { timber: 0, fibre: 0, ore: 0 };
  const stores = { ...game.stores, ...none };
  const ship = { ...game.ship, hold: { ...game.ship.hold, ...none } };
  return toGather({ ...game, stores, ship }, [me.project?.needs ?? {}]);
}

/** Things that are cheap in one harbour and dear in another. */
export interface Route {
  from: number;
  profit: number;
  /** Days for the whole trip, starting from here. */
  days: number;
}

/** Goods bought for a trip, with the coin and the room there is, and what they should make. */
function cargoFor(game: Game, me: Landlord, from: number, to: number, room: number): number {
  let [coin, left, profit] = [Math.max(0, game.coin - payroll(game) - 20), room, 0];
  const goods = GOOD_IDS.map((good) => ({
    good,
    buy: guessPrice(game, me, from, good) * 1.18,
    sell: guessPrice(game, me, to, good),
  })).filter(({ good, buy, sell }) => good !== "provisions" && buy * 1.6 < sell);
  for (const { good, buy, sell } of goods.sort((a, b) => b.sell / b.buy - a.sell / a.buy)) {
    const most = Math.min(guessStock(game, me, from, good) / 2, left / GOODS[good].weight);
    const n = Math.floor(Math.min(most, coin / (buy * 1.3)));
    coin -= n * buy * 1.3;
    left -= n * GOODS[good].weight;
    profit += n * (sell * 0.8 - buy * 1.25);
  }
  return profit;
}

/** The round of two harbours that pays best for its time, with everything one can sell the other. */
function bestTrade(game: Game, me: Landlord): Route | null {
  const known = harbours(game).filter((id) => me.notes[id]);
  const room = roomIn(game.ship) * 0.8 - weightOf(game.ship.hold);
  let best: Route | null = null;
  for (const from of known) {
    const a = landAt(game, from);
    const there = daysBetween(game, game.ship, a);
    for (const to of known) {
      if (from === to) continue;
      const days = there + daysBetween(game, a, landAt(game, to)) + 0.15;
      const profit = cargoFor(game, me, from, to, room);
      if (profit / days > (best ? best.profit / best.days : 0)) best = { from, profit, days };
    }
  }
  return best;
}

/** The trade between two harbours it knows that pays best for its time, with the coin there is. */
export function bestRoute(game: Game, me: Landlord): Route | null {
  if (me.want.campaign) return bestTrade(game, me);
  const known = harbours(game).filter((id) => me.notes[id]);
  const room = roomIn(game.ship) * 0.8;
  let best: Route | null = null;
  for (const from of known)
    for (const to of known) {
      if (from === to) continue;
      const a = landAt(game, from);
      const days = daysBetween(game, game.ship, a) + daysBetween(game, a, landAt(game, to)) + 0.15;
      for (const good of GOOD_IDS) {
        const buy = guessPrice(game, me, from, good) * 1.18;
        const sell = guessPrice(game, me, to, good);
        if (good === "provisions" || buy * 1.6 > sell) continue;
        const most = Math.min(guessStock(game, me, from, good) / 2, room / GOODS[good].weight);
        const n = Math.floor(Math.min(most, Math.max(0, game.coin - 20) / (buy * 1.3)));
        const profit = n * (sell * 0.8 - buy * 1.25);
        if (profit / days > (best ? best.profit / best.days : 0)) best = { from, profit, days };
      }
    }
  return best;
}

/** What a harbour would probably pay for all of it. Each one sold makes the next one cheaper. */
export function guessTakings(game: Game, me: Landlord, port: number, goods: Goods): number {
  let sum = 0;
  for (const [good, n] of entries(goods)) {
    // No harbour deals in it.
    if (PORTS.keeps[good] === 0) continue;
    const glut = Math.max(0.35, 1 - n / PORTS.keeps[good] / 2);
    sum += n * guessPrice(game, me, port, good) * glut;
  }
  return sum;
}

/** What a harbour asks for coming over, by the last goodwill it showed. Null if it would not. */
export function offer(me: Landlord, port: number): number | null {
  const goodwill = me.notes[port]?.goodwill ?? 0;
  return goodwill < CLAIM.goodwill ? null : askingPrice(goodwill);
}

/** What goods cost over what they are worth when a lot of them are bought, and fetch when they are sold. */
const BOUGHT = 1.25;
const SOLD = 0.8;

/** Whether it could pay for all this: with what it has of it, its coin, and whatever else it could sell but food. */
export function canPay(game: Game, needs: Partial<Goods>): boolean {
  const left = GOOD_IDS.reduce((sum, good) => {
    if (good === "provisions") return sum;
    const over = owned(game, good) - (needs[good] ?? 0);
    return sum + over * GOODS[good].value * (over < 0 ? BOUGHT : SOLD);
  }, game.coin);
  return left >= 0;
}
