import { CLAIM } from "../content/holdings";
import { HULL, RIG, START } from "../content/tuning";
import { christen } from "./boats";
import { noGoods } from "./cargo";
import { faultInLand, findFault, isRecord, type Rec } from "./faults";
import { makePorts } from "./market";
import { nicksFor, themesFor } from "./places";
import { seatPowers } from "./powers";
import { seedRng } from "./rng";
import { lookAround, moreSites, oldSites, type Site } from "./sites";
import type { Game } from "./state";
import type { World } from "./world";

/** Raise this whenever the shape of Game changes, and add a step to MIGRATIONS. */
export const SAVE_VERSION = 8;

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
  7: addHomeWaters,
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
  lookAround({ ...game, people: [] } as unknown as Game);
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

/**
 * Version 8 gave regions themes, every place a second name, islands more sites and home its own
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
  // An island of the player's keeps exactly the sites it had: its harvest and what it makes are
  // shared among them. Holdings that make no sense hold nothing here, and are reported by the caller.
  const held = Array.isArray(old.holdings)
    ? old.holdings.filter(isRecord).map((h) => h.island)
    : [];
  moreSites(seed, { regions, islands, home: old.home } as World, sites, new Set(held));
  return { ...old, world: { ...planet, sites } };
}

export class SaveError extends Error {}

export function writeSave(game: Game): string {
  return JSON.stringify({ app: APP, version: SAVE_VERSION, game });
}

/** Read a save, which may be a file from anywhere. Throws SaveError with a reason to show. */
export function parseSave(text: string): Game {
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
  return game as Game;
}
