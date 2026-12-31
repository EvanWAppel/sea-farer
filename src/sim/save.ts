import { ARCADIA, FORMER_HOME } from "../content/arcadia";
import { CONTACTS } from "../content/contacts";
import { RECIPES, type Recipe } from "../content/goods";
import { HARBOUR_LEVELS } from "../content/harbour";
import { CLAIM, REGION } from "../content/holdings";
import { HULLS } from "../content/hulls";
import { LEVELS } from "../content/levels";
import { PLANET } from "../content/planet";
import { BENCH_NICK, PUBLIC_BENCH, STORY_PLACES } from "../content/story-places";
import { TEST_WORDS } from "../content/test-games";
import { HULL, RIG, START } from "../content/tuning";
import { VERSION } from "../content/version";
import { christen } from "./boats";
import { noGoods } from "./cargo";
import { TOP_LEVEL, xpFor } from "./experience";
import { faultInLand, faultInPlaces, findFault, isRecord, type Rec } from "./faults";
import { sealed } from "./hub";
import { learntBefore } from "./lessons";
import { bringOil, makePorts, type Port, USUAL_COAL } from "./market";
import { nicksFor, themesFor } from "./places";
import { seatPowers } from "./powers";
import { seedRng } from "./rng";
import { syncRoster, validRoster } from "./roster";
import { lookAround, moreSites, oldSites, type Site } from "./sites";
import { clearSky } from "./sky";
import type { Game } from "./state";
import { makeOddities, type World } from "./world";

/** Raise this whenever the shape of Game changes, and add a step to MIGRATIONS. */
export const SAVE_VERSION = 22;

/** The first version that teaches anybody anything. */
const TEACHES = 9;

const APP = "sea-farer";

/**
 * Each entry turns a save of that version into the next one, whatever later versions look like.
 * They run before the save is checked, so they must leave nonsense as nonsense for findFault to
 * name, not trip over it.
 */
const MIGRATIONS: Record<number, (game: unknown) => unknown> = {
  1: growPlanet,
  2: addOthers,
  3: addHoldings,
  4: addFleet,
  5: addPowers,
  6: addCaptains,
  7: addEdge,
  8: addEvents,
  9: addHomeWaters,
  10: addQueues,
  11: markReal,
  12: addSkyAndDrives,
  13: addPerks,
  14: (old) => (isRecord(old) ? { ...old, firstDrive: false, industry: [], wrecks: [] } : old),
  // Existing site collectors already have the correct shape. Only new orders may name a good.
  15: (old) => old,
  // A captain without a saved course or itinerary keeps the original standing order.
  16: (old) => old,
  // Existing courses have no harvest target and still end at their waypoint.
  17: (old) => old,
  18: (old) =>
    isRecord(old) && Array.isArray(old.holdings)
      ? {
          ...old,
          claimedSkiffs:
            old.claimedSkiffs ?? old.holdings.map((h) => (isRecord(h) ? h.island : null)),
        }
      : old,
  // Games begun before the landing keep their own islands and ship labels.
  19: (old) => (isRecord(old) ? { ...old, player: null } : old),
  // Recover evidence from the old ship logs only after validating them.
  20: (old) => (isRecord(old) ? { ...old, visitedMarkets: [] } : old),
  // Old peace was unsigned. They already know the player. Keep all actual agreements.
  21: (old) => {
    if (isRecord(old) && Array.isArray(old.powers))
      for (const power of old.powers) {
        if (
          isRecord(power) &&
          isRecord(power.terms) &&
          power.terms.kind === "peace" &&
          power.terms.tribute === null
        )
          power.terms.kind = "neutral";
      }
    return old;
  },
};

