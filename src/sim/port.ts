import { SEA_CLAIMS } from "../content/claiming";
import { DRIVES } from "../content/drives";
import {
  GOOD_IDS,
  type Good,
  type Goods,
  RECIPES,
  type Recipe,
  type RecipeId,
} from "../content/goods";
import { HULLS } from "../content/hulls";
import { PORTS } from "../content/ports";
import { LOCAL } from "../content/reasonable";
import { RULES } from "../content/seas/kopekiya";
import { TEST_GAME } from "../content/test-games";
import { TRADES, type Trade, type TradeId } from "../content/trades";
import { CREW, HULL, RIG } from "../content/tuning";
import { bunker, capacity, cargoWeight, noGoods, roomFor, settleFuel } from "./cargo";
import { mostHands } from "./fittings";
import { type Depot, depotHere, domainOn, inReach, shelve } from "./holdings";
import type { Port } from "./market";
import { powerOf } from "./powers";
import { barToQueue, enqueue } from "./queue";
import { closed, dayOff } from "./seas/blue-effects";
import { firebrand } from "./seas/kopekiya-water";
import { type Game, type GameEvent, type Refusal, refuse } from "./state";
import { effectsOf, endTrade } from "./trades";
import { atCoast, islandById } from "./world";

/** At anchor beside home, where the stores and the workshop are. */
export function atHome(game: Game): boolean {
  return (
    !dayOff(game) && game.ship.anchored && atCoast(islandById(game.world, game.home), game.ship)
  );
}

/** Harbours close during war with their owner or on our day off. */
export function isShut(game: Game, island: number): boolean {
  if (closed(game, island)) return true;
  const theirs = domainOn(game, island);
  return theirs !== null && powerOf(game, theirs.by).terms.kind === "war";
}

/**
 * The port the ship is anchored at, if it is: one that is shut only if there is no other. It keeps
 * its market when the island is yours.
 */
export function portHere(game: Game): Port | null {
  const ports = inReach(game, game.world.ports);
  return ports.find((p) => !isShut(game, p.island)) ?? ports[0] ?? null;
}

/** The same, if it isn't shut. */
export function openPortHere(game: Game): Port | null {
  const port = portHere(game);
  return port && !isShut(game, port.island) ? port : null;
}

/** Why nothing can be done here that takes a port. */
export const noPort = (game: Game): Refusal => (portHere(game) ? "at-war" : "not-in-port");

/** At anchor in any harbour that will have you. */
export function inPort(game: Game): boolean {
  return (
    depotHere(game)?.harbour === true ||
    openPortHere(game) !== null ||
    SEA_CLAIMS.some((sea) => sea.sheltered?.(game))
  );
}

/** Whether the sea is coming in through the hull. In port, somebody else's pump sees to it. */
export const isLeaking = (game: Game): boolean => game.ship.hull < HULL.holed && !inPort(game);

/** What the player has of a good at home and aboard, leaving out the other islands. */
export function owned(game: Game, good: Good): number {
  return game.stores[good] + game.ship.hold[good];
}

/** Everything of a good the player has, on every island and aboard. */
export function ownedEverywhere(game: Game, good: Good): number {
  return game.holdings.reduce((sum, h) => sum + h.stores[good], owned(game, good));
}

/**
 * How much of a good can be used here: what is aboard, and at a depot what is in its stores. A
 * test game is never short of anything that is asked for, wherever it is.
 */
export function toHand(game: Game, good: Good): number {
  const here = (depotHere(game)?.stores[good] ?? 0) + game.ship.hold[good];
  return game.testing ? Math.max(here, TEST_GAME.goods) : here;
}

export function canAfford(game: Game, cost: Partial<Goods>): boolean {
  return (Object.entries(cost) as [Good, number][]).every(([good, n]) => toHand(game, good) >= n);
}

/** Pay from the stores here first, if there are any, then from the hold. A test game pays nothing. */
export function pay(game: Game, cost: Partial<Goods>): void {
  if (game.testing) return;
  const depot = depotHere(game);
  for (const [good, n] of Object.entries(cost) as [Good, number][]) {
    const stored = depot ? -shelve(depot, good, -n) : 0;
    game.ship.hold[good] -= n - stored;
  }
}

export function store(game: Game, good: Good, amount: number): GameEvent[] {
  const depot = depotHere(game);
  if (!depot) return refuse("not-in-port");
  const wanted = Math.min(amount, game.ship.hold[good]);
  const moved = shelve(depot, good, wanted);
  game.ship.hold[good] -= moved;
  return wanted > 0 && moved === 0 ? refuse("no-room") : [];
}

export function load(game: Game, good: Good, amount: number): GameEvent[] {
  const depot = depotHere(game);
  if (!depot) return refuse("not-in-port");
  game.ship.hold[good] -= shelve(depot, good, -Math.min(amount, roomFor(game, good)));
  return [];
}

