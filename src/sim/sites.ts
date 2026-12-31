import { GADGET_IDS, GADGETS } from "../content/fittings";
import type { Good } from "../content/goods";
import { LOCAL_HARVEST } from "../content/harvest";
import { BONUSES } from "../content/holdings";
import { LEVELS } from "../content/levels";
import { SITE_KINDS, type SiteKind } from "../content/sites";
import { THEMES } from "../content/themes";
import {
  DISC,
  OLD_SITES,
  REGIONS,
  SIGHT,
  SITES,
  TICKS_PER_SECOND,
  UNEASE,
  WORK,
} from "../content/tuning";
import { captainRoom } from "./captains";
import { fitsOn, roomFor, settleFuel } from "./cargo";
import { gain } from "./experience";
import { barToFit } from "./fittings";
import { dist, polar, TAU, type Vec } from "./geometry";
import { bonusOf, controlled, regionOf } from "./regions";
import { int, next, pick, type Rng, range, seedRng } from "./rng";
import { recordHarvest } from "./roster";
import { type Captain, type Game, type GameEvent, type Mood, refuse, ticksIn } from "./state";
import { effectsAboard, effectsOf, strike } from "./trades";
import { coastRadius, type Island, type Region, type Ring, regionAt, type World } from "./world";

/** A place to anchor and gather. */
export interface Site extends Vec {
  id: number;
  kind: SiteKind;
  region: number;
  /** The island whose coast it is on, or null out at sea. */
  island: number | null;
  /** How much is left, and how much there is when full. */
  stock: number;
  max: number;
  /** How it feels about you, from 0 to 1. */
  unease: number;
  /** The tick it opens again, if it has shut. */
  shutUntil: number | null;
  /** Whether the player has been close enough to know it is there. */
  known: boolean;
  /** One of the home island's own. It never minds being worked, and it holds less. */
  home: boolean;
}

type OuterRing = Exclude<Ring, "hub">;

/** Draw one, by how likely each is. */
export function weighted<K extends string>(rng: Rng, chances: Partial<Record<K, number>>): K {
  const entries = Object.entries(chances) as [K, number][];
  let roll = next(rng) * entries.reduce((sum, [, n]) => sum + n, 0);
  for (const [kind, n] of entries) {
    roll -= n;
    if (roll < 0) return kind;
  }
  return (entries.at(-1) as [K, number])[0];
}

type Land = Pick<World, "regions" | "islands" | "home">;

/** Where a site is: its region, and its island if it is on one. */
type Place = Pick<Site, "region" | "island">;

/** The next site, with nobody having touched it. */
function fresh(sites: Site[], kind: SiteKind, at: Vec, full: number, place: Place): Site {
  const state = { stock: full, max: full, unease: 0, shutUntil: null, known: false, home: false };
  return { id: sites.length, kind, ...place, x: at.x, y: at.y, ...state };
}

/** Whether it holds several times what others do. The more there is, the longer it takes to mind. */
export const isRich = ({ max }: Pick<Site, "max">): boolean => max >= SITES.rich.stock.middle[0];

/** Fill the site at sea nearest to each hazard, so that there is a reason to go there. */
export function enrich(
  rng: Rng,
  { sites, hazards, regions }: Pick<World, "sites" | "hazards" | "regions">,
): void {
  for (const hazard of hazards) {
    const ring = regions[hazard.region]?.ring === "rim" ? "rim" : "middle";
    const beside = sites
      // Home's own shoal is modest, wherever hazards turn up.
      .filter((s) => s.island === null && s.region === hazard.region && !isRich(s) && !s.home)
      .sort((a, b) => dist(a, hazard) - dist(b, hazard))[0];
    const [min, max] = SITES.rich.stock[ring];
    const full = int(rng, min, max);
    // Nobody goes to the edge for fish.
    const kind = next(rng) < 0.5 ? "glow" : "wreck";
    if (!beside || dist(beside, hazard) > hazard.reach) continue;
    Object.assign(beside, { stock: full, max: full });
    if (beside.kind === "fish") beside.kind = kind;
  }
}