/** Version 2 made the disc 1.4 times bigger, and put things on it (D-012). */
function growPlanet(old: unknown): unknown {
  const SCALE = 1.4;
  if (!isRecord(old) || !isRecord(old.world) || !isRecord(old.ship)) return old;
  const { world, ship } = old;
  if (!Array.isArray(world.regions) || !Array.isArray(world.islands)) return old;
  const grow = (v: unknown) => (typeof v === "number" ? v * SCALE : v);
  const place = (v: unknown) => (isRecord(v) ? { ...v, x: grow(v.x), y: grow(v.y) } : v);
  const islands = world.islands.map((i) =>
    isRecord(i) && Array.isArray(i.coast)
      ? { ...(place(i) as Rec), reach: grow(i.reach), coast: i.coast.map(grow), seen: false }
      : i,
  );
  const fresh = { hull: HULL.max, hands: START.hands, hungry: false, meal: 0, gear: [] };
  const game = {
    ...old,
    ship: { ...(place(ship) as Rec), ...fresh, hold: noGoods({ provisions: START.provisions }) },
    world: { ...world, regions: world.regions.map(place), islands, sites: [] as unknown },
    stores: noGoods(),
    job: null,
    work: null,
    trades: [],
  };
  // Only a sound planet can have sites put on it. An unsound one is reported by the caller.
  if (faultInLand(game.world, old.home)) return game;
  const planet = game.world as unknown as World;
  planet.sites = oldSites(seedRng(`sites:${old.seed}`), planet);
  for (const island of planet.islands) if (island.id === old.home) island.seen = true;
  // It looks with everything aboard, and there were no people yet.
  lookAround({ ...game, people: [], perks: [], beasts: [] } as unknown as Game);
  return game;
}

/** Version 3 put other people on the planet: ports, boats, coin, and more than one kind of ship. */
function addOthers(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.world) || !isRecord(old.ship)) return old;
  const { world, ship } = old;
  // As with sites: an unsound planet gets none, and is reported by the caller.
  const ports = faultInLand(world, old.home)
    ? []
    : makePorts(seedRng(`ports:${old.seed}`), world as unknown as World);
  return {
    ...old,
    ship: { ...ship, kind: "skiff", rig: RIG.max },
    world: { ...world, ports },
    coin: START.coin,
    boats: [],
    nextBoat: 1,
    quiet: 0,
    meeting: null,
    battle: null,
  };
}

/** Version 4 let the player hold islands, and gave ports an opinion of them. */
function addHoldings(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.world) || !Array.isArray(old.world.ports)) return old;
  const ports = old.world.ports.map((p) => (isRecord(p) ? { ...p, goodwill: CLAIM.starts } : p));
  return { ...old, world: { ...old.world, ports }, stake: null, holdings: [], wary: [] };
}

/** Version 5 let the player keep several ships, change what is fitted, and know some of the crew. */
function addFleet(old: unknown): unknown {
  if (!isRecord(old)) return old;
  return { ...old, called: christen(String(old.seed)), laidUp: [], locker: [], people: [] };
}

/** Version 6 gave the planet other owners. They leave alone whatever the player already has. */
function addPowers(old: unknown): unknown {
  if (!isRecord(old)) return old;
  // As with sites: an unsound planet gets none, and is reported by the caller.
  if (faultInLand(old.world, old.home) || !Array.isArray(old.holdings)) return old;
  return { ...old, fleets: [], nextFleet: 1, ...seatPowers(old as unknown as Game) };
}

/** Version 7 let somebody else sail the player's other ships. */
function addCaptains(old: unknown): unknown {
  return isRecord(old) ? { ...old, captains: [], nextCaptain: 1 } : old;
}

/** Islands that are somebody's, in a save that hasn't been checked yet. */
function heldIn({ holdings, domains }: Rec): Set<number> {
  const all = [holdings, domains].flatMap((list) => (Array.isArray(list) ? list : []));
  return new Set(all.flatMap((h) => (isRecord(h) ? [h.island as number] : [])));
}

/** Version 8 gave the planet a middle and an edge: the hub, landmarks, what is in the water, and offices. */
function addEdge(old: unknown): unknown {
  if (!isRecord(old) || !isRecord(old.world)) return old;
  const { world } = old;
  // Sites of that age don't say whether they are home's, and none were.
  const sites = Array.isArray(world.sites)
    ? world.sites.map((s) => (isRecord(s) ? { home: false, ...s } : s))
    : world.sites;
  // As with sites: an unsound planet gets none, and is reported by the caller. Its ports are looked
  // at as they will be, or they would all be at fault for having no coal yet.
  const odd =
    faultInLand(world, old.home) ||
    faultInPlaces(old, { ...world, sites, ports: withCoal(world.ports) })
      ? { landmarks: [], hazards: [], relics: [] }
      : makeOddities(String(old.seed), world as unknown as World, heldIn(old));
  const planet = { ...world, slack: 1, ...odd };
  const offices = { home: null, open: [] };
  return { ...old, world: planet, offices, hub: sealed(), beasts: [], nextBeast: 1, tale: null };
}

