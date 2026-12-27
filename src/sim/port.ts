import { type Good, type Goods, RECIPES, type Recipe, type RecipeId } from "../content/goods";
import { HULLS } from "../content/hulls";
import { PORTS } from "../content/ports";
import { TRADES, type Trade, type TradeId } from "../content/trades";
import { CREW, HULL, RIG } from "../content/tuning";
import { roomFor } from "./cargo";
import type { Port } from "./market";
import { type Game, type GameEvent, refuse, ticksIn } from "./state";
import { endTrade } from "./trades";
import { atCoast, islandById } from "./world";

/** At anchor beside home, where the stores and the workshop are. */
export function atHome(game: Game): boolean {
  return game.ship.anchored && atCoast(islandById(game.world, game.home), game.ship);
}

/** The unaligned port the ship is anchored at, if it is. */
export function portHere(game: Game): Port | null {
  if (!game.ship.anchored) return null;
  const { world, ship } = game;
  return world.ports.find((p) => atCoast(islandById(world, p.island), ship)) ?? null;
}

/** At anchor in any harbour that will have you. */
export function inPort(game: Game): boolean {
  return atHome(game) || portHere(game) !== null;
}

/** Everything of a good the player has, in the stores and aboard. */
export function owned(game: Game, good: Good): number {
  return game.stores[good] + game.ship.hold[good];
}

/** How much of a good can be used here: what is aboard, and at home what is in the stores. */
export function toHand(game: Game, good: Good): number {
  return atHome(game) ? owned(game, good) : game.ship.hold[good];
}

export function canAfford(game: Game, cost: Partial<Goods>): boolean {
  return (Object.entries(cost) as [Good, number][]).every(([good, n]) => toHand(game, good) >= n);
}

/** Pay from the hold, but at home from the stores first. */
function pay(game: Game, cost: Partial<Goods>): void {
  const home = atHome(game);
  for (const [good, n] of Object.entries(cost) as [Good, number][]) {
    const stored = home ? Math.min(n, game.stores[good]) : 0;
    game.stores[good] -= stored;
    game.ship.hold[good] -= n - stored;
  }
}

export function store(game: Game, good: Good, amount: number): GameEvent[] {
  if (!atHome(game)) return refuse("not-in-port");
  const n = Math.min(amount, game.ship.hold[good]);
  game.ship.hold[good] -= n;
  game.stores[good] += n;
  return [];
}

export function load(game: Game, good: Good, amount: number): GameEvent[] {
  if (!atHome(game)) return refuse("not-in-port");
  const n = Math.min(amount, game.stores[good], roomFor(game, good));
  game.stores[good] -= n;
  game.ship.hold[good] += n;
  return [];
}

/** Whether this is gear the ship already carries. */
export function isFitted(game: Game, id: RecipeId): boolean {
  const { makes }: Recipe = RECIPES[id];
  return "gear" in makes && game.ship.gear.includes(makes.gear);
}

export function craft(game: Game, id: RecipeId): GameEvent[] {
  if (!atHome(game)) return refuse("not-in-port");
  if (game.job) return refuse("busy");
  if (isFitted(game, id)) return refuse("fitted");
  const recipe: Recipe = RECIPES[id];
  if (!canAfford(game, recipe.needs)) return refuse("short");
  pay(game, recipe.needs);
  game.job = { recipe: id, ready: game.tick + ticksIn(recipe.days) };
  return [];
}

/** Hand over a finished job, once the ship is there to take it. */
export function collect(game: Game): GameEvent[] {
  const { job } = game;
  if (!job || game.tick < job.ready || !atHome(game)) return [];
  const { makes }: Recipe = RECIPES[job.recipe];
  if ("gear" in makes) {
    if (!isFitted(game, job.recipe)) game.ship.gear.push(makes.gear);
  } else game.stores[makes.good] += makes.amount;
  game.job = null;
  return [{ type: "job-done", recipe: job.recipe }];
}

/** Timber needed to make the hull good. */
export function repairCost(game: Game): number {
  return Math.ceil((HULL.max - game.ship.hull) / HULL.perTimber);
}

/** Canvas needed to make the sails good. */
function rigCost(game: Game): number {
  return Math.ceil((RIG.max - game.ship.rig) / RIG.perCanvas);
}

export type RepairBill = { timber: number; canvas: number } | { coin: number };
export type HireBill = { provisions: number } | { coin: number };

/** A port to be charged coin in. Home is never one, even with another harbour in reach. */
const isAbroad = (game: Game) => !atHome(game) && portHere(game) !== null;

const coinFor = (damage: number) => Math.ceil(damage / PORTS.perCoin);

/** What making hull and sails good would take here: goods at home, coin in any other port. */
export function repairBill(game: Game): RepairBill {
  const { hull, rig } = game.ship;
  if (isAbroad(game)) return { coin: coinFor(HULL.max - hull) + coinFor(RIG.max - rig) };
  return { timber: repairCost(game), canvas: rigCost(game) };
}

/** What one more hand costs here. */
export function hireBill(game: Game): HireBill {
  return isAbroad(game) ? { coin: PORTS.signOn } : { provisions: CREW.signOn };
}

/** Mend the hull, then the sails, as far as the goods or the coin go. */
export function repair(game: Game): GameEvent[] {
  if (!inPort(game)) return refuse("not-in-port");
  const { ship } = game;
  if (ship.hull === HULL.max && ship.rig === RIG.max) return refuse("sound-enough");
  return isAbroad(game) ? mendForCoin(game) : mendForGoods(game);
}

function mendForGoods(game: Game): GameEvent[] {
  const timber = Math.min(repairCost(game), toHand(game, "timber"));
  const canvas = Math.min(rigCost(game), toHand(game, "canvas"));
  if (timber + canvas === 0) return refuse("short");
  pay(game, { timber, canvas });
  mend(game, timber * HULL.perTimber, canvas * RIG.perCanvas);
  return [];
}

function mendForCoin(game: Game): GameEvent[] {
  if (game.coin < 1) return refuse("no-coin");
  const hull = Math.min(coinFor(HULL.max - game.ship.hull), game.coin);
  const rig = Math.min(coinFor(RIG.max - game.ship.rig), game.coin - hull);
  game.coin -= hull + rig;
  mend(game, hull * PORTS.perCoin, rig * PORTS.perCoin);
  return [];
}

function mend({ ship }: Game, hull: number, rig: number): void {
  ship.hull = Math.min(HULL.max, ship.hull + hull);
  ship.rig = Math.min(RIG.max, ship.rig + rig);
}

export function hire(game: Game): GameEvent[] {
  if (!inPort(game)) return refuse("not-in-port");
  if (game.ship.hands >= HULLS[game.ship.kind].maxHands) return refuse("crew-full");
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
  if (!inPort(game)) return refuse("not-in-port");
  const { ending }: Trade = TRADES[id];
  if (ending.how !== "pay") throw new Error(`${id} doesn't end by paying`);
  // Already settled: a second click can land before the screen catches up.
  if (!game.trades.some((t) => t.id === id)) return [];
  if (!canAfford(game, ending.goods)) return refuse("short");
  pay(game, ending.goods);
  return endTrade(game, id);
}