/**
 * Turn some of the places on land into ones that give fuel (T-1109). They stay where they are and
 * hold as much. The generator is their own, and is asked once for every place, so nothing else on a
 * planet moves for it. A planet somebody has already been round keeps what it had.
 */
export function layFuel(seed: string, { regions, sites }: Pick<World, "regions" | "sites">): void {
  const rng = seedRng(`fuel:${seed}`);
  const { coal, oil } = SITES.fuel;
  for (const site of sites) {
    const { ring, theme } = regions[site.region] as Region;
    if (site.home || site.island === null || ring === "hub") continue;
    const roll = next(rng);
    const black = theme === "rock" ? coal.rock : coal.elsewhere;
    if (roll < oil[ring]) site.kind = "oil";
    else if (site.kind === "ore" && roll < oil[ring] + black) site.kind = "coal";
  }
}

/** Whether it is only there for the day. It isn't put on the chart. */
export const isPassing = ({ beasts }: Pick<Game, "beasts">, site: Site): boolean =>
  beasts.some((b) => b.site === site.id);

/**
 * How sites were scattered before version 10 (see `OLD_SITES`). A version 1 save still gets its
 * sites this way.
 */
export function oldSites(rng: Rng, world: Land): Site[] {
  const sites: Site[] = [];
  const add = (region: Region, ring: OuterRing, kind: SiteKind, at: Vec, island: number | null) => {
    const [min, max] = SITES.stock[ring];
    sites.push(fresh(sites, kind, at, int(rng, min, max), { region: region.id, island }));
  };

  const home = world.islands.find((i) => i.id === world.home);
  if (!home) throw new Error("no home island");
  // In home's own region first. Planets from version 1 can have too few islands there.
  const handy = world.islands
    .filter((i) => i.id !== home.id && world.regions[i.region]?.ring !== "hub")
    .sort((a, b) => {
      const own = Number(b.region === home.region) - Number(a.region === home.region);
      return own || dist(a, home) - dist(b, home);
    });
  const starters = new Map(OLD_SITES.starters.map((kind, i) => [handy[i]?.id, kind as SiteKind]));
  for (const region of world.regions) {
    const { ring } = region;
    if (ring === "hub") continue;
    for (const island of handy.filter((i) => i.region === region.id)) {
      const start = starters.get(island.id);
      if (!start && next(rng) > OLD_SITES.share) continue;
      const angle = next(rng) * TAU;
      add(
        region,
        ring,
        start ?? weighted<SiteKind>(rng, SITES.onLand[ring]),
        shore(island, angle),
        island.id,
      );
    }
    const wanted = int(rng, OLD_SITES.atSea[0], OLD_SITES.atSea[1]);
    for (let placed = 0, tries = 0; placed < wanted && tries < 200; tries++) {
      const off = polar(next(rng) * TAU, Math.sqrt(next(rng)) * OLD_SITES.spread);
      const at = { x: region.x + off.x, y: region.y + off.y };
      if (Math.hypot(at.x, at.y) >= DISC.radius * DISC.landLimit) continue;
      if (regionAt(world, at).id !== region.id) continue;
      if (world.islands.some((i) => dist(i, at) - i.reach < OLD_SITES.offshore)) continue;
      add(region, ring, weighted<SiteKind>(rng, SITES.inWater[ring]), at, null);
      placed++;
    }
  }
  return sites;
}

/** The point on an island's coast in this direction. */
function shore(island: Island, angle: number): Vec {
  const out = polar(angle, coastRadius(island, angle));
  return { x: island.x + out.x, y: island.y + out.y };
}

/** How many sites an island of this size has. */
export function sitesFor(island: Pick<Island, "reach">): number {
  return 1 + SITES.sizes.filter((least) => island.reach >= least).length;
}

