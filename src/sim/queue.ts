import { DRIVE_IDS, REFITS } from "../content/drives";
import { FITTINGS } from "../content/fittings";
import { type Good, RECIPE_IDS, RECIPES, type Recipe, type RecipeId } from "../content/goods";
import { HARBOUR_LEVELS, type HarbourLevel } from "../content/harbour";
import { HULL_IDS, HULLS, type HullClass, type HullId } from "../content/hulls";
import { CATEGORIES, type Category, LEVELS, QUEUE } from "../content/levels";
import { newShip } from "./berth";
import { capacity, cargoWeight } from "./cargo";
import { gain, levelOf } from "./experience";
import { barToFit } from "./fittings";
import { barToBuild } from "./fleet";
import { barToImprove, reachLevel } from "./harbour";
import { type Depot, depotHere, depotOn, shelve } from "./holdings";
import { canAfford, pay } from "./port";
import { barToRefit, fitDrive, fitsHere, savePart } from "./refits";
import { tradePaused } from "./sea-memory";
import { dayOff } from "./seas/blue-effects";
import {
  type Game,
  type GameEvent,
  type Item,
  type Job,
  type Refusal,
  refuse,
  secondsOf,
  ticksIn,
} from "./state";
import { islandById } from "./world";

/**
 * The one queue of a place (T-W03, T-W04, D-078): everything its workshop, its slip and, at home,
 * its builders have been asked for, made in order. The goods are taken when an item is put on. Its
 * days pass only while it is in hand.
 */

/** What every kind of item says of itself in `src/content`. */
type Spec = Pick<Recipe & HullClass & HarbourLevel, "needs" | "days" | "level" | "spaces">;

export function specOf(item: Item): Spec {
  if ("recipe" in item) return RECIPES[item.recipe];
  if ("hull" in item) return HULLS[item.hull];
  if ("drive" in item) return REFITS[item.drive];
  const level = HARBOUR_LEVELS[item.level - 1];
  if (!level) throw new Error(`no harbour level ${item.level}`);
  return level;
}

/** The tab of the workshop an item is under. */
export function categoryOf(item: Item): Category {
  if ("hull" in item || "drive" in item) return "boats";
  if ("level" in item) return "home";
  const { makes }: Recipe = RECIPES[item.recipe];
  if ("good" in makes) return "refined";
  const { slot } = FITTINGS[makes.gear];
  return slot === "arms" ? "weapons" : slot === "gadget" ? "gadgets" : "fittings";
}

/** Whether the work on it is done. A made thing is on nobody's bench, so it never holds up the next. */
export const isMade = ({ ticks }: Pick<Job, "ticks">): boolean => ticks <= 0;

/** Spaces a queue has, at the player's level. */
export const roomOn = (game: Pick<Game, "xp">): number => QUEUE.room(levelOf(game));

/**
 * Spaces of it that are taken. What is made and still there, for want of the ship or of room in
 * the stores, keeps its spaces until it is gone: a queue is never longer than its room.
 */
export const takenOn = (jobs: readonly Job[]): number =>
  jobs.reduce((sum, job) => sum + specOf(job).spaces, 0);

type Queue = Pick<Depot, "jobs" | "benches">;

/** The items being worked on: the first not yet made, as many as there are benches. */
export const inHand = ({ jobs, benches }: Queue): Job[] =>
  jobs.filter((job) => !isMade(job)).slice(0, benches);

/** Those behind them, which nobody has started on. */
export const waitingOn = ({ jobs, benches }: Queue): Job[] =>
  jobs.filter((job) => !isMade(job)).slice(benches);

/** Days of work an item still takes, once it is in hand. */
export const daysLeft = ({ ticks }: Pick<Job, "ticks">): number => ticks / ticksIn(1);

/** Every queue with anything on it: home's, and one for each island held. */
const queues = (game: Game): Depot[] =>
  [
    ...(game.jobs.length > 0 ? [game.home] : []),
    ...game.holdings.filter((h) => h.jobs.length > 0).map((h) => h.island),
  ].map((id) => depotOn(game, id) as Depot);

/** Every hull on a queue, anywhere. None of them is a ship yet. */
export const hullsOrdered = (
  game: Pick<Game, "jobs" | "holdings">,
): Extract<Job, { hull: HullId }>[] =>
  [game.jobs, ...game.holdings.map((h) => h.jobs)].flat().flatMap((j) => ("hull" in j ? [j] : []));

/**
 * What stands in the way of putting an item on a queue, when it is one that could be made there:
 * the player's level, the room left, or the goods. Null if nothing does.
 */
export function barToQueue(
  game: Game,
  { jobs }: Pick<Depot, "jobs">,
  item: Item,
): Extract<Refusal, "level" | "queue-full" | "short"> | null {
  const { level, spaces, needs } = specOf(item);
  if (level > levelOf(game)) return "level";
  if (takenOn(jobs) + spaces > roomOn(game)) return "queue-full";
  return canAfford(game, needs) ? null : "short";
}