/** Only an owned depot at anchor can supply the ship. Prefer home in a narrow channel. */
export const storesInReach = depotHere;

/** The net transfer for Q. Never unload and buy back the same supplies. */
export function stowPlan(game: Game, depot: Depot) {
  const { ship } = game;
  const { stores, room } = depot;
  const target = noGoods({ provisions: LOCAL.provisions });
  if (ship.drive === "steam") {
    target.coal = Math.min(LOCAL.fuel, ship.hold.coal + stores.coal);
    target.bitumen = Math.min(LOCAL.fuel - target.coal, ship.hold.bitumen + stores.bitumen);
    target.timber = LOCAL.fuel - target.coal - target.bitumen;
  } else if (ship.drive === "diesel") target.oil = LOCAL.fuel;
  const after = { ...ship.hold };
  for (const good of GOOD_IDS) {
    const change = ship.hold[good] - target[good];
    const moved =
      change < 0
        ? Math.max(change, -stores[good])
        : Math.min(change, Math.max(0, room - stores[good]));
    after[good] -= moved;
  }
  // With full timber shelves, upgrading can push wood into the cargo hold.
  let timber = 0;
  if (ship.drive === "steam") {
    const test = { ...ship, hold: after, bunkeredTimber: 0 };
    const limit = capacity(game);
    while (after.bitumen > ship.hold.bitumen && cargoWeight(test) > limit) after.bitumen--;
    while (after.coal > ship.hold.coal && cargoWeight(test) > limit) after.coal--;
    // Coal already aboard may have to remain as freight when neither shelf has room.
    while (test.bunkeredTimber < Math.min(LOCAL.fuel, after.timber) && cargoWeight(test) > limit)
      test.bunkeredTimber++;
    const fuel = bunker(test);
    timber = fuel.timber;
    target.timber = timber;
    target.coal = fuel.coal;
    target.bitumen = fuel.bitumen;
  }
  const stored: Partial<Goods> = {},
    loaded: Partial<Goods> = {},
    left: Partial<Goods> = {};

  for (const good of GOOD_IDS) {
    const n = ship.hold[good] - after[good];
    if (n > 0) stored[good] = n;
    if (n < 0) loaded[good] = -n;
    if (after[good] > target[good]) left[good] = after[good] - target[good];
  }
  return {
    stored,
    loaded,
    left,
    timber,
    can: Object.keys(stored).length + Object.keys(loaded).length > 0,
  };
}

export function stow(game: Game): GameEvent[] {
  const depot = storesInReach(game);
  if (!depot) return refuse("not-in-port");
  const { stored, loaded, left, timber, can } = stowPlan(game, depot);
  if (!can) return refuse(Object.keys(left).length ? "no-room" : "short");
  for (const good of GOOD_IDS) {
    const change = (stored[good] ?? 0) - (loaded[good] ?? 0);
    game.ship.hold[good] -= shelve(depot, good, change);
  }
  game.ship.bunkeredTimber = timber;
  settleFuel(game.ship);
  return [{ type: "stowed", stored, left, ...(Object.keys(loaded).length ? { loaded } : {}) }];
}

/** Whether this makes a fitting the ship has already. */
export function isFitted(game: Game, id: RecipeId): boolean {
  const { makes }: Recipe = RECIPES[id];
  return "gear" in makes && game.ship.gear.includes(makes.gear);
}

/** What stands in the way of putting a recipe on the queue here, or null if nothing does. */
export function barToCraft(game: Game, recipe: RecipeId): Refusal | null {
  const depot = depotHere(game);
  if (!depot?.workshop) return "not-in-port";
  return barToQueue(game, depot, { recipe });
}

/** Put a recipe on the queue of the workshop here, as often as there is room. The goods go at once. */
export function craft(game: Game, recipe: RecipeId): GameEvent[] {
  const bar = barToCraft(game, recipe);
  if (bar) return refuse(bar);
  const depot = depotHere(game);
  if (!depot) throw new Error("no workshop here");
  enqueue(game, depot, { recipe });
  return [];
}

/** Points of hull or rig that this many go into: on a big ship, there is more of it to mend. */
const spread = (game: Game, points: number): number =>
  points / (HULLS[game.ship.kind].tough * effectsOf(game).mending);

/** Timber needed to make the hull good. */
export function repairCost(game: Game): number {
  return Math.ceil((HULL.max - game.ship.hull) / spread(game, HULL.perTimber));
}

/** What sails are mended with, or whatever else drives the ship. */
export const rigGood = ({ ship }: Pick<Game, "ship">): "canvas" | "metal" =>
  DRIVES[ship.drive].mends;

