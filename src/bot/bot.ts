import { type Good, type Goods, RECIPES, type Recipe, type RecipeId } from "../content/goods";
import { HULLS } from "../content/hulls";
import { SITE_KINDS } from "../content/sites";
import { TALES } from "../content/tales";
import { CREW, DISC, SIGHT, TICKS_PER_SECOND } from "../content/tuning";
import { capacity, noGoods, roomFor, weightOf } from "../sim/cargo";
import { levelOf } from "../sim/experience";
import { type Command, type Game, newGame, step } from "../sim/game";
import { dist, polar, type Vec } from "../sim/geometry";
import { sailToward } from "../sim/pilot";
import { atHome, isFitted, owned, repairCost } from "../sim/port";
import { moodOf, type Site, siteInReach } from "../sim/sites";
import { isHeld, type TaleId } from "../sim/state";
import { wayOut } from "../sim/tales";
import { atCoast, coastRadius, islandById } from "../sim/world";
import { canGo, deal, flee, type Hunter, hunt, newHunter } from "./hunt";
import { shelter } from "./shelter";

/**
 * A plain player for measuring balance. It knows only what a player would: charted islands and
 * known sites. It never dawdles, so a person takes longer.
 */
export interface Bot {
  /** Gear to make, in order. */
  plan: RecipeId[];
  /** Leave a site when it reaches this mood: 1 is timid, 2 is careful, 3 never leaves. */
  nerve: 1 | 2 | 3;
  goal: Goal | null;
  /** Islands and regions already looked over. */
  visited: number[];
  searched: number[];
  /** Ships lost, as far as it has noticed. */
  losses: number;
  /** What it does with itself once the plan is made, if it is to go on. */
  hunter: Hunter | null;
}

type Goal = { at: Vec } & (
  | { for: "site"; site: number }
  | { for: "home" }
  | { for: "look"; near: number; island?: number; region?: number }
);

export const newBot = (plan: RecipeId[], nerve: Bot["nerve"] = 2): Bot => ({
  plan,
  nerve,
  goal: null,
  visited: [],
  searched: [],
  losses: 0,
  hunter: null,
});

const THINK_TICKS = 5;
/** Share of the disc's radius beyond which a skiff may not get back against a bad wind. */
const TOO_FAR = 0.78;
/** The same for anything with more sail on it than a cutter. */
const FARTHER = 0.82;
/** Whether this ship can get to a place, without going into water too deep for it, and back. */
export const safe = (at: Vec, { ship, world }: Pick<Game, "ship" | "world">) => {
  const swift = HULLS[ship.kind].minHands >= HULLS.sloop.minHands;
  if (Math.hypot(at.x, at.y) >= DISC.radius * (swift ? FARTHER : TOO_FAR)) return false;
  return canGo({ ship, world }, at);
};
export const RAW: Partial<Record<Good, RecipeId>> = {
  planks: "planks",
  canvas: "canvas",
  metal: "metal",
};

/** Everything still to be gathered for the plan, counting what is stored, aboard and being made. */
const shopping = (game: Game, plan: RecipeId[]): Goods =>
  toGather(
    game,
    plan.map((id) => RECIPES[id].needs),
  );

/** What has to be gathered to end up with all of these goods, once the workshop has done its part. */
export function toGather(game: Game, lots: readonly Partial<Goods>[]): Goods {
  const have = noGoods();
  for (const id of Object.keys(have) as Good[]) have[id] = owned(game, id);
  for (const job of game.jobs) {
    if (!("recipe" in job)) continue;
    const { makes }: Recipe = RECIPES[job.recipe];
    if ("good" in makes) have[makes.good] += job.left ?? makes.amount;
  }

  const missing = noGoods();
  const need = (good: Good, n: number): void => {
    const used = Math.min(n, have[good]);
    have[good] -= used;
    const short = n - used;
    const from = RAW[good];
    if (short === 0) return;
    if (!from) {
      missing[good] += short;
      return;
    }
    const recipe: Recipe = RECIPES[from];
    if (!("good" in recipe.makes)) throw new Error(`${from} makes no goods`);
    const batches = Math.ceil(short / recipe.makes.amount);
    have[good] += batches * recipe.makes.amount - short;
    for (const [g, each] of Object.entries(recipe.needs) as [Good, number][])
      need(g, each * batches);
  };
  for (const lot of lots) for (const [g, n] of Object.entries(lot) as [Good, number][]) need(g, n);
  return missing;
}