/** Put an item at the end of the queue here, and take the goods for it. Nothing is checked. */
export function enqueue(game: Game, { jobs }: Pick<Depot, "jobs">, item: Item, called = ""): void {
  const { needs, days } = specOf(item);
  pay(game, needs);
  const ticks = ticksIn(days);
  if ("recipe" in item) jobs.push({ recipe: item.recipe, ticks });
  else if ("hull" in item) jobs.push({ hull: item.hull, called, ticks });
  else if ("drive" in item) jobs.push({ drive: item.drive, for: game.called, ticks });
  else jobs.push({ level: item.level, ticks });
}

/** Move an item that nobody has started on to another place among those. */
export function moveJob(game: Game, from: number, to: number): GameEvent[] {
  const depot = depotHere(game);
  if (!depot) return refuse("not-in-port");
  const { jobs } = depot;
  const [job, other] = [jobs[from], jobs[to]];
  if (!job || !other || isMade(job) || isMade(other)) return refuse("not-now");
  const waiting = waitingOn(depot);
  if (!waiting.includes(job) || !waiting.includes(other)) return refuse("started");
  jobs.splice(to, 0, ...jobs.splice(from, 1));
  return [];
}

/**
 * Take an item that nobody has started on off the queue, for everything it cost. The goods go back
 * into the stores, and what those have no room for goes aboard. If neither has the room, it stays.
 */
export function unqueue(game: Game, which: number): GameEvent[] {
  const depot = depotHere(game);
  if (!depot) return refuse("not-in-port");
  const job = depot.jobs[which];
  if (!job) return refuse("not-now");
  // An engine that is made and still here can be taken to bits again, or it might never get off the
  // queue: the ship it is for may never come.
  const isSpare = "drive" in job && isMade(job);
  if (isMade(job) && !isSpare) return refuse("not-now");
  if (!isSpare && !waitingOn(depot).includes(job)) return refuse("started");
  // A test game paid nothing for it, so nothing comes back.
  const cost = game.testing ? {} : specOf(job).needs;
  const back = Object.entries(cost) as [Good, number][];
  const { stores, room } = depot;
  // Stores can hold more than their room already, and then they take none of it.
  const fits = (good: Good) => Math.max(0, room - stores[good]);
  const aboard = back.map(([good, n]) => [good, Math.max(0, n - fits(good))] as const);
  const { hold } = game.ship;
  const after = { ...hold };
  for (const [good, n] of aboard) after[good] += n;
  if (aboard.some(([, n]) => n > 0) && cargoWeight({ ...game.ship, hold: after }) > capacity(game))
    return refuse("no-room");
  for (const [good, n] of back) hold[good] += n - shelve(depot, good, n);
  depot.jobs.splice(which, 1);
  return "drive" in job ? savePart(game, job.drive) : [];
}

/** Give up an item that is in hand. Nothing comes back of what it cost, but what nobody can make. */
export function abandonJob(game: Game, which: number): GameEvent[] {
  const depot = depotHere(game);
  if (!depot) return refuse("not-in-port");
  const job = depot.jobs[which];
  if (!job || !inHand(depot).includes(job)) return refuse("not-now");
  depot.jobs.splice(which, 1);
  return "drive" in job ? savePart(game, job.drive) : [];
}

/**
 * One tick of work on every queue, wherever the ship is. A hull that is finished is launched and a
 * level of home's is reached, there and then. What a recipe made is handed over as it always was:
 * goods go into an island's stores as far as there is room, and everything else waits for the ship.
 */
export function passQueues(game: Game): GameEvent[] {
  // Every tick, and most of them with nothing on any queue.
  if (dayOff(game)) return [];
  const busy = queues(game);
  if (busy.length === 0) return [];
  const events: GameEvent[] = [];
  for (const depot of busy) {
    for (const job of inHand(depot)) {
      job.ticks -= 1;
      if (isMade(job)) events.push(...finish(game, depot, job));
    }
  }
  events.push(...collect(game));
  for (const depot of busy)
    if (depot.holding && !waitingForTrade(game, depot)) events.push(...putAway(depot));
  return events;
}
function waitingForTrade(game: Game, depot: Depot) {
  return depot.holding?.link != null && tradePaused(game, depot.island);
}

/** What there is to be learnt from making something. */
const learn = (game: Game, job: Job): GameEvent[] =>
  gain(game, LEVELS.earns.made * specOf(job).spaces);

/** The work on an item is done. */
function finish(game: Game, depot: Depot, job: Job): GameEvent[] {
  const { jobs, island } = depot;
  // It can still be taken off for all it cost, so nothing is learnt from it until it is in a ship.
  if ("drive" in job) return [];
  const earned = learn(game, job);
  if ("recipe" in job) return earned;
  jobs.splice(jobs.indexOf(job), 1);
  if ("level" in job) return [...reachLevel(game, job.level), ...earned];
  const { hull, called } = job;
  const at = islandById(game.world, island);
  const ship = { ...newShip(game.world, at, secondsOf(game), 0, hull), hands: 0 };
  game.laidUp.push({ called, ship, island, ready: game.tick, how: "kept" });
  if (hull === "leviathan" && !game.inner.launched) game.inner.launch ??= { island, called };
  return [{ type: "launched", called, hull, island }, ...earned];
}

