import type { Good, Goods } from "../content/goods";
import {
  BONUSES,
  BUILDINGS,
  CLAIM,
  COMFORT,
  GUARD,
  RAIDS,
  STABILITY,
  STAGES,
  type Stage,
  SUPPLY,
} from "../content/holdings";
import { ANSWERS } from "../content/hub";
import { LEVELS } from "../content/levels";
import { rules as nobles } from "../content/seas/much-obliged-words";
import { OLD_MAN } from "../content/seas/reasonable";
import { T, TENA } from "../content/seas/tena";
import { SITE_KINDS } from "../content/sites";
import { LANDING } from "../content/tuning";
import { gain, levelOf } from "./experience";
import { holdingLost } from "./fleet";
import type { Vec } from "./geometry";
import { bewary, roomAt } from "./holdings";
import { coinDue, duesOf, isTended, passOffices, payLasts } from "./offices";
import { raidOdds } from "./raids";
import { bonusOf, controlled, controls, landOf, outerBand, regionOf } from "./regions";
import { loyalEverywhere, tradePaused, written } from "./sea-memory";
import { dayOff } from "./seas/blue-effects";
import { cursed } from "./seas/much-obliged-water";
import { treeStopped } from "./seas/reasonable";
import type { Site } from "./sites";
import { type Game, type GameEvent, type Holding, ticksIn } from "./state";
import { atCoast, type Island } from "./world";

/** Something moving an island's stability, in points a day. The screens turn each into words. */
export interface Force {
  what:
    | "fed"
    | "hungry"
    | "visited"
    | "forgotten"
    | "guarded"
    | "bare"
    | "region"
    | "calm"
    | "resentful"
    | "stretched";
  by: number;
}

const DAY = ticksIn(1);
/** Ticks at a time when looking ahead. Coarser than the game, and close enough to it. */
const STRIDE = ticksIn(1 / 24);

const daysSince = (game: Pick<Game, "tick">, tick: number) => (game.tick - tick) / DAY;

/** What a stretch of time on an island needs to know about where it is. */
interface Place {
  region: number;
  /** Whether the player controls the region. Slow to ask for every island. */
  ours: boolean;
  /** Whether an office is open there, so that its islands feed each other and are visited. */
  tended: boolean;
  /** Share of the island's sites that give food. */
  garden: number;
  /** How much faster than it would it loses standing, for being one of too many. */
  strain: number;
}

/** A meal is due and there is nothing to make it from. */
export function isHungry(holding: Holding, game?: Game): boolean {
  return (
    (game && holding.link !== null ? game.stores : holding.stores).provisions < 1 &&
    holding.meal >= 1
  );
}

/** Whether anybody is working or paying. Not where raids are to be expected. */
export const isWorking = ({ stability, stage }: Holding) =>
  stability >= STABILITY.falls.raids && (stage === "calm" || stage === "grumbling");

function appetite({ garrison }: Holding, { region, ours }: Pick<Place, "region" | "ours">): number {
  const share = ours && bonusOf(region) === "larder" ? BONUSES.larder.appetite : 1;
  return (SUPPLY.island + SUPPLY.hand * garrison) * share;
}

/** Provisions the island grows in a day. */
const harvest = (holding: Holding, { garden }: Pick<Place, "garden">) =>
  isWorking(holding) ? SUPPLY.makes * garden : 0;

/** Daily draw on shared provisions after each island eats its own harvest. */
function networkMeals(game: Game, except: Holding) {
  const ours = controlled(game);
  const shares = gardensIn(game);
  let draw = 0;
  for (const h of game.holdings) {
    if (h.link === null || h.island === except.island) continue;
    const region = regionOf(game, h.island);
    draw += Math.max(
      0,
      appetite(h, { region, ours: ours[region] === true }) -
        harvest(h, { garden: shares[h.island] ?? 0 }),
    );
  }
  return draw;
}

/** How hungry it is, from 0 to 1: the share of its appetite that nothing covers. */
function hungerOf(game: Game, holding: Holding, place: Place): number {
  if (!isHungry(holding, game)) return 0;
  return Math.max(0, 1 - harvest(holding, place) / appetite(holding, place));
}