/** Version 9 let things happen, and taught whoever was new. `parseSave` sees what is known already. */
function addEvents(old: unknown): unknown {
  if (!isRecord(old)) return old;
  return { ...old, told: {}, nextEvent: old.tick, taught: [] };
}

/**
 * Version 10 gave regions themes, every place a second name, islands more sites and home its own
 * (D-061, D-062, D-066). All of it comes from the seed and the planet, so the same save always
 * opens as the same game. The sites there were keep their numbers, places and state, and the new
 * ones come after them. Islands the player holds are given none. It also made home a settlement
 * that grows (D-064): an older one is a landing, as every home was.
 */
function addHomeWaters(before: unknown): unknown {
  if (!isRecord(before)) return before;
  const old: Rec = { ...before, harbour: { level: 1, ready: null, market: null } };
  if (faultInLand(old.world, old.home)) return old;
  const world = old.world as Rec;
  const land = world as unknown as World;
  const seed = String(old.seed);
  const rings = land.regions.map((r) => r.ring);
  const themes = themesFor(seed, rings);
  const nicks = nicksFor(
    seed,
    rings,
    land.islands.map((i) => i.region),
    [...land.regions, ...land.islands].map((place) => place.name),
  );
  const regions = land.regions.map((r, i) => ({ ...r, theme: themes[i], nick: nicks.regions[i] }));
  const islands = land.islands.map((island, i) => ({ ...island, nick: nicks.islands[i] }));
  const planet = { ...world, regions, islands };
  // Sites that aren't even a list of things are reported by the caller, like an unsound planet.
  if (!Array.isArray(world.sites) || !world.sites.every(isRecord)) return { ...old, world: planet };
  const sites = world.sites.map((s) => ({ ...s, home: false })) as unknown as Site[];
  // An island that is only there for the day is worked at the last site in the list, so it is taken
  // off while the new ones are added, and put back after them.
  const visitor = Array.isArray(old.beasts)
    ? old.beasts.find((b) => isRecord(b) && b.site !== null && b.site === sites.at(-1)?.id)
    : undefined;
  const passing = visitor ? sites.pop() : undefined;
  // An island of the player's keeps exactly the sites it had: its harvest and what it makes are
  // shared among them. Holdings that make no sense hold nothing here, and are reported by the caller.
  const held = Array.isArray(old.holdings)
    ? old.holdings.filter(isRecord).map((h) => h.island)
    : [];
  moreSites(seed, { regions, islands, home: old.home } as World, sites, new Set(held));
  const game = { ...old, world: { ...planet, sites } };
  if (!passing) return game;
  // Whoever was there, and whoever was working it, are still at the same place under its new number.
  const id = sites.length;
  sites.push({ ...passing, id });
  const beasts = (old.beasts as unknown[]).map((b) =>
    b === visitor ? { ...(b as Rec), site: id } : b,
  );
  const work =
    isRecord(old.work) && old.work.site === passing.id ? { ...old.work, site: id } : old.work;
  return { ...game, beasts, work };
}

/** A list of things in a save that hasn't been checked yet. Nothing, if it isn't even a list. */
const records = (list: unknown): Rec[] => (Array.isArray(list) ? list.filter(isRecord) : []);

/** Ticks of work left in something that was to be ready at a tick. Nonsense stays nonsense. */
const ticksLeft = (ready: unknown, now: unknown, least = 0): unknown =>
  typeof ready === "number" && typeof now === "number" ? Math.max(least, ready - now) : ready;

/**
 * The same for a hull or a level of home's, which always has a tick left. Version 10 finished
 * those on its slow ticks only, so its saves can hold one whose day has passed, and a queue
 * launches a hull or reaches a level by doing the last of the work on it: with none left it would
 * sit there for good. The first tick played finishes it.
 */
const ticksToFinish = (ready: unknown, now: unknown): unknown => ticksLeft(ready, now, 1);

/** The one job a workshop had, as an item on a queue. Nonsense stays nonsense. */
function asJob(job: unknown, now: unknown): unknown {
  if (!isRecord(job)) return job;
  const { ready, ...rest } = job;
  return { ...rest, ticks: ticksLeft(ready, now) };
}