/** How far this is from the nearest of these. */
const gapTo = (at: Vec, others: readonly Vec[]) =>
  others.reduce((gap, o) => Math.min(gap, dist(at, o)), Number.POSITIVE_INFINITY);

/** The least room any of these spots would have, from each other and from what is there. */
function roomAround(spots: readonly Vec[], others: readonly Vec[]): number {
  return spots.reduce((room, spot, i) => {
    return Math.min(room, gapTo(spot, others), gapTo(spot, spots.slice(0, i)));
  }, Number.POSITIVE_INFINITY);
}

/**
 * Spots around an island's coast for it to have `most` sites, spread evenly from one it has, or
 * from anywhere if it has none. Null if what it has leaves too few gaps for that.
 */
function spread(rng: Rng, island: Island, mine: readonly Site[], most: number): Vec[] | null {
  const [first, ...rest] = mine;
  const from = first ? Math.atan2(first.y - island.y, first.x - island.x) : next(rng) * TAU;
  const spots: Vec[] = [];
  for (let i = first ? 1 : 0; i < most; i++) {
    const spot = shore(island, from + ((i + range(rng, -SITES.jitter, SITES.jitter)) / most) * TAU);
    // A place one of its others is already near counts as that one's.
    if (gapTo(spot, rest) >= SITES.apart) spots.push(spot);
  }
  const wanted = most - mine.length;
  return spots.length < wanted ? null : spots.slice(0, wanted);
}

/** A few tries at this, keeping the first with room enough around it, or failing that the roomiest. */
function roomiest(
  tries: number,
  others: readonly Vec[],
  arrange: () => Vec[] | null,
): { spots: Vec[]; room: number } | null {
  let best: { spots: Vec[]; room: number } | null = null;
  for (let i = 0; i < tries && (best?.room ?? 0) < SITES.apart; i++) {
    const spots = arrange();
    if (!spots) continue;
    const room = roomAround(spots, others);
    if (!best || room > best.room) best = { spots, room };
  }
  return best;
}

/** Chances for each kind in a region, with whatever its theme makes common made so. */
function chancesIn(
  region: Region,
  chances: Partial<Record<SiteKind, number>>,
  had: readonly SiteKind[] = [],
): Partial<Record<SiteKind, number>> {
  const common: Partial<Record<SiteKind, number>> = region.theme ? THEMES[region.theme].common : {};
  return Object.fromEntries(
    (Object.entries(chances) as [SiteKind, number][]).map(([kind, n]) => {
      const again = SITES.again ** had.filter((k) => k === kind).length;
      return [kind, n * (common[kind] ?? 1) * again];
    }),
  );
}

/** Things by where they are, so that the ones near a spot can be found without looking at them all. */
function nearby<T extends Vec>(things: readonly T[]) {
  const CELL = 1000;
  const cells = new Map<number, T[]>();
  const add = (thing: T) => {
    const key = Math.floor(thing.x / CELL) * 4096 + Math.floor(thing.y / CELL);
    const cell = cells.get(key);
    if (cell) cell.push(thing);
    else cells.set(key, [thing]);
  };
  things.forEach(add);
  /** Everything within `far` of here, and some of what is a little farther. */
  const around = (at: Vec, far: number): T[] => {
    const found: T[] = [];
    for (let x = Math.floor((at.x - far) / CELL); x <= Math.floor((at.x + far) / CELL); x++)
      for (let y = Math.floor((at.y - far) / CELL); y <= Math.floor((at.y + far) / CELL); y++)
        found.push(...(cells.get(x * 4096 + y) ?? []));
    return found;
  };
  return { add, around };
}

/** A planet while sites are being put on it. */
interface Survey {
  world: Land;
  sites: Site[];
  /** Where the sites are, */
  placed: ReturnType<typeof nearby<Site>>;
  /** and the islands, with the farthest any of them reaches. */
  land: ReturnType<typeof nearby<Island>>;
  widest: number;
}