/** How much of that it takes to make them good. */
function rigCost(game: Game): number {
  return Math.ceil((RIG.max - game.ship.rig) / spread(game, RIG.per[rigGood(game)]));
}

/** Timber for the hull, and canvas for sails or metal for an engine. Or coin for all of it. */
type MendGoods = { timber: number } & { [good in "canvas" | "metal"]?: number };
export type RepairBill = MendGoods | { coin: number };
export type HireBill = { provisions: number } | { coin: number };

/**
 * Whether a harbour charges coin for something that would take these goods. Home never does, and a
 * port that isn't yours always does. One that is takes the goods if you have them.
 */
function chargesCoin(game: Game, goods: Partial<Goods>): boolean {
  if (!portHere(game)) return false;
  const depot = depotHere(game);
  if (!depot?.harbour) return true;
  return depot.holding !== null && !canAfford(game, goods);
}

const coinFor = (game: Game, damage: number) => Math.ceil(damage / spread(game, PORTS.perCoin));

/**
 * What making hull and sails good would take here. With no coin either, a port of yours still does
 * what it can with the goods there are.
 */
export function repairBill(game: Game): RepairBill {
  const { hull, rig } = game.ship;
  const goods: MendGoods = { timber: repairCost(game), [rigGood(game)]: rigCost(game) };
  const penniless = depotHere(game)?.harbour === true && game.coin < 1 && hasSomeOf(game, goods);
  if (penniless || !chargesCoin(game, goods)) return goods;
  return { coin: coinFor(game, HULL.max - hull) + coinFor(game, RIG.max - rig) };
}

/** Whether there is any at all to hand of something these goods still ask for. */
export const hasSomeOf = (game: Game, goods: Partial<Goods>): boolean =>
  (Object.entries(goods) as [Good, number][]).some(([g, n]) => n > 0 && toHand(game, g) > 0);

/** What one more hand costs here. */
export function hireBill(game: Game): HireBill {
  const rate = firebrand(game) ? RULES.hire : 1;
  const goods = { provisions: Math.ceil(CREW.signOn * rate) };
  return chargesCoin(game, goods) ? { coin: Math.ceil(PORTS.signOn * rate) } : goods;
}

/** Mend the hull, then the sails or the works, as far as the goods or the coin go. */
export function repair(game: Game): GameEvent[] {
  if (!inPort(game)) return refuse(noPort(game));
  const { ship } = game;
  if (ship.hull === HULL.max && ship.rig === RIG.max) return refuse("sound-enough");
  return "coin" in repairBill(game) ? mendForCoin(game) : mendForGoods(game);
}

function mendForGoods(game: Game): GameEvent[] {
  const timber = Math.min(repairCost(game), toHand(game, "timber"));
  const good = rigGood(game);
  const rig = Math.min(rigCost(game), toHand(game, good));
  if (timber + rig === 0) return refuse("short");
  pay(game, { timber, [good]: rig });
  mend(game, timber * spread(game, HULL.perTimber), rig * spread(game, RIG.per[good]));
  return [];
}

function mendForCoin(game: Game): GameEvent[] {
  if (game.coin < 1) return refuse("no-coin");
  const hull = Math.min(coinFor(game, HULL.max - game.ship.hull), game.coin);
  const rig = Math.min(coinFor(game, RIG.max - game.ship.rig), game.coin - hull);
  game.coin -= hull + rig;
  const each = spread(game, PORTS.perCoin);
  mend(game, hull * each, rig * each);
  return [];
}

function mend({ ship }: Game, hull: number, rig: number): void {
  ship.hull = Math.min(HULL.max, ship.hull + hull);
  ship.rig = Math.min(RIG.max, ship.rig + rig);
}

export function hire(game: Game): GameEvent[] {
  if (!inPort(game)) return refuse(noPort(game));
  if (game.ship.hands >= mostHands(game.ship)) return refuse("crew-full");
  const bill = hireBill(game);
  if ("coin" in bill) {
    if (game.coin < bill.coin) return refuse("no-coin");
    game.coin -= bill.coin;
  } else {
    if (!canAfford(game, bill)) return refuse("short");
    pay(game, bill);
  }
  game.ship.hands++;
  return [];
}

/** Pay to be rid of a strange trade. Any harbour will see to it. */
export function settle(game: Game, id: TradeId): GameEvent[] {
  if (!inPort(game)) return refuse(noPort(game));
  const { ending }: Trade = TRADES[id];
  if (ending.how !== "pay") throw new Error(`${id} doesn't end by paying`);
  // Already settled: a second click can land before the screen catches up.
  if (!game.trades.some((t) => t.id === id)) return [];
  if (!canAfford(game, ending.goods)) return refuse("short");
  pay(game, ending.goods);
  return endTrade(game, id);
}