/** What was in hand at a place, in the order it would have been finished. */
const inOrder = (jobs: unknown[]): unknown[] => {
  const left = (job: unknown) => (isRecord(job) && typeof job.ticks === "number" ? job.ticks : 0);
  // A sort keeps the order of those that tie, so the same save always comes out the same.
  return jobs.toSorted((a, b) => left(a) - left(b));
};

/** The level something needs, if it is something there is. */
const levelIn = (all: Record<string, { level: number }>, id: unknown): number =>
  typeof id === "string" && Object.hasOwn(all, id) ? (all[id]?.level ?? 1) : 1;

/** The level it took to make each fitting there is a recipe for. Nobody makes the rest. */
const FITTING_LEVELS: Record<string, { level: number }> = Object.fromEntries(
  Object.values<Recipe>(RECIPES).flatMap(({ makes, level }) =>
    "gear" in makes ? [[makes.gear, { level }]] : [],
  ),
);

/**
 * The experience of a game that never counted any: enough for the highest level that anything it
 * has would need, and no less than its islands and regions would have earned. What it has is its
 * ships, the player's and the captains' and those laid up, everything fitted to them or kept in
 * the locker, home as it stands, and whatever is on a queue.
 */
function experienceOf(old: Rec, queued: readonly unknown[]): number {
  const ships = [old.ship, ...[old.laidUp, old.captains].flatMap(records).map((s) => s.ship)];
  const hulls = ships.filter(isRecord).map((ship) => levelIn(HULLS, ship.kind));
  const fitted = [...ships.filter(isRecord).map((ship) => ship.gear), old.locker];
  const gear = fitted
    .flatMap((list) => (Array.isArray(list) ? list : []))
    .map((id) => levelIn(FITTING_LEVELS, id));
  const made = queued.filter(isRecord).map((job) => {
    if ("hull" in job) return levelIn(HULLS, job.hull);
    if ("level" in job) return HARBOUR_LEVELS[(job.level as number) - 1]?.level ?? 1;
    return levelIn(RECIPES, job.recipe);
  });
  const built = isRecord(old.harbour) ? (old.harbour.level as number) : 1;
  const home = HARBOUR_LEVELS[built - 1]?.level ?? 1;
  const level = Math.min(TOP_LEVEL, Math.max(1, home, ...hulls, ...gear, ...made));
  const held = records(old.holdings);
  const { claimed, region } = LEVELS.earns;
  return Math.max(xpFor(level), held.length * claimed + regionsOf(old, held) * region);
}

/** Regions an unchecked save controls: enough islands in each, home among them, none in unrest. */
function regionsOf(old: Rec, held: readonly Rec[]): number {
  const islands = isRecord(old.world) ? records(old.world.islands) : [];
  const steady = [old.home, ...held.filter((h) => h.stage !== "unrest").map((h) => h.island)];
  const counts = new Map<unknown, number>();
  for (const id of steady) {
    const region = islands.find((i) => i.id === id)?.region;
    if (region !== undefined) counts.set(region, (counts.get(region) ?? 0) + 1);
  }
  return [...counts.values()].filter((n) => n >= REGION.hold).length;
}

/**
 * Version 11 gave every place one queue (D-078) and the player a level (D-079). What a workshop
 * was making, a hull on the slip and the step up at home were three things, each in hand: they are
 * on the queue now with the work they had left, the soonest first. A game that never counted
 * experience has what it would have needed for what it owns.
 */