function put(survey: Survey, site: Site): void {
  survey.sites.push(site);
  survey.placed.add(site);
}

/**
 * Put on a planet whatever sites it should have and hasn't: one to four on every island but home
 * and the hub, by size, and home's own. What is there already stays exactly as it is, and the rest
 * is added after it. Every island, sea and home draws from a generator of its own, made from the
 * seed, so the same planet is always given the same ones.
 */
function addSites(
  seed: string,
  world: Land,
  sites: Site[],
  sea: boolean,
  leave: ReadonlySet<unknown> = new Set(),
): void {
  const widest = Math.max(...world.islands.map((i) => i.reach));
  const survey = { world, sites, placed: nearby<Site>(sites), land: nearby(world.islands), widest };
  const own = new Map<number, Site[]>();
  for (const site of sites)
    if (site.island !== null) own.set(site.island, [...(own.get(site.island) ?? []), site]);
  for (const region of world.regions) {
    const { ring } = region;
    if (ring === "hub") continue;
    for (const island of world.islands) {
      if (island.region !== region.id || island.id === world.home) continue;
      if (leave.has(island.id)) continue;
      const rng = seedRng(`land:${seed}:${island.id}`);
      settle(rng, survey, region, ring, island, own.get(island.id) ?? []);
    }
    if (sea) scatter(seedRng(`sea:${seed}:${region.id}`), survey, region, ring);
  }
  if (!sites.some((s) => s.home)) settleHome(seedRng(`home:${seed}`), survey);
}

/** Bring one island up to the number of sites its size calls for, or as near as there is room for. */
function settle(
  rng: Rng,
  survey: Survey,
  region: Region,
  ring: OuterRing,
  island: Island,
  mine: readonly Site[],
): void {
  const near = survey.placed.around(island, island.reach + SITES.apart);
  // A small island gets fewer, not sites so close that a ship is beside two of them.
  for (let most = sitesFor(island); most > mine.length; most--) {
    const found = roomiest(SITES.tries.island, near, () => spread(rng, island, mine, most));
    // Every island has one, all the same, however hemmed in it is.
    if (!found || (found.room < SITES.apart && most > 1)) continue;
    const had = mine.map((s) => s.kind);
    for (const spot of found.spots) {
      const kind = weighted<SiteKind>(rng, chancesIn(region, SITES.onLand[ring], had));
      const [min, max] = SITES.stock[ring];
      const place = { region: region.id, island: island.id };
      put(survey, fresh(survey.sites, kind, spot, int(rng, min, max), place));
      had.push(kind);
    }
    return;
  }
}

/** A region's sites out at sea. */
function scatter(rng: Rng, survey: Survey, region: Region, ring: OuterRing): void {
  const { world, sites, placed, land, widest } = survey;
  const wanted = int(rng, SITES.atSea[0], SITES.atSea[1]);
  const isHome = world.islands.some((i) => i.id === world.home && i.region === region.id);
  for (let got = 0, tries = 0; got < wanted && tries < 200; tries++) {
    const off = polar(next(rng) * TAU, Math.sqrt(next(rng)) * SITES.spread[ring]);
    const at = { x: region.x + off.x, y: region.y + off.y };
    if (regionAt(world, at).id !== region.id) continue;
    if (!openWater(land.around(at, widest + SITES.clear[ring]), at, null, SITES.clear[ring]))
      continue;
    if (gapTo(at, placed.around(at, SITES.apart)) < SITES.apart) continue;
    // It has shallows of its own, and they are as far from the next region's as its islands' are.
    const isAbroad = (other: { region: number }) => other.region !== region.id;
    const coasts = land.around(at, widest + REGIONS.strait).filter(isAbroad);
    if (coasts.some((i) => dist(i, at) - i.reach < REGIONS.strait)) continue;
    if (gapTo(at, placed.around(at, REGIONS.strait).filter(isAbroad)) < REGIONS.strait) continue;
    const kind =
      isHome && got === 0
        ? SITES.homeWaters
        : weighted<SiteKind>(rng, chancesIn(region, SITES.inWater[ring]));
    const [min, max] = SITES.stock[ring];
    put(survey, fresh(sites, kind, at, int(rng, min, max), { region: region.id, island: null }));
    got++;
  }
}