/** What having been seen or forgotten does, in points a day. The next three are the same for theirs. */
function visiting(game: Game, { visited, buildings, link }: Holding): number {
  const late = Math.ceil(daysSince(game, visited) - STABILITY.lately);
  if (link !== null || late <= 0 || buildings.includes("hall")) return STABILITY.visited;
  return Math.max(STABILITY.forgotten, STABILITY.each * late);
}

/** Hands and walls, against what an island this far out wants before it feels safe. */
function guarding(game: Game, holding: Holding, region: number): number {
  return guardOn(game, holding, region) >= 1 ? STABILITY.guarded : STABILITY.bare;
}

/** Hands and walls, as a share of what an island this far out ought to have. */
export function guardOn(
  game: Game,
  { garrison, buildings, island }: Holding,
  region = regionOf(game, island),
): number {
  const worth = garrison * (buildings.includes("fort") ? RAIDS.fort : 1);
  return worth / GUARD[outerBand(game, region)];
}

const resenting = (game: Game, { how, since, island }: Holding) =>
  (game.seas[TENA]?.facts.ending === "conquered" &&
  game.world.regions[regionOf(game, island)]?.name === TENA
    ? T.resent
    : 0) +
  (game.claims.forced.includes(island) ||
  (how === "force" && daysSince(game, since) < STABILITY.resents)
    ? STABILITY.resentful
    : 0);

const calming = (region: number, ours: boolean) =>
  ours && bonusOf(region) === "calm" ? BONUSES.calm.stability : 0;

/**
 * How many islands the player has to keep an eye on, and how many they can with ease. Any number can
 * be held: the rest are looked after a little worse, all of them alike.
 */
export function islandsMinded(game: Pick<Game, "holdings" | "offices" | "world" | "xp">): {
  held: number;
  most: number;
} {
  const held = game.holdings.filter(
    ({ island }) => !game.offices.open.includes(regionOf(game, island)),
  ).length;
  return { held, most: COMFORT.islands + COMFORT.perLevel * levelOf(game) };
}

/** How much faster those islands go downhill, from 0 to `COMFORT.most`. */
export function strainOn(game: Parameters<typeof islandsMinded>[0]): number {
  const { held, most } = islandsMinded(game);
  return Math.min(COMFORT.most, COMFORT.strains * Math.max(0, held - most));
}

/**
 * What that adds. It only makes a loss worse: one that is well kept stays so, however many there are.
 * So does one that an office looks after, which never has a loss to make worse.
 */
const straining = (net: number, { strain }: Place): number => Math.min(0, net) * strain;

/** All the forces together. The game wants this for every island twice a second, so it makes no list. */
function driftOf(game: Game, holding: Holding, place: Place): number {
  const { region, ours } = place;
  const hunger = hungerOf(game, holding, place);
  const feeding = STABILITY.fed * (1 - hunger) + STABILITY.hungry * hunger;
  const near = ours ? STABILITY.region + calming(region, ours) : 0;
  const own = feeding + visiting(game, holding) + guarding(game, holding, region);
  const net = own + near + resenting(game, holding);
  return net + straining(net, place);
}

/** Everything moving this island's stability now. Their sum is the change in a day. */
export function forcesOn(game: Game, holding: Holding): Force[] {
  const place = placeOf(game, holding.island);
  const { region, ours } = place;
  const hunger = hungerOf(game, holding, place);
  const seen = visiting(game, holding);
  const safe = guarding(game, holding, region);
  const forces: Force[] = [
    { what: "fed", by: STABILITY.fed * (1 - hunger) },
    { what: "hungry", by: STABILITY.hungry * hunger },
    { what: seen < 0 ? "forgotten" : "visited", by: seen },
    { what: safe < 0 ? "bare" : "guarded", by: safe },
    { what: "region", by: ours ? STABILITY.region : 0 },
    { what: "calm", by: calming(region, ours) },
    { what: "resentful", by: resenting(game, holding) },
  ];
  const net = forces.reduce((sum, f) => sum + f.by, 0);
  forces.push({ what: "stretched", by: straining(net, place) });
  return forces.filter((f) => f.by !== 0);
}

