import { GADGET_IDS, GADGETS } from "../content/fittings";
import { BONUSES } from "../content/holdings";
import { SITE_KINDS, type SiteKind } from "../content/sites";
import { DISC, ISLANDS, SIGHT, SITES, TICKS_PER_SECOND, UNEASE, WORK } from "../content/tuning";
import { roomFor } from "./cargo";
import { barToFit } from "./fittings";
import { dist, polar, TAU, type Vec } from "./geometry";
import { bonusOf, controlled } from "./regions";
import { int, next, pick, type Rng } from "./rng";
import { type Game, type GameEvent, type Mood, refuse, ticksIn } from "./state";
import { effectsOf, strike } from "./trades";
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
      .filter((s) => s.island === null && s.region === hazard.region && !isRich(s))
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

/** Whether it is only there for the day. It isn't put on the chart. */
export const isPassing = ({ beasts }: Pick<Game, "beasts">, site: Site): boolean =>
  beasts.some((b) => b.site === site.id);

/** Scatter sites over a planet. The basics are always in home's region, or as near as there is land. */
export function makeSites(rng: Rng, world: Pick<World, "regions" | "islands" | "home">): Site[] {
  const sites: Site[] = [];
  const add = (region: Region, ring: OuterRing, kind: SiteKind, at: Vec, island: number | null) => {
    const [min, max] = SITES.stock[ring];
    const full = int(rng, min, max);
    const { x, y } = at;
    const id = sites.length;
    const fresh = { stock: full, max: full, unease: 0, shutUntil: null, known: false };
    sites.push({ id, kind, region: region.id, island, x, y, ...fresh });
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
  const starters = new Map(SITES.starters.map((kind, i) => [handy[i]?.id, kind as SiteKind]));
  for (const region of world.regions) {
    const { ring } = region;
    if (ring === "hub") continue;
    for (const island of handy.filter((i) => i.region === region.id)) {
      const start = starters.get(island.id);
      if (!start && next(rng) > SITES.share) continue;
      const angle = next(rng) * TAU;
      const shore = polar(angle, coastRadius(island, angle));
      const at = { x: island.x + shore.x, y: island.y + shore.y };
      add(region, ring, start ?? weighted<SiteKind>(rng, SITES.onLand[ring]), at, island.id);
    }
    const wanted = int(rng, SITES.atSea[0], SITES.atSea[1]);
    for (let placed = 0, tries = 0; placed < wanted && tries < 200; tries++) {
      const off = polar(next(rng) * TAU, Math.sqrt(next(rng)) * ISLANDS.spread);
      const at = { x: region.x + off.x, y: region.y + off.y };
      if (Math.hypot(at.x, at.y) >= DISC.radius * DISC.landLimit) continue;
      if (regionAt(world, at).id !== region.id) continue;
      if (world.islands.some((i) => dist(i, at) - i.reach < SITES.offshore)) continue;
      add(region, ring, weighted<SiteKind>(rng, SITES.inWater[ring]), at, null);
      placed++;
    }
  }
  return sites;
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

export function moodOf(site: Site): Mood {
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
  const job = game.work;
  if (!job) return [];
  const site = siteById(game.world, job.site);
  const { hold, hands } = game.ship;
  const { good } = SITE_KINDS[site.kind];
  const stop = (why: GameEvent): GameEvent[] => {
    game.work = null;
    return [why];
  };
  if (site.stock < 1) return stop({ type: "site-empty", site: site.id });
  if (roomFor(game, good) < 1) return stop({ type: "hold-full" });

  job.progress += (hands * pace * effectsOf(game).gather) / (WORK.seconds * TICKS_PER_SECOND);
  if (job.progress < 1) return [];
  job.progress -= 1;
  site.stock -= 1;
  hold[good] += 1;
  return notice(game, site);
}

/** The site takes note of what was just taken from it. */
function notice(game: Game, site: Site): GameEvent[] {
  const events: GameEvent[] = [];
  const ring = ringOf(game, site);
  const before = moodOf(site);
  // The first load after the last warning is always safe, to leave time to act on it.
  const patience = isRich(site) ? SITES.rich.patience : UNEASE.patience[ring];
  const load = effectsOf(game).unease / patience;
  const fair = site.unease - load >= UNEASE.uneasy;
  // Fractions added up fall a hair short of 1, which would allow one load too many.
  site.unease = site.unease + load > 1 - load / 2 ? 1 : site.unease + load;
  const mood = moodOf(site);
  if (mood !== before) events.push({ type: "site-mood", site: site.id, mood });

  // The best finds come only with loads that risk something.
  if (next(game.rng) < UNEASE.finds[fair ? 2 : before === 0 ? 0 : 1]) {
    const good = pick(game.rng, UNEASE.rare[ring]);
    if (roomFor(game, good) > 0) {
      game.ship.hold[good] += 1;
      events.push({ type: "find", good });
    }
  }
  if (fair && site.kind === "wreck" && next(game.rng) < GADGETS.wreck[ring])
    events.push(...unearth(game));
  if (fair && (site.unease >= 1 || next(game.rng) < UNEASE.strikes)) {
    game.work = null;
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
    // Waiting beside it is not leaving it alone.
    if (site.unease > 0 && dist(site, game.ship) > SITES.reach)
      site.unease = Math.max(0, site.unease - days / UNEASE.calms);
  }
}

/** Chart whatever the ship can see from here. */
export function lookAround(game: Game): void {
  const far = SIGHT.island * effectsOf(game).sight;
  const { islands, sites } = game.world;
  const sighted = (i: Island) => dist(i, game.ship) - i.reach < far;
  for (const island of islands) if (!island.seen && sighted(island)) island.seen = true;
  for (const site of sites)
    if (!site.known && dist(site, game.ship) < SIGHT.site && !isPassing(game, site))
      site.known = true;
}
