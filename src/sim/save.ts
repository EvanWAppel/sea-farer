import { DISC, ISLANDS } from "../content/tuning";
import type { Game } from "./game";

/** Raise this whenever the shape of Game changes, and add a step to MIGRATIONS. */
export const SAVE_VERSION = 1;

const APP = "sea-farer";

/** Each entry turns a save of that version into the next one. */
const MIGRATIONS: Record<number, (game: unknown) => unknown> = {};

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
    Array.isArray(i.coast) &&
    i.coast.length === ISLANDS.coastPoints &&
    i.coast.every((r) => num(r) && r > 0 && r <= (i.reach as number));
  if (!islands.every(okIsland)) return "islands";
  const ids = new Set(islands.map((i) => (i as Rec).id));
  if (ids.size !== islands.length || !ids.has(game.home) || !ids.has(world.home)) return "home";
  if (!isRegion(game.region)) return "region";

  if (!isRecord(wind) || !num(wind.heading) || !Array.isArray(wind.phases)) return "wind";
  if (wind.phases.length !== 4 || !wind.phases.every((p) => num(p))) return "wind";
  return null;
}