function addQueues(before: unknown): unknown {
  if (!isRecord(before)) return before;
  const { job, ...old } = before;
  const now = old.tick;
  const places = [old.home, ...records(old.holdings).map((h) => h.island)];
  // A hull that was being built is on the queue of the island it was at, if that is anybody's.
  const isBuilding = (l: unknown): l is Rec =>
    isRecord(l) && l.how === "building" && isRecord(l.ship) && places.includes(l.island);
  const laidUp = Array.isArray(old.laidUp) ? old.laidUp : [];
  const hullsAt = (island: unknown) =>
    laidUp
      .filter(isBuilding)
      .filter((l) => l.island === island)
      .map((l) => ({
        hull: (l.ship as Rec).kind,
        called: l.called,
        ticks: ticksToFinish(l.ready, now),
      }));
  const queueOf = (had: unknown, island: unknown, more: unknown[] = []) =>
    inOrder([...(had === null ? [] : [asJob(had, now)]), ...hullsAt(island), ...more]);

  const harbour = old.harbour;
  const step =
    isRecord(harbour) && harbour.ready !== null
      ? [{ level: (harbour.level as number) + 1, ticks: ticksToFinish(harbour.ready, now) }]
      : [];
  const jobs = queueOf(job, old.home, step);
  const holdings = Array.isArray(old.holdings)
    ? old.holdings.map((h) => {
        if (!isRecord(h)) return h;
        const { job: had, ...rest } = h;
        return { ...rest, jobs: queueOf(had, h.island) };
      })
    : old.holdings;
  const queued = [...jobs, ...records(holdings).flatMap((h) => h.jobs as unknown[])];
  return {
    ...old,
    jobs,
    xp: experienceOf(old, queued),
    holdings,
    ...(Array.isArray(old.laidUp) && { laidUp: laidUp.filter((l) => !isBuilding(l)) }),
    ...(isRecord(harbour) && { harbour: { level: harbour.level, market: harbour.market } }),
  };
}

/** Change each of a list of things in a save that hasn't been checked yet. Nonsense stays nonsense. */
const each = (list: unknown, change: (thing: Rec) => Rec): unknown =>
  Array.isArray(list) ? list.map((thing) => (isRecord(thing) ? change(thing) : thing)) : list;

/** A count of goods from before there was any fuel among them. */
const withFuel = (goods: unknown, coal = 0): unknown =>
  isRecord(goods) ? { ...goods, coal, oil: 0 } : goods;

/** Ports from before there was any, dealing in coal as every port does. */
const withCoal = (ports: unknown): unknown =>
  each(ports, (p) => ({
    ...p,
    stock: withFuel(p.stock, USUAL_COAL),
    usual: withFuel(p.usual, USUAL_COAL),
  }));

/** A ship from when they all went by the wind. */
const underSail = (ship: unknown): unknown =>
  isRecord(ship) ? { ...ship, hold: withFuel(ship.hold), drive: "sail", fire: 0, charge: 0 } : ship;

/**
 * Version 13 gave the planet weather (D-074), and ships something other than the wind to go by
 * (D-072). An older game opens under a clear sky, and everything afloat is under sail. There is no
 * coal or oil in any hold or store, but every market deals in coal, and some ports in oil: the same
 * ones as on a new planet. The planet keeps the places to work that it had.
 */
function addSkyAndDrives(old: unknown): unknown {
  if (!isRecord(old)) return old;
  const aShip = (thing: Rec) => ({ ...thing, ship: underSail(thing.ship) });
  const { harbour, world } = old;
  const game: Rec = {
    ...old,
    sky: clearSky(`${old.seed}`),
    started: "sail",
    ship: underSail(old.ship),
    laidUp: each(old.laidUp, aShip),
    captains: each(old.captains, aShip),
    boats: each(old.boats, aShip),
    stores: withFuel(old.stores),
    holdings: each(old.holdings, (h) => ({ ...h, stores: withFuel(h.stores) })),
    harbour:
      isRecord(harbour) && isRecord(harbour.market)
        ? { ...harbour, market: { ...harbour.market, coal: USUAL_COAL } }
        : harbour,
  };
  // As with sites: an unsound planet is left alone, and is reported by the caller.
  if (faultInLand(world, old.home) || !isRecord(world)) return game;
  const ports = withCoal(world.ports);
  game.world = { ...world, ports };
  if (!faultInPlaces(game, game.world as Rec))
    bringOil(String(old.seed), world as unknown as World, ports as Port[]);
  return game;
}

/**
 * Version 14 let the player pick something at each level, and crews and players learn from storms and
 * the sea (M12), and tied a refit to one ship. An older game has every choice its level brings still
 * to make, its crews are all green, and nobody has learnt anything yet from the storms that are about.
 * A refit is for the ship the player has. It also made some water too deep for some ships (M10), and an
 * older game keeps the sea it was begun on, where any ship can go anywhere.
 */
