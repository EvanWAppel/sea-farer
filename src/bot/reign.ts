import { HABIT_IDS, type HabitId, LOYALTY } from "../content/captains";
import { TICKS_PER_SECOND } from "../content/tuning";
import { newShip } from "../sim/berth";
import { passCaptains } from "../sim/captains";
import { passTerms } from "../sim/dealings";
import { givePassage } from "../sim/deep-passage";
import { type Game, newGame, step } from "../sim/game";
import { dist } from "../sim/geometry";
import { holdingOn, takeIsland } from "../sim/holdings";
import { passPowers } from "../sim/powers";
import { passRaids } from "../sim/raids";
import { controlled } from "../sim/regions";
import { forcesOn, passHoldings } from "../sim/stability";
import { type GameEvent, type Holding, isHeld } from "../sim/state";
import { hear, newLandlord, rule } from "./empire";
import { type Ambition, DAY, handsFor, type Landlord, landAt } from "./outlook";

const THINK_TICKS = 5;
const MINUTE = 60 * TICKS_PER_SECOND;

export type Cause = "hunger" | "neglect" | "bare" | "raids";
/** "taken" is by a power, however well it was looked after. */
export type Loss = Cause | "taken";

/** The days, from the start of the game, on which it got somewhere for the first time. */
export interface Progress {
  /** By how many regions it controlled. There is nothing for a number it started with, or never had. */
  regions: number[];
  /** When it answered the machine, which is the end of the story. */
  answered: number | null;
}

export interface Reign {
  seed: string;
  islands: number | null;
  /** Minutes until the first muskets, and from there to the first island and to all of them. */
  armed: number;
  first: number | null;
  reached: number | null;
  /** The most it held at once, how many it had at the end, and how many days it went on for. */
  most: number;
  held: number;
  days: number;
  /** How each island it claimed was claimed. */
  ways: Record<Holding["how"], number>;
  /** What each island that was lost was lost to. */
  lost: { cause: Loss; day: number }[];
  raids: { came: number; met: number; won: number; held: number };
  /** Share of its time spent on each sort of errand. */
  time: Record<string, number>;
  /** Coin made in a day, after costs, and from sales alone. */
  coin: number;
  sales: number;
  /** Coin made and spent in a day, by the order that did it. */
  purse: Record<string, number>;
  /** Regions controlled at the end, and minutes from the start of the game to the first. */
  regions: number;
  region: number | null;
  progress: Progress;
  /** Ships lost, and the last errand if it got nowhere for a long time. */
  wrecks: number;
  stuck: string | null;
  refused: string[];
  /** Captains it had at the end, those that left, and what each was thinking then. */
  captains: { had: number; left: number; loyalty: number };
}

/** Play until the first muskets are aboard. The same for every size of empire, so it is done once. */
export function arm(
  seed: string,
  limit = 90,
  game: Game = newGame(seed),
): { game: Game; me: Landlord } {
  givePassage(game);
  const me = newLandlord({ islands: 0, ways: [], builds: [] });
  while (game.tick < limit * MINUTE && !game.ship.gear.includes("muskets")) turn(game, me);
  return { game, me };
}

/** Write down how far it got by what happened on a day, and return how many regions that leaves it. */
export function follow(progress: Progress, regions: number, e: GameEvent, day: number): number {
  if (e.type === "won") progress.answered ??= day;
  if (e.type === "region-lost") return regions - 1;
  if (e.type !== "region-won") return regions;
  progress.regions[regions + 1] ??= day;
  return regions + 1;
}

/**
 * Hand the bot the nearest islands to home, each with the hands it wants and a week's food, to ask
 * only whether it can keep them. The one place where anything happens except by an order.
 */
export function endow(game: Game, islands: number): void {
  const { world, home } = game;
  const near = world.islands
    .filter((i) => i.id !== home && world.regions[i.region]?.ring !== "hub")
    .filter((i) => !world.ports.some((p) => p.island === i.id))
    .sort((a, b) => dist(a, landAt(game, home)) - dist(b, landAt(game, home)));
  for (const { id } of near.slice(0, islands)) {
    landAt(game, id).seen = true;
    takeIsland(game, id, "outpost");
    const holding = holdingOn(game, id) as Holding;
    holding.garrison = handsFor(game, holding);
    holding.stores.provisions = 10;
  }
}