/**
 * Whether home's workshop has anything to make, or to hand over. The bot asks for one thing at a
 * time, as it did when that was all a workshop could do.
 */
export const isBusy = ({ jobs }: Pick<Game, "jobs">): boolean =>
  jobs.some((job) => "recipe" in job);

/** What home's workshop has made and not handed over, if anything. */
export const isReady = ({ jobs }: Pick<Game, "jobs">): boolean =>
  jobs.some((job) => "recipe" in job && job.ticks <= 0);

/** Whether the workshop would take this on: it wants a level, and somebody who hasn't it gets on with something else. */
export const mayMake = (game: Pick<Game, "xp">, id: RecipeId): boolean =>
  RECIPES[id].level <= levelOf(game);

/** Whether there is enough for this, once everything aboard is home, and it is allowed. */
const canMake = (game: Game, id: RecipeId) =>
  mayMake(game, id) &&
  (Object.entries(RECIPES[id].needs) as [Good, number][]).every(([g, n]) => owned(game, g) >= n);

/** The next job worth starting: the first planned gear, or whatever it is short of. */
function nextJob(game: Game, plan: RecipeId[]): RecipeId | null {
  for (const id of plan) {
    if (canMake(game, id)) return id;
    for (const [good, n] of Object.entries(RECIPES[id].needs) as [Good, number][]) {
      const from = RAW[good];
      if (from && owned(game, good) < n && canMake(game, from)) return from;
    }
  }
  return null;
}

/** Leave a card alone: what they give isn't what is being measured, and a person can say no as well. */
export function walkOn(id: TaleId): Command {
  const choice = wayOut(TALES[id]);
  if (choice === null) throw new Error(`there is no way out of ${id}`);
  return { type: "choose", choice };
}

/** Where to anchor to reach a site: a little off its stretch of coast. */
export function anchorage(game: Game, site: Site): Vec {
  if (site.island === null) return site;
  const island = islandById(game.world, site.island);
  return offCoast(game, island.id, Math.atan2(site.y - island.y, site.x - island.x));
}

export function offCoast(game: Game, id: number, angle: number): Vec {
  const island = islandById(game.world, id);
  const off = polar(angle, coastRadius(island, angle) + 90);
  return { x: island.x + off.x, y: island.y + off.y };
}

export const nearest = <T extends Vec>(items: T[], to: Vec): T | undefined =>
  items.reduce<T | undefined>((a, b) => (!a || dist(b, to) < dist(a, to) ? b : a), undefined);

function goHome(game: Game): Goal {
  const home = islandById(game.world, game.home);
  const angle = Math.atan2(game.ship.y - home.y, game.ship.x - home.x);
  return { for: "home", at: offCoast(game, home.id, angle) };
}

function chooseGoal(game: Game, bot: Bot): Goal {
  const { ship, world } = game;
  const plan = bot.plan.filter((id) => !isFitted(game, id));
  const missing = shopping(game, plan);
  const hungry = ship.hold.provisions < ship.hands * CREW.eats;
  if (hungry) missing.provisions = 6;
  const wanted = (Object.keys(missing) as Good[]).filter((g) => missing[g] > 0);
  const full = weightOf(ship.hold) > capacity(game) * 0.75;
  if (wanted.length === 0 || full) return goHome(game);

  const open = world.sites.filter(
    (s) =>
      s.known &&
      safe(s, game) &&
      !isHazardous(game, s) &&
      s.shutUntil === null &&
      s.stock >= 5 &&
      moodOf(s) === 0 &&
      wanted.includes(SITE_KINDS[s.kind].good) &&
      roomFor(game, SITE_KINDS[s.kind].good) > 1,
  );
  const site = nearest(open, ship);
  if (site) return { for: "site", site: site.id, at: anchorage(game, site) };
  // Take what there is home before going exploring.
  if (nextJob(game, plan) && !isBusy(game) && weightOf(ship.hold) > 15) return goHome(game);
  const island = nearest(
    world.islands.filter(
      (i) => i.seen && safe(i, game) && i.region !== 0 && !bot.visited.includes(i.id),
    ),
    ship,
  );
  if (island) {
    const angle = Math.atan2(ship.y - island.y, ship.x - island.x);
    return { for: "look", at: offCoast(game, island.id, angle), near: 200, island: island.id };
  }
  // Nothing left in sight. The regions are on the chart from the start, so try the nearest new one.
  const region = nearest(
    world.regions.filter((r) => r.ring !== "hub" && safe(r, game) && !bot.searched.includes(r.id)),
    ship,
  );
  return region ? { for: "look", at: region, near: 690, region: region.id } : goHome(game);
}