/** Whether a site could lie here at sea: where there can be land, and clear of each of these coasts but one island's. */
function openWater(
  islands: readonly Island[],
  at: Vec,
  but: number | null,
  clear: number = SITES.offshore,
): boolean {
  if (Math.hypot(at.x, at.y) >= DISC.radius * DISC.landLimit) return false;
  return islands.every((i) => i.id === but || dist(i, at) - i.reach >= clear);
}

/**
 * Home's own: the basics around its coast and a shoal just off it, known from the start. Home
 * always gets all of them, so on a home island too small to keep them apart they are as far apart
 * as they will go.
 */
function settleHome(rng: Rng, survey: Survey): void {
  const { world, sites, placed } = survey;
  const home = world.islands.find((i) => i.id === world.home);
  if (!home) throw new Error("no home island");
  const add = (kind: SiteKind, at: Vec, island: number | null) => {
    const full = int(rng, SITES.homeStock[0], SITES.homeStock[1]);
    const site = fresh(sites, kind, at, full, { region: home.region, island });
    put(survey, { ...site, known: true, home: true });
  };
  const near = () => placed.around(home, home.reach + SITES.homeOff + SITES.apart);
  const kinds: readonly SiteKind[] = SITES.homeLand;
  const land = roomiest(SITES.tries.home, near(), () => spread(rng, home, [], kinds.length));
  land?.spots.forEach((spot, i) => {
    add(kinds[i] as SiteKind, spot, home.id);
  });
  const shoal = roomiest(SITES.tries.shoal, near(), () => {
    const angle = next(rng) * TAU;
    const out = polar(angle, coastRadius(home, angle) + SITES.homeOff);
    const at = { x: home.x + out.x, y: home.y + out.y };
    return openWater(world.islands, at, home.id) ? [at] : null;
  });
  // Nowhere clear of the other islands is not a planet this game makes. Off home's east coast, then.
  const [at] = shoal?.spots ?? [{ x: home.x + coastRadius(home, 0) + SITES.homeOff, y: home.y }];
  add(SITES.homeSea, at as Vec, null);
}

/** Everything there is to gather on a new planet. */
export function makeSites(seed: string, world: Land): Site[] {
  const sites: Site[] = [];
  addSites(seed, world, sites, true);
  return sites;
}

/**
 * Give an older planet the sites a new one has and it hasn't. Its seas are left as they are, and
 * so are the islands in `leave`, by id: what the player holds grows and makes by the sites it has,
 * shared among them, so one more site there would change what a holding gives.
 */
export function moreSites(
  seed: string,
  world: Land,
  sites: Site[],
  leave: ReadonlySet<unknown>,
): void {
  addSites(seed, world, sites, false, leave);
}

export function siteById(world: World, id: number): Site {
  const site = world.sites[id];
  if (!site) throw new Error(`no site ${id}`);
  return site;
}

function ringOf(game: Game, site: Site): OuterRing {
  const ring = game.world.regions[site.region]?.ring;
  if (!ring || ring === "hub") throw new Error(`site ${site.id} is in no outer region`);
  return ring;
}

/** The nearest site the ship could work if it anchored here. A shut one only if nothing else is. */
export function siteInReach(game: Game): Site | null {
  if (game.course?.arrived && game.course.harvest) {
    const target = siteById(game.world, game.course.harvest.site);
    if (dist(target, game.ship) <= SITES.reach) return target;
  }
  let best: Site | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const site of game.world.sites) {
    const d = dist(site, game.ship);
    if (d > SITES.reach) continue;
    const rank = site.shutUntil === null ? d : d + SITES.reach;
    if (rank < bestDistance) {
      best = site;
      bestDistance = rank;
    }
  }
  return best;
}