/** Goods an island's workshop has made go into its stores, as far as there is room for them. */
function putAway(depot: Depot): GameEvent[] {
  const { jobs, island } = depot;
  const events: GameEvent[] = [];
  for (const job of jobs.filter(isMade))
    if ("recipe" in job && unload(depot, job))
      events.push({ type: "made-at", island, recipe: job.recipe });
  return events;
}

/**
 * Move the goods a job made into the stores beside it. What there is no room for stays with the
 * job, which stays on the queue. Returns whether that was all of it. False for a fitting.
 */
function unload(depot: Depot, job: Extract<Job, { recipe: RecipeId }>): boolean {
  const { makes }: Recipe = RECIPES[job.recipe];
  if (!("good" in makes)) return false;
  const made = job.left ?? makes.amount;
  const left = made - shelve(depot, makes.good, made);
  if (left > 0) job.left = left;
  else depot.jobs.splice(depot.jobs.indexOf(job), 1);
  return left === 0;
}

/**
 * Hand over what the queue here has made, once the ship is there to take it. Goods there is no room
 * for stay on the queue, which gets on with the rest. So does an engine for any other ship, or for this
 * one if it has one like it by now.
 */
export function collect(game: Game): GameEvent[] {
  const depot = depotHere(game);
  if (!depot) return [];
  const events: GameEvent[] = [];
  for (const job of depot.jobs.filter(isMade)) {
    if ("drive" in job) {
      const { ship, called } = game;
      if (job.for !== called || ship.drive === job.drive) continue;
      if (cargoWeight({ ...ship, drive: job.drive }) > capacity(game)) continue;
      const saved = fitDrive(game, job.drive);
      depot.jobs.splice(depot.jobs.indexOf(job), 1);
      events.push({ type: "refitted", called, drive: job.drive }, ...saved, ...learn(game, job));
      continue;
    }
    if (!("recipe" in job)) continue;
    const { makes }: Recipe = RECIPES[job.recipe];
    if ("gear" in makes) {
      // What the ship has no use for waits in the locker, perhaps for another ship.
      (barToFit(game.ship, makes.gear) === null ? game.ship.gear : game.locker).push(makes.gear);
      depot.jobs.splice(depot.jobs.indexOf(job), 1);
    } else if (waitingForTrade(game, depot) || !unload(depot, job)) continue;
    events.push({ type: "job-done", recipe: job.recipe });
  }
  return events;
}

/** Something the place the ship is at could make, and what stands in the way of queueing it now. */
export interface Offered {
  item: Item;
  /** The level of the player's it takes, and the spaces on the queue. */
  level: number;
  spaces: number;
  bar: Refusal | null;
}

/**
 * What a place has on offer, by the workshop's tabs: what the player's level can make, and what
 * the next level will bring, which can't be queued yet. Nothing further off is listed.
 */
export interface Offer {
  can: Record<Category, Offered[]>;
  next: Record<Category, Offered[]>;
}

/** Everything that could ever be made at a place like this one, and what bars each now. */
function madeAt(game: Game, depot: Depot): Offered[] {
  const offered = (item: Item, bar: Refusal | null): Offered => {
    const { level, spaces } = specOf(item);
    return { item, level, spaces, bar };
  };
  const recipes = depot.workshop ? RECIPE_IDS : [];
  const hulls = depot.harbour ? HULL_IDS : [];
  const drives = depot.harbour
    ? DRIVE_IDS.filter((id) => id !== game.ship.drive && fitsHere(game, depot.island, id))
    : [];
  const step = depot.holding ? null : (HARBOUR_LEVELS[game.harbour.level] ?? null);
  return [
    ...recipes.map((recipe) => offered({ recipe }, barToQueue(game, depot, { recipe }))),
    ...hulls.map((hull) => offered({ hull }, barToBuild(game, hull))),
    ...drives.map((drive) => offered({ drive }, barToRefit(game, drive))),
    ...(step ? [offered({ level: game.harbour.level + 1 }, barToImprove(game))] : []),
  ];
}

/** What the place the ship is at has on offer. Null where there is no queue. */
export function offerHere(game: Game): Offer | null {
  const depot = depotHere(game);
  if (!depot) return null;
  const mine = levelOf(game);
  const all = madeAt(game, depot);
  const under = (items: Offered[]) =>
    Object.fromEntries(
      CATEGORIES.map((c) => [c, items.filter(({ item }) => categoryOf(item) === c)]),
    ) as Record<Category, Offered[]>;
  return {
    can: under(all.filter(({ level }) => level <= mine)),
    next: under(all.filter(({ level }) => level === mine + 1)),
  };
}