function inHarbour(game: Game, bot: Bot): Command[] | null {
  const plan = bot.plan.filter((id) => !isFitted(game, id));
  const { hold } = game.ship;
  const orders: Command[] = [];
  for (const good of Object.keys(hold) as Good[])
    if (good !== "provisions" && hold[good] > 0) orders.push({ type: "store", good, amount: 999 });
  if (game.stores.provisions > 0 && hold.provisions < 10)
    orders.push({ type: "load", good: "provisions", amount: 10 - hold.provisions });
  if (game.ship.hull < 70 && owned(game, "timber") >= repairCost(game))
    orders.push({ type: "repair" });
  if (orders.length > 0) return orders;

  const job = nextJob(game, plan);
  if (!isBusy(game) && job) return [{ type: "craft", recipe: job }];
  const missing = shopping(game, plan);
  // Nothing left to fetch: wait for the workshop.
  if (isBusy(game) && Object.values(missing).every((n) => n === 0)) return [];
  return null;
}

/** Whatever it was only going to look at when it lost the ship isn't worth another. */
function thinkAgain(game: Game, bot: Bot): void {
  const { goal } = bot;
  bot.losses = game.losses;
  bot.goal = null;
  if (goal?.for !== "look") return;
  if (goal.island !== undefined) bot.visited.push(goal.island);
  if (goal.region !== undefined) bot.searched.push(goal.region);
}

/** The orders for now, by what it wants and what the weather lets it have. */
export const think = (game: Game, bot: Bot): Command[] => shelter(game, decide(game, bot));

function decide(game: Game, bot: Bot): Command[] {
  if (game.losses > bot.losses) thinkAgain(game, bot);
  if (game.tale) return [walkOn(game.tale.id)];
  const armed = isFitted(game, "muskets");
  const urgent = deal(game, armed) ?? flee(game, armed);
  if (urgent) return urgent;
  if (bot.hunter && !isBusy(game) && bot.plan.every((id) => isFitted(game, id)))
    return hunt(game, bot.hunter);
  const { ship, world } = game;
  for (const i of world.islands)
    if (dist(i, ship) - i.reach < SIGHT.site - 400 && !bot.visited.includes(i.id))
      bot.visited.push(i.id);
  for (const r of world.regions)
    if (dist(r, ship) < 700 && !bot.searched.includes(r.id)) bot.searched.push(r.id);

  if (atHome(game)) {
    const orders = inHarbour(game, bot);
    if (orders) return orders;
    if (bot.goal && atGoal(game, bot.goal)) bot.goal = null;
  }
  if (game.work) {
    const site = world.sites[game.work.site] as Site;
    const good = SITE_KINDS[site.kind].good;
    const plan = bot.plan.filter((id) => !isFitted(game, id));
    const enough = shopping(game, plan)[good] === 0 && good !== "provisions";
    const fed = good === "provisions" && ship.hold.provisions >= 12;
    if (moodOf(site) < bot.nerve && !enough && !fed) return [];
    bot.goal = null;
  }
  // Working stopped by itself, or never started: look for something else.
  if (bot.goal?.for === "site" && ship.anchored && atGoal(game, bot.goal)) bot.goal = null;
  // On arriving somewhere only to look, there is nothing to stop for.
  if (bot.goal?.for === "look" && atGoal(game, bot.goal)) bot.goal = null;
  bot.goal ??= chooseGoal(game, bot);
  if (atGoal(game, bot.goal)) {
    if (!ship.anchored) return [{ type: "anchor", down: true }];
    // Dropping anchor starts the work, but a fight, say, stops it.
    return bot.goal.for === "site" ? [{ type: "work", on: true }] : [];
  }
  return sailToward(game, wayRound(game, bot.goal.at));
}

/** Room to leave beside a hazard. */
const WIDE = 120;

/** Whether a place is in the reach of a hazard that is on the chart. */
const isHazardous = ({ world }: Game, at: Vec): boolean =>
  world.hazards.some((h) => h.known && dist(h, at) < h.reach);