/** The same with captains, each at home in a skiff. Those for patrols come first, armed and manned. */
export function endowCaptains(game: Game, captains: number, patrols: number): void {
  for (let i = 0; i < captains; i++) {
    const manned = i < patrols ? { hands: 5, gear: ["muskets" as const] } : { hands: 1 };
    const at = { ...newShip(game.world, landAt(game, game.home), 0, 0), ...manned };
    const habit = HABIT_IDS[i % HABIT_IDS.length] as HabitId;
    const id = game.nextCaptain++;
    const [island, ready, loyalty] = [game.home, game.tick, LOYALTY.starts];
    const idle = { leg: null, order: null, offer: null, owed: 0, ready, loyalty };
    game.captains.push({
      id,
      name: `No. ${id}`,
      habit,
      called: `No. ${id}`,
      ship: at,
      island,
      ...idle,
    });
  }
}

/** One thought, and the time until the next one. The clock stands still for talking and fighting. */
export function turn(game: Game, me: Landlord, purse: Record<string, number> = {}): GameEvent[] {
  const orders = rule(game, me);
  const before = game.coin;
  const events = step(game, orders);
  const [order] = orders;
  if (order && game.coin !== before) {
    const what = "good" in order && order.good === "provisions" ? `${order.type} food` : order.type;
    purse[what] = (purse[what] ?? 0) + game.coin - before;
  }
  for (let i = 1; i < THINK_TICKS && !isHeld(game); i++) events.push(...step(game, []));
  return events;
}

/** Ticks between one look at what is wearing the islands down and the next. It is slow to change. */
const LOOKS = 60;

/** Build an empire and look after it for this many days. Uses up the game. */
export function reign({ game, me }: ReturnType<typeof arm>, want: Ambition, days: number): Reign {
  me.want = want;
  const began = game.tick;
  const minutes = (since: number) => (game.tick - since) / MINUTE;
  const report: Reign = {
    seed: game.seed,
    islands: want.islands,
    armed: minutes(0),
    first: null,
    reached: null,
    most: 0,
    held: 0,
    days,
    ways: { agreement: 0, outpost: 0, force: 0 },
    lost: [],
    raids: { came: 0, met: 0, won: 0, held: 0 },
    time: {},
    coin: -game.coin,
    sales: 0,
    purse: {},
    regions: 0,
    region: null,
    progress: { regions: [], answered: null },
    wrecks: -game.losses,
    stuck: null,
    refused: [],
    captains: { had: 0, left: 0, loyalty: 0 },
  };
  /** Points each island has lost to each cause since it was last calm. */
  const blame = new Map<number, Record<Cause, number>>();
  let still = { x: 0, y: 0, tick: game.tick };
  let looked = game.tick;
  let ours = controlled(game).filter(Boolean).length;
  while (game.tick < began + days * DAY) {
    const from = game.tick;
    const events = turn(game, me, report.purse);
    const why = me.errand?.why ?? "none";
    report.time[why] = (report.time[why] ?? 0) + (game.tick - from) / (days * DAY);
    if (game.tick - looked >= LOOKS) {
      keepBlame(game, blame, (game.tick - looked) / DAY);
      looked = game.tick;
    }
    hear(game, me, events);
    for (const e of events) {
      if (e.type === "refused") report.refused.push(`${e.why} on ${JSON.stringify(me.errand)}`);
      if (e.type === "captain-gone") report.captains.left++;
      if (e.type === "sold") report.sales += e.coin / days;
      if (e.type === "claimed") {
        report.first ??= minutes(began);
        report.ways[e.how]++;
      }
      if (e.type === "raid-coming") report.raids.came++;
      if (e.type === "battle-joined" && game.stake?.what === "raid") report.raids.met++;
      if (e.type === "region-won") report.region ??= minutes(0);
      ours = follow(report.progress, ours, e, game.tick / DAY);
      if (e.type === "raid") {
        if (e.held) report.raids.held++;
        else {
          const mine = blame.get(e.island);
          if (mine) mine.raids += 22;
        }
      }
      if (e.type === "holding-lost" && e.why === "revolt") {
        const [cause] = Object.entries(blame.get(e.island) ?? {}).sort(
          (a, b) => b[1] - a[1],
        )[0] as [Cause, number];
        report.lost.push({ cause, day: (game.tick - began) / DAY });
      } else if (e.type === "holding-lost" && e.why !== null)
        report.lost.push({ cause: "taken", day: (game.tick - began) / DAY });
    }
    report.most = Math.max(report.most, game.holdings.length);
    if (want.islands !== null && game.holdings.length >= want.islands)
      report.reached ??= minutes(began);
    const { ship, tick } = game;
    if (game.work || dist(still, ship) > 300) still = { x: ship.x, y: ship.y, tick };
    if (tick - still.tick > 6 * MINUTE && !report.stuck)
      report.stuck = `minute ${Math.round(minutes(0))}: ${JSON.stringify({ e: me.errand, p: me.project, coin: game.coin, ship })}`;
  }
  for (const [what, coin] of Object.entries(report.purse))
    report.purse[what] = Math.round((coin / days) * 10) / 10;
  report.captains.had = game.captains.length;
  report.captains.loyalty = game.captains.reduce(
    (sum, c) => sum + c.loyalty / game.captains.length,
    0,
  );
  report.held = game.holdings.length;
  report.coin = (report.coin + game.coin) / days;
  report.wrecks += game.losses;
  report.regions = ours;
  return report;
}