/** The worst of what is wrong there, or null if nothing is. Being one of too many only makes something else worse. */
export function troubleOn(game: Game, holding: Holding): Force | null {
  const wrong = forcesOn(game, holding).filter((f) => f.by < 0 && f.what !== "stretched");
  return wrong.toSorted((a, b) => a.by - b.by)[0] ?? null;
}

/**
 * Provisions it eats in a day, how many of those it grows itself, how many the rest of the region
 * brings, and days until it goes hungry at this rate: Infinity if those are all of them.
 */
export function appetiteOf(
  game: Game,
  holding: Holding,
): { perDay: number; grows: number; given: number; lasts: number } {
  const place = placeOf(game, holding.island);
  const perDay = appetite(holding, place);
  const grows = Math.min(perDay, harvest(holding, place));
  const given = place.tended && holding.link === null ? perDay - grows : 0;
  const meals =
    (holding.link === null ? holding.stores : game.stores).provisions + 1 - holding.meal;
  const others = holding.link === null ? 0 : networkMeals(game, holding);
  const lasts = grows + given < perDay ? meals / (perDay - grows + others) : Infinity;
  return { perDay, grows, given, lasts };
}

/** What the sites on an island give, in the order of its sites. */
export function madeOn(
  game: Pick<Game, "world"> & Partial<Pick<Game, "seas">>,
  island: number,
): Good[] {
  const { world } = game;
  const stopped =
    game.seas && treeStopped({ seas: game.seas }) && landOf(game, island).name === OLD_MAN;
  return world.sites
    .filter((s) => s.island === island && !(stopped && s.kind === "timber"))
    .map((s) => SITE_KINDS[s.kind].good);
}

/** What `gardensIn` last worked out for each planet's list of sites, and how many it had then. */
const counted = new WeakMap<readonly Site[], { sites: number; shares: number[] }>();

/**
 * Share of the sites on each island that give food, by its id. Sites keep their island and kind for
 * good, so a planet is only counted once: the game asks twice a second.
 */
function gardensIn({ world: { sites } }: Pick<Game, "world">): readonly number[] {
  const known = counted.get(sites);
  if (known?.sites === sites.length) return known.shares;
  const shares: number[] = [];
  for (const { island } of sites) {
    if (island === null) continue;
    const here = sites.filter((s) => s.island === island);
    const food = here.filter((s) => SITE_KINDS[s.kind].good === "provisions");
    shares[island] = food.length / here.length;
  }
  counted.set(sites, { sites: sites.length, shares });
  return shares;
}

function placeOf(game: Game, island: number): Place {
  const region = regionOf(game, island);
  const garden = gardensIn(game)[island] ?? 0;
  const [ours, tended] = [controls(game, region), isTended(game, region)];
  return { region, ours, tended, garden, strain: strainOn(game) };
}

/**
 * Days until it is lost if nothing changes and nobody goes there, or null if that is far off. Of
 * raids, it counts only one by a power that is on its way and more likely than not to get through.
 * The rest are chance, and can't end an island by themselves. An office is open until its pay runs out.
 */
export function daysLeft(game: Game, holding: Holding): number | null {
  const { stores, buildings, island } = holding;
  const copy = { ...holding, stores: { ...stores }, buildings: [...buildings] };
  const holdings = game.holdings.map((h) => (h.island === island ? copy : h));
  const later: Game = { ...game, stores: { ...game.stores }, holdings };
  const place = placeOf(later, island);
  const paid = place.tended ? payLasts(game) : 0;
  const others = holding.link === null ? 0 : networkMeals(game, holding);
  let eaten = 0;
  while (daysSince(later, game.tick) < STABILITY.foresees) {
    later.tick += STRIDE;
    if (place.tended && daysSince(later, game.tick) > paid) {
      later.offices = { ...later.offices, open: [] };
      Object.assign(place, { tended: false, strain: strainOn(later) });
    }
    eaten += (others * STRIDE) / DAY;
    later.stores.provisions = Math.max(0, later.stores.provisions - Math.floor(eaten));
    eaten -= Math.floor(eaten);
    const { stage } = copy;
    tend(later, copy, place, STRIDE / DAY, []);
    if (hasRevolted(later, copy)) return daysSince(later, game.tick);
    const { raid } = copy;
    if (raid?.by && later.tick >= raid.lands) {
      if (raidOdds(later, copy, raid) < RAIDS.doomed) return daysSince(later, game.tick);
      copy.raid = null;
    }
    if (copy.stage === stage) continue;
    place.ours = controls(later, place.region);
    place.tended = isTended(later, place.region);
  }
  return null;
}

