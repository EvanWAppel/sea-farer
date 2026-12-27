import { GOOD_IDS, RECIPE_IDS, RECIPES, type Recipe } from "../content/goods";
import { SITE_KIND_IDS } from "../content/sites";
import { TRADE_IDS } from "../content/trades";
import { DISC, HULL, ISLANDS, SKIFF, START, UNEASE } from "../content/tuning";
import { noGoods } from "./cargo";
import { seedRng } from "./rng";
import { lookAround, makeSites } from "./sites";
import type { Game } from "./state";
import type { World } from "./world";

/** Raise this whenever the shape of Game changes, and add a step to MIGRATIONS. */
export const SAVE_VERSION = 2;

const APP = "sea-farer";

/**
 * Each entry turns a save of that version into the next one. They run before the save is checked,
 * so they must leave nonsense as nonsense for findFault to name, not trip over it.
 */
const MIGRATIONS: Record<number, (game: unknown) => unknown> = { 1: growPlanet };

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
  const fresh = { hull: HULL.max, hands: SKIFF.hands, hungry: false, meal: 0, gear: [] };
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
  if (findFault(game)) return game;
  const planet = game.world as unknown as World;
  planet.sites = makeSites(seedRng(`sites:${old.seed}`), planet);
  for (const island of planet.islands) if (island.id === old.home) island.seen = true;
  lookAround(game as unknown as Game);
  return game;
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

type Rec = Record<string, unknown>;
const isRecord = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
/** A number no farther from zero than `limit`: absurd ones hang the chart or turn into NaN. */
const num = (v: unknown, limit = 1000): v is number =>
  typeof v === "number" && Math.abs(v) <= limit;
const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const text = (v: unknown): v is string => typeof v === "string" && v.length <= 200;
const share = (v: unknown): v is number => num(v, 1) && v >= 0;
/** Different entries, all from this list. */
const distinct = (items: unknown[], allowed: readonly string[]) =>
  new Set(items).size === items.length && items.every((i) => allowed.some((a) => a === i));
const goods = (v: unknown) =>
  isRecord(v) &&
  Object.keys(v).length === GOOD_IDS.length &&
  GOOD_IDS.every((id) => count(v[id]) && (v[id] as number) < 1e6);
const GEAR_IDS = Object.values(RECIPES).flatMap(({ makes }: Recipe) =>
  "gear" in makes ? [makes.gear] : [],
);
/** On the disc, with room for `reach` around it. */
const point = (v: Rec, reach = 0) =>
  num(v.x, DISC.radius) && num(v.y, DISC.radius) && Math.hypot(v.x, v.y) + reach <= DISC.radius;

/** The first thing wrong with a save, or null. Everything the game reads is checked here once. */
function findFault(game: unknown): string | null {
  if (!isRecord(game)) return "no game";
  if (!text(game.seed) || !count(game.tick) || !count(game.losses)) return "header";
  if (!isRecord(game.rng) || !count(game.rng.s)) return "rng";

  const { ship, world } = game;
  if (!isRecord(ship) || !point(ship) || !num(ship.heading) || !num(ship.speed) || !num(ship.turn))
    return "ship";
  if (![-1, 0, 1].includes(ship.rudder as number) || ![0, 1, 2].includes(ship.sail as number))
    return "ship orders";
  if (typeof ship.anchored !== "boolean" || !(ship.aground === null || count(ship.aground)))
    return "ship status";
  if (!num(ship.hull, HULL.max) || ship.hull <= 0) return "hull";
  if (!count(ship.hands) || ship.hands < 1 || ship.hands > SKIFF.maxHands) return "crew";
  if (typeof ship.hungry !== "boolean" || !share(ship.meal)) return "crew";
  if (!goods(ship.hold) || !goods(game.stores)) return "cargo";
  if (!Array.isArray(ship.gear) || !distinct(ship.gear, GEAR_IDS)) return "gear";

  if (!isRecord(world) || !Array.isArray(world.regions) || !Array.isArray(world.islands))
    return "world";
  const { regions, islands, wind } = world;
  if (regions.length === 0 || regions.length > 100 || islands.length > 1000) return "world size";
  const okRegion = (r: unknown, i: number) =>
    isRecord(r) &&
    r.id === i &&
    point(r) &&
    text(r.name) &&
    ["hub", "inner", "middle", "rim"].includes(r.ring as string);
  if (!regions.every(okRegion)) return "regions";
  const isRegion = (id: unknown) => count(id) && id < regions.length;
  const okIsland = (i: unknown) =>
    isRecord(i) &&
    count(i.id) &&
    isRegion(i.region) &&
    num(i.reach, DISC.radius) &&
    point(i, i.reach) &&
    text(i.name) &&
    typeof i.seen === "boolean" &&
    Array.isArray(i.coast) &&
    i.coast.length === ISLANDS.coastPoints &&
    i.coast.every((r) => num(r, DISC.radius) && r > 0 && r <= (i.reach as number));
  if (!islands.every(okIsland)) return "islands";
  const ids = new Set(islands.map((i) => (i as Rec).id));
  if (ids.size !== islands.length || !ids.has(game.home) || !ids.has(world.home)) return "home";
  if (!isRegion(game.region)) return "region";

  if (!Array.isArray(world.sites) || world.sites.length > 2000) return "sites";
  const { sites } = world;
  const okSite = (s: unknown, i: number) =>
    isRecord(s) &&
    s.id === i &&
    point(s) &&
    SITE_KIND_IDS.some((k) => k === s.kind) &&
    isRegion(s.region) &&
    (regions[s.region as number] as Rec).ring !== "hub" &&
    (s.island === null || ids.has(s.island)) &&
    num(s.max) &&
    num(s.stock) &&
    s.stock >= 0 &&
    s.stock <= s.max &&
    share(s.unease) &&
    (s.shutUntil === null || count(s.shutUntil)) &&
    typeof s.known === "boolean";
  if (!sites.every(okSite)) return "sites";

  const { job, work, trades } = game;
  const okJob = isRecord(job) && RECIPE_IDS.some((r) => r === job.recipe) && count(job.ready);
  if (job !== null && !okJob) return "workshop";
  const okWork = isRecord(work) && count(work.site) && work.site < sites.length;
  if (work !== null && !(okWork && share(work.progress))) return "work";
  if (!Array.isArray(trades) || trades.length > UNEASE.most) return "trades";
  const okTrade = (t: unknown) =>
    isRecord(t) && (t.until === null || count(t.until)) && (t.to === null || ids.has(t.to));
  if (!trades.every(okTrade)) return "trades";
  const kinds = trades.map((t) => (t as Rec).id);
  if (!distinct(kinds, TRADE_IDS)) return "trades";

  if (!isRecord(wind) || !num(wind.heading) || !Array.isArray(wind.phases)) return "wind";
  if (wind.phases.length !== 4 || !wind.phases.every((p) => num(p))) return "wind";
  return null;
}