/** Where to steer for to get to a place, so as to go round whatever hazard on the chart is in the way. */
export function wayRound({ ship, world }: Pick<Game, "ship" | "world">, to: Vec): Vec {
  const far = dist(ship, to);
  if (far === 0) return to;
  const [ux, uy] = [(to.x - ship.x) / far, (to.y - ship.y) / far];
  let first = { along: far, at: to };
  for (const h of world.hazards) {
    const room = h.reach + WIDE;
    // Already in it, or going to it, there is no way round.
    if (!h.known || dist(h, ship) < h.reach || dist(h, to) < h.reach) continue;
    const along = (h.x - ship.x) * ux + (h.y - ship.y) * uy;
    if (along <= 0 || along >= first.along) continue;
    const off = { x: ship.x + ux * along - h.x, y: ship.y + uy * along - h.y };
    const by = Math.hypot(off.x, off.y);
    if (by >= room) continue;
    // Past it on the side it is already nearer to, unless there is no coming back from there.
    const side = by > 1 ? { x: off.x / by, y: off.y / by } : { x: -uy, y: ux };
    const wide = h.reach + WIDE * 1.5;
    const sides = [wide, -wide].map((w) => ({ x: h.x + side.x * w, y: h.y + side.y * w }));
    const at = sides.find((side) => safe(side, { ship, world }));
    if (at) first = { along, at };
  }
  return first.at;
}

function atGoal(game: Game, goal: Goal): boolean {
  if (goal.for === "site") return siteInReach(game)?.id === goal.site;
  if (goal.for === "home") return atCoast(islandById(game.world, game.home), game.ship);
  return dist(goal.at, game.ship) < goal.near;
}

export interface Report {
  seed: string;
  /** Minutes at normal speed until each planned thing was fitted, or null if it never was. */
  minutes: (number | null)[];
  losses: number;
  trades: number;
  trips: number;
  hungry: boolean;
  knocks: number;
  /** Where the bot was when it got nowhere for five minutes, if it did. */
  stuck: string | null;
  /** Meetings with pirates that ended in paying. */
  tolls: number;
  fights: Record<"won" | "lost" | "fled" | "they-fled" | "they-sank" | "tended", number>;
  /** Minutes until it took a bigger ship, or null if it never did. */
  bigger: number | null;
  coin: number;
}

/** Play one planet until the plan is done, and a bigger ship taken if `hunting`, or time runs out. */
export function play(
  seed: string,
  plan: RecipeId[],
  nerve: Bot["nerve"] = 2,
  limit = 120,
  hunting = false,
): Report {
  const game = newGame(seed);
  const bot = newBot(plan, nerve);
  if (hunting) bot.hunter = newHunter();
  const report: Report = {
    seed,
    minutes: plan.map(() => null),
    losses: 0,
    trades: 0,
    trips: 0,
    hungry: false,
    knocks: 0,
    stuck: null,
    tolls: 0,
    fights: { won: 0, lost: 0, fled: 0, "they-fled": 0, "they-sank": 0, tended: 0 },
    bigger: null,
    coin: 0,
  };
  let docked = true;
  let still = { x: 0, y: 0, tick: 0 };
  while (game.tick < limit * 60 * TICKS_PER_SECOND) {
    const orders = think(game, bot);
    if (orders.some((o) => o.type === "pay-toll")) report.tolls++;
    const events = step(game, orders);
    // The clock stands still for talking and fighting, and so do these.
    for (let i = 1; i < THINK_TICKS && !isHeld(game); i++) events.push(...step(game, []));
    for (const e of events) {
      if (e.type === "trade") report.trades++;
      if (e.type === "hungry") report.hungry = true;
      if (e.type === "aground" && e.damage > 1) report.knocks++;
      if (e.type === "refused") throw new Error(`${seed}: the bot was refused: ${e.why}`);
      if (e.type === "battle-over") report.fights[e.how]++;
      if (e.type === "spoils" && e.choose === "commandeer")
        report.bigger ??= game.tick / TICKS_PER_SECOND / 60;
      if (e.type === "job-done") {
        const at = plan.indexOf(e.recipe);
        if (at >= 0) report.minutes[at] ??= game.tick / TICKS_PER_SECOND / 60;
      }
    }
    // Moving, working and waiting for the workshop are all getting somewhere.
    const { ship, tick } = game;
    if (isBusy(game) || game.work || dist(still, ship) > 300)
      still = { x: ship.x, y: ship.y, tick };
    if (tick - still.tick > 5 * 60 * TICKS_PER_SECOND) {
      const goal = JSON.stringify(bot.goal);
      report.stuck = `minute ${Math.round(tick / 1800)}, ${goal}, ${JSON.stringify(ship)}`;
      break;
    }
    if (atHome(game) && !docked) report.trips++;
    docked = atHome(game);
    if (report.minutes.every((m) => m !== null) && (!hunting || report.bigger !== null)) break;
  }
  report.losses = game.losses;
  report.coin = game.coin;
  return report;
}