/** Home's own sites are safe, including the shoal. A calm claim protects only its shore. */
export function safeHarvest(game: Game, site: Site): boolean {
  return (
    site.home ||
    (site.island !== null &&
      site.region === regionOf(game, game.home) &&
      game.holdings.some((h) => h.island === site.island && h.stage === "calm"))
  );
}

export function moodOf(site: Site, game?: Game): Mood {
  if (game && safeHarvest(game, site)) return 0;
  return site.unease >= UNEASE.uneasy ? 2 : site.unease >= UNEASE.noticed ? 1 : 0;
}

export function startWork(game: Game): GameEvent[] {
  const site = siteInReach(game);
  if (!site || !game.ship.anchored) return refuse("no-site");
  if (site.shutUntil !== null) return refuse("site-shut");
  if (game.work?.site !== site.id) game.work = { site: site.id, progress: 0 };
  return [];
}

/** One tick of the crew's work. */
export function work(game: Game, pace: number): GameEvent[] {
  const course = game.course;
  if (course?.harvest) game.work = course.arrived && game.ship.anchored ? course.harvest : null;
  if (!game.work) return [];
  return gather(game, game.work, pace);
}

export function roomToGather(game: Game, good: Good, captain?: Captain): number {
  return captain ? fitsOn(captain.ship, captainRoom(captain), good) : roomFor(game, good);
}

/** Standing orders keep their place through a bare site or full hold without repeating messages. */
export function gather(
  game: Game,
  job: NonNullable<Game["work"]>,
  pace: number,
  captain?: Captain,
): GameEvent[] {
  const ship = captain?.ship ?? game.ship;
  const site = siteById(game.world, job.site);
  const { good } = SITE_KINDS[site.kind];
  const stop = (why: GameEvent): GameEvent[] => {
    if (captain || game.course?.harvest) return [];
    game.work = null;
    return [why];
  };
  if (site.shutUntil !== null || site.stock < 1) return stop({ type: "site-empty", site: site.id });
  if (roomToGather(game, good, captain) < 1) return stop({ type: "hold-full" });
  const effects = ship === game.ship ? effectsOf(game) : effectsAboard(ship);
  job.progress += (ship.hands * pace * effects.gather) / (WORK.seconds * TICKS_PER_SECOND);
  if (job.progress < 1) return [];
  job.progress -= 1;
  site.stock -= 1;
  ship.hold[good] += 1;
  recordHarvest(game, ship);
  settleFuel(ship);
  return [...notice(game, site, effects.unease, captain), ...gain(game, LEVELS.earns.gathered)];
}

/** The site takes note of what was just taken from it. */
function notice(game: Game, site: Site, unease: number, captain?: Captain): GameEvent[] {
  const ship = captain?.ship ?? game.ship;
  if (safeHarvest(game, site)) {
    site.unease = 0;
    return [];
  }
  const local = site.region === regionOf(game, game.home);
  const events: GameEvent[] = [];
  const ring = ringOf(game, site);
  const before = moodOf(site);
  // The first load after the last warning is always safe, to leave time to act on it.
  const patience = isRich(site)
    ? SITES.rich.patience
    : UNEASE.patience[ring] * (local ? LOCAL_HARVEST.patience : 1);
  const load = unease / patience;
  const fair = site.unease - load >= UNEASE.uneasy;
  // Fractions added up fall a hair short of 1, which would allow one load too many.
  site.unease = site.unease + load > 1 - load / 2 ? 1 : site.unease + load;
  const mood = moodOf(site);
  if (mood !== before) events.push({ type: "site-mood", site: site.id, mood });

  // The best finds come only with loads that risk something.
  if (next(game.rng) < UNEASE.finds[fair ? 2 : before === 0 ? 0 : 1]) {
    const good = pick(game.rng, UNEASE.rare[ring]);
    if (roomToGather(game, good, captain) > 0) {
      ship.hold[good] += 1;
      events.push({ type: "find", good });
    }
  }
  if (fair && site.kind === "wreck" && next(game.rng) < GADGETS.wreck[ring])
    events.push(...unearth(game));
  const chance = UNEASE.strikes * (local ? LOCAL_HARVEST.strikeChance : 1);
  if (fair && (site.unease >= 1 || next(game.rng) < chance)) {
    if (game.work?.site === site.id && !game.course?.harvest) game.work = null;
    site.shutUntil = game.tick + ticksIn(UNEASE.shut);
    events.push(...strike(game, ring), { type: "site-shut", site: site.id });
  }
  return events;
}

