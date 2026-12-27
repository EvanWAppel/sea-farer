import { type Good, type Goods, RECIPES, type Recipe, type RecipeId } from "../content/goods";
import { HULLS } from "../content/hulls";
import { TRADES, type Trade, type TradeId } from "../content/trades";
import { CREW, HULL } from "../content/tuning";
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

/** How much of a good is to hand in port: in the stores and aboard. */
export function toHand(game: Game, good: Good): number {
  return game.stores[good] + game.ship.hold[good];
}

export function canAfford(game: Game, cost: Partial<Goods>): boolean {
  return (Object.entries(cost) as [Good, number][]).every(([good, n]) => toHand(game, good) >= n);
}

/** Pay from the stores first, then the hold. */
function pay(game: Game, cost: Partial<Goods>): void {
  for (const [good, n] of Object.entries(cost) as [Good, number][]) {
    const stored = Math.min(n, game.stores[good]);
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

export function repair(game: Game): GameEvent[] {
  if (!atHome(game)) return refuse("not-in-port");
  const timber = Math.min(repairCost(game), toHand(game, "timber"));
  if (timber === 0) return refuse(repairCost(game) === 0 ? "sound-enough" : "short");
  pay(game, { timber });
  game.ship.hull = Math.min(HULL.max, game.ship.hull + timber * HULL.perTimber);
  return [];
}

export function hire(game: Game): GameEvent[] {
  if (!atHome(game)) return refuse("not-in-port");
  if (game.ship.hands >= HULLS[game.ship.kind].maxHands) return refuse("crew-full");
  const cost = { provisions: CREW.signOn };
  if (!canAfford(game, cost)) return refuse("short");
  pay(game, cost);
  game.ship.hands++;
  return [];
}

export function settle(game: Game, id: TradeId): GameEvent[] {
  if (!atHome(game)) return refuse("not-in-port");
  const { ending }: Trade = TRADES[id];
  if (ending.how !== "pay") throw new Error(`${id} doesn't end by paying`);
  // Already settled: a second click can land before the screen catches up.
  if (!game.trades.some((t) => t.id === id)) return [];
  if (!canAfford(game, ending.goods)) return refuse("short");
  pay(game, ending.goods);
  return endTrade(game, id);
}