function addPerks(old: unknown): unknown {
  if (!isRecord(old)) return old;
  const green = (ship: unknown) => (isRecord(ship) ? { ...ship, xp: 0 } : ship);
  const aShip = (thing: Rec) => ({ ...thing, ship: green(thing.ship) });
  const unridden = (system: Rec) => ({ ...system, ridden: 0 });
  const tied = (job: Rec) => ("drive" in job ? { for: old.called, ...job } : job);
  const { sky, world } = old;
  return {
    ...old,
    world: isRecord(world) ? { ...world, depths: false } : world,
    // Weather was built before test games were merged, so a save from then can be at 13 without this.
    testing: old.testing ?? false,
    perks: [],
    ship: green(old.ship),
    laidUp: each(old.laidUp, aShip),
    captains: each(old.captains, aShip),
    boats: each(old.boats, aShip),
    jobs: each(old.jobs, tied),
    holdings: each(old.holdings, (h) => ({ ...h, jobs: each(h.jobs, tied) })),
    sky: isRecord(sky) ? { ...sky, systems: each(sky.systems, unridden) } : sky,
  };
}

/**
 * Version 12 marked test games (D-080). There were none before it, so every older game is a real
 * one, whatever it says of itself.
 */
function markReal(old: unknown): unknown {
  return isRecord(old) ? { ...old, testing: false } : old;
}

export class SaveError extends Error {}

/**
 * The whole of a save. `played` is when, for whoever keeps it, and `release` is the build that wrote
 * it (D-077), for whoever has to work out what went wrong: neither is any part of the game, so
 * neither has a migration, and `parseSave` reads neither. A save from before `release` has none.
 * `played` stays straight after the version, where whoever keeps saves reads it off the front.
 */
export function writeSave(game: Game, played?: number, edition?: "dev" | "stable"): string {
  return JSON.stringify({
    app: APP,
    version: SAVE_VERSION,
    played,
    release: VERSION,
    edition,
    game,
  });
}

/**
 * Read a save, which may be a file from anywhere. Throws SaveError with a reason to show. A save
 * opens only as what it is: a test game where one is asked for, and nowhere else.
 */
export function parseSave(text: string, asTest = false): Game {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch (cause) {
    throw new SaveError("That file isn't a Sea Farer save.", { cause });
  }
  if (!isRecord(file) || file.app !== APP || !Number.isInteger(file.version))
    throw new SaveError("That file isn't a Sea Farer save.");
  let version = file.version as number;
  if (version > SAVE_VERSION)
    throw new SaveError("That save comes from a newer version of Sea Farer.");
  let game = file.game;
  for (; version < SAVE_VERSION; version++) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new SaveError(`That save is too old to open (version ${version}).`);
    game = migrate(game);
  }
  const fault = findFault(game);
  if (fault) throw new SaveError(`That save is damaged (${fault}).`);
  const opened = game as Game;
  if (!validRoster(opened)) throw new SaveError("That save is damaged (ship records).");
  if (!opened.flotilla) syncRoster(opened);
  if ((file.version as number) < 21) {
    const calls = new Set(
      [opened, ...opened.captains, ...opened.laidUp].map(({ ship }) => ship.logbook?.port),
    );
    for (const h of opened.holdings) calls.add(h.island);
    opened.visitedMarkets = opened.world.ports.map((p) => p.island).filter((id) => calls.has(id));
  }
  if (opened.testing !== asTest)
    throw new SaveError(asTest ? TEST_WORDS.isReal : TEST_WORDS.isTest);
  // What its player has learnt can only be read off a game that makes sense.
  if ((file.version as number) < TEACHES) opened.taught = learntBefore(opened);
  if (opened.seed.startsWith(PLANET.mark)) refreshChart(opened);
  return opened;
}

/** Only replace old chart lettering. Landmark IDs, visits and rewards stay put. */
function refreshChart({ world, home }: Game) {
  const bench = world.landmarks.find((l) => l.id === "bench");
  const monument = STORY_PLACES.find((place) => place.id === "bench");
  for (const island of world.islands) {
    if (island.id === home && island.name === FORMER_HOME) island.name = ARCADIA;
    if (monument && island.id === bench?.island && island.name === PUBLIC_BENCH.name) {
      island.name = monument.name;
      if (island.nick === BENCH_NICK) island.nick = monument.nick;
    }
    const contact = CONTACTS.find((c) => c.former === island.name || c.previous === island.name);
    if (contact) island.name = contact.island;
  }
}