/** A piece of recovered machinery the player hasn't got anywhere, if there is one left. */
export function unearth(game: Game): GameEvent[] {
  const { ship, laidUp, locker, rng } = game;
  const have = new Set([...ship.gear, ...laidUp.flatMap((l) => l.ship.gear), ...locker]);
  const left = GADGET_IDS.filter((id) => !have.has(id));
  if (left.length === 0) return [];
  const gear = pick(rng, left);
  (barToFit(ship, gear) === null ? ship.gear : locker).push(gear);
  return [{ type: "found-gadget", gear }];
}

/** What happens to every site over a stretch of time: regrowing, calming down, reopening. */
export function passSites(game: Game, days: number): void {
  const ours = controlled(game);
  for (const site of game.world.sites) {
    if (site.shutUntil !== null && game.tick >= site.shutUntil) {
      site.shutUntil = null;
      site.unease = 0;
    }
    if (site.stock < site.max) {
      const eager = ours[site.region] && bonusOf(site.region) === "growth";
      const grown = (site.max * days * (eager ? BONUSES.growth.recovers : 1)) / SITES.recovers;
      site.stock = Math.min(site.max, site.stock + grown);
    }
    if (site.unease > 0 && safeHarvest(game, site)) site.unease = 0;
    // Waiting beside it is not leaving it alone.
    if (
      site.unease > 0 &&
      dist(site, game.ship) > SITES.reach &&
      !game.captains.some((c) => c.course?.arrived && c.course.harvest?.site === site.id)
    )
      site.unease = Math.max(0, site.unease - days / UNEASE.calms);
  }
}

/** Chart whatever the ship can see from here. */
export function lookAround(game: Game): { islands: number; sites: number } {
  const far = SIGHT.island * effectsOf(game).sight;
  const { islands, sites } = game.world;
  const sighted = (i: Island) => dist(i, game.ship) - i.reach < far;
  const seen = { islands: 0, sites: 0 };
  for (const island of islands) {
    if (island.seen || !sighted(island)) continue;
    island.seen = true;
    seen.islands++;
  }
  for (const site of sites) {
    if (site.known || dist(site, game.ship) >= SIGHT.site || isPassing(game, site)) continue;
    site.known = true;
    seen.sites++;
  }
  return seen;
}

/** Add a seam to the frozen coast without moving any of its existing sites or changing their ids. */
export function homeCoal(world: World): void {
  const home = world.islands.find((i) => i.id === world.home);
  if (!home || world.sites.some((s) => s.home && s.kind === "coal")) return;
  const nearby = world.sites.filter((s) => s.home);
  const clearance = (p: Vec) => Math.min(...nearby.map((s) => dist(s, p)));
  const at = home.coast
    .map((_, i) => shore(home, (i * TAU) / home.coast.length))
    .sort((a, b) => clearance(b) - clearance(a))[0];
  if (!at) return;
  const site = fresh(world.sites, "coal", at, SITES.homeStock[0], {
    region: home.region,
    island: home.id,
  });
  world.sites.push({ ...site, home: true, known: true });
}