/** At its coast. Most islands are nowhere near, which one look along the x axis usually shows. */
const isBeside = (land: Island, at: Vec) =>
  Math.abs(land.x - at.x) <= land.reach + LANDING && atCoast(land, at);

/** Eating, making, building, paying and stability, for every island held, over a stretch of time. */
export function passHoldings(game: Game, days: number): GameEvent[] {
  const { ship, world } = game;
  const ours = controlled(game);
  const gardens = gardensIn(game);
  payTithes(game, days, ours);
  const official = passOffices(game, days, ours);
  // As they are now: one that is lost on the way through eases the rest from the next time on.
  const strain = strainOn(game);
  const events: GameEvent[] = [];
  for (const holding of [...game.holdings]) {
    const land = landOf(game, holding.island);
    const { region } = land;
    if (ship.anchored && isBeside(land, ship)) holding.visited = game.tick;
    const garden = gardens[holding.island] ?? 0;
    const tended = game.offices.open.includes(region);
    const place = { region, ours: ours[region] === true, tended, garden, strain };
    if (dayOff(game)) {
      eat(
        holding,
        appetite(holding, place) * days,
        holding.link === null ? holding.stores : game.stores,
      );
      if (holding.meal >= 1) holding.meal = 0;
      // Work may have started partway through this update.
      const job = holding.building;
      if (job)
        job.ready = Math.min(
          job.ready + ticksIn(days),
          game.tick + ticksIn(BUILDINGS[job.id].days),
        );
      continue;
    }
    tend(game, holding, place, days, events);
    if (hasRevolted(game, holding)) events.push(...revolt(game, holding));
  }
  // Nothing that moves a border happens quietly.
  if (events.length === 0) return official;
  const now = controlled(game);
  for (const { id } of world.regions) {
    if (now[id] === ours[id]) continue;
    events.push({ type: now[id] ? "region-won" : "region-lost", region: id });
    if (now[id]) events.push(...gain(game, LEVELS.earns.region));
  }
  return [...official, ...events];
}

/** Coin a day that comes in by itself, as things are: tithes, what offices are sent, and the machine. */
export function tithesOf(game: Game): number {
  const { ports, regions } = game.world;
  const paying = game.holdings.filter(
    (h) => isWorking(h) && ports.some((p) => p.island === h.island),
  );
  const ours = controlled(game);
  const gifts = regions.filter(({ id }) => ours[id] && bonusOf(id) === "tithe");
  const machine = game.hub.answer === "keep" ? ANSWERS.keep.coin : 0;
  const gifted = paying.length * SUPPLY.tithe + gifts.length * BONUSES.tithe.coin;
  const interest = cursed(game) ? game.holdings.length * nobles.interest : 0;
  return gifted + duesOf(game) + machine + interest;
}

function payTithes(game: Game, days: number, ours: readonly boolean[]): void {
  const { ports, regions } = game.world;
  const each = coinDue(game, days, SUPPLY.tithe);
  if (each > 0)
    for (const holding of game.holdings.filter(isWorking))
      if (ports.some((p) => p.island === holding.island)) game.coin += each;
  const gift = coinDue(game, days, BONUSES.tithe.coin);
  if (gift > 0)
    for (const { id } of regions) if (ours[id] && bonusOf(id) === "tithe") game.coin += gift;
}