/** An island that was let go, by nobody going there. */
export interface Gone {
  /** Days after everybody left, and how long before that its first and last warnings came. */
  day: number;
  first: number | null;
  warned: number | null;
  /** How far it is from home, in units. */
  far: number;
}

/**
 * Sail away for good, and see what happens. Only the islands are played, which is far quicker, and
 * with `others`, the powers and the captains too, who are most of what an empire with offices has to fear.
 */
export function desert(game: Game, days: number, others = false): Gone[] {
  // At sea by the hub, where it can't turn up for anything.
  Object.assign(game.ship, { x: 0, y: 0, anchored: false });
  const stride = TICKS_PER_SECOND / 2;
  const began = game.tick;
  const grumbled = new Map<number, number>();
  // Whoever was on the way already had been announced.
  const coming = game.holdings.filter((h) => h.raid).map((h) => [h.island, began] as const);
  const warned = new Map<number, number>(coming);
  const since = (tick: number | undefined) =>
    tick === undefined ? null : (game.tick - tick) / DAY;
  const gone: Gone[] = [];
  while (game.tick < began + days * DAY && game.holdings.length > 0) {
    game.tick += stride;
    const passed = stride / DAY;
    const events = [...passHoldings(game, passed), ...passRaids(game, passed)];
    if (others)
      events.push(
        ...passCaptains(game, passed),
        ...passPowers(game, passed),
        ...passTerms(game, passed),
      );
    for (const e of events) {
      if (e.type === "stage" && e.worse && e.stage === "grumbling")
        grumbled.set(e.island, game.tick);
      if (e.type === "stage" && e.worse && e.stage === "unrest") warned.set(e.island, game.tick);
      if (e.type !== "holding-lost") continue;
      gone.push({
        day: (game.tick - began) / DAY,
        first: since(grumbled.get(e.island)),
        warned: since(warned.get(e.island)),
        far: dist(landAt(game, e.island), landAt(game, game.home)),
      });
    }
  }
  return gone;
}

function keepBlame(game: Game, blame: Map<number, Record<Cause, number>>, days: number): void {
  for (const h of game.holdings) {
    let mine = blame.get(h.island);
    if (!mine || h.stage === "calm") {
      if (!mine || Object.values(mine).some((n) => n > 0))
        blame.set(h.island, { hunger: 0, neglect: 0, bare: 0, raids: 0 });
      mine = blame.get(h.island);
    }
    if (!mine) continue;
    for (const { what, by } of forcesOn(game, h)) {
      if (what === "hungry") mine.hunger -= by * days;
      if (what === "forgotten") mine.neglect -= by * days;
      if (what === "bare") mine.bare -= by * days;
    }
  }
}