/** One island's stretch of time. It changes the holding and its stock, so that looking ahead can use it too. */
function tend(game: Game, holding: Holding, place: Place, days: number, events: GameEvent[]): void {
  const grown = harvest(holding, place) * days;
  const short = appetite(holding, place) * days - grown;
  const supplied = place.tended && holding.link === null;
  if (supplied) {
    // Whenever that stops, it counts from then: they have just eaten, and just been seen to.
    holding.visited = game.tick;
    holding.meal = 0;
  }
  const spare = supplied
    ? Math.max(0, -short)
    : eat(holding, short, holding.link === null ? holding.stores : game.stores);
  complain(game, holding, events);
  if (isWorking(holding) && (holding.link === null || !tradePaused(game, holding.island)))
    make(game, holding, SUPPLY.makes * days - grown, spare);
  finish(game, holding, events);
  const change = (driftOf(game, holding, place) - (cursed(game) ? nobles.resentment : 0)) * days;
  const loyal = written(game.world, place.region)?.loyal?.(game) || loyalEverywhere(game);
  holding.stability = Math.max(
    loyal ? STABILITY.start.outpost : 0,
    Math.min(STABILITY.max, holding.stability + change),
  );
  restage(game, holding, events);
}

/**
 * Eat this much more than was grown, out of the stores. If more was grown than eaten, it goes toward
 * the next meal, and what is left after that is returned.
 */
function eat(holding: Holding, amount: number, stores: Goods): number {
  holding.meal += amount;
  if (holding.meal < 0) {
    const spare = -holding.meal;
    holding.meal = 0;
    return spare;
  }
  while (holding.meal >= 1 && stores.provisions > 0) {
    holding.meal -= 1;
    stores.provisions -= 1;
  }
  holding.meal = Math.min(holding.meal, 1);
  return 0;
}

/** Say once that it has gone hungry. If it said so lately about another time, it waits first. */
function complain(game: Game, holding: Holding, events: GameEvent[]): void {
  if (!isHungry(holding, game)) holding.saidHungry = false;
  else if (!holding.saidHungry && game.tick >= holding.quiet) {
    holding.saidHungry = true;
    holding.quiet = game.tick + ticksIn(STABILITY.nags);
    events.push({ type: "holding-hungry", island: holding.island });
  }
}

/**
 * Whatever the island gives that there is least of, and food only if there is some to spare. With no
 * room for any, the work goes to waste.
 */
function make(game: Game, holding: Holding, work: number, spare: number): void {
  holding.making += work + spare;
  if (holding.making < 1) return;
  holding.making -= 1;
  const stores = holding.link === null ? holding.stores : game.stores;
  const goods = madeOn(game, holding.island).filter((g) => g !== "provisions" || spare > 0);
  const [least] = goods.toSorted((a, b) => stores[a] - stores[b]);
  if (least && stores[least] < roomAt(holding, game)) stores[least] += 1;
}

/** Buildings that are ready. What is on the island's queue is seen to with every other queue, in `passQueues`. */
function finish(game: Game, holding: Holding, events: GameEvent[]): void {
  const { building, island } = holding;
  if (!building || game.tick < building.ready) return;
  holding.buildings.push(building.id);
  holding.building = null;
  events.push({ type: "built", island, building: building.id });
}

/** Whether the last warning has had time to be acted on. */
const isWarned = (game: Game, holding: Holding) =>
  game.tick - holding.warned >= ticksIn(STABILITY.notice);

/** Move at most one stage, so that none is passed over in silence. */
function restage(game: Game, holding: Holding, events: GameEvent[]): void {
  const { stability, stage, island } = holding;
  const { falls, relief } = STABILITY;
  const at = STAGES.indexOf(stage);
  const next = STAGES[at + 1];
  const worse = next !== undefined && next !== "calm" && stability < falls[next];
  const better = stage !== "calm" && stability >= falls[stage] + relief;
  if (worse ? !isWarned(game, holding) : !better) return;
  if (worse) holding.warned = game.tick;
  holding.stage = STAGES[worse ? at + 1 : at - 1] as Stage;
  events.push({ type: "stage", island, stage: holding.stage, worse });
}

function hasRevolted(game: Game, holding: Holding): boolean {
  return holding.stability <= 0 && holding.stage === "unrest" && isWarned(game, holding);
}

function revolt(game: Game, holding: Holding): GameEvent[] {
  const { island } = holding;
  game.holdings = game.holdings.filter((h) => h !== holding);
  const port = game.world.ports.find((p) => p.island === island);
  // What they already hold against the player isn't halved along with the rest.
  if (port && port.goodwill > 0) port.goodwill *= STABILITY.remembers;
  bewary(game, island, CLAIM.wary);
  return holdingLost(game, holding, "revolt");
}
