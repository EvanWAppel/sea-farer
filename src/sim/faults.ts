import { FIELD } from "../content/battle";
import { BOAT_KINDS, type BoatKind, SENT, TRAFFIC } from "../content/boats";
import { PEOPLE, ROLE_IDS, TRAIT_IDS, TRAITS, type Trait } from "../content/crew";
import { FITTING_IDS } from "../content/fittings";
import {
  type Gear,
  GOOD_IDS,
  type Goods,
  RECIPE_IDS,
  RECIPES,
  type Recipe,
  type RecipeId,
} from "../content/goods";
import {
  ASSAULT,
  BUILDING_IDS,
  BUILDINGS,
  type BuildingId,
  CLAIM,
  RAIDS,
  STABILITY,
  STAGES,
} from "../content/holdings";
import { HULL_IDS, type HullId, SLOTS } from "../content/hulls";
import { SITE_KIND_IDS } from "../content/sites";
import { TRADE_IDS, TRADES, type Trade, type TradeId } from "../content/trades";
import { DISC, HULL, ISLANDS, RIG, SITES, UNEASE } from "../content/tuning";
import { weightOf } from "./cargo";
import { freeSlots, mostHands, mostRoom } from "./fittings";
import { dist, type Vec } from "./geometry";
import { FACINGS, type Hex, hexDistance } from "./hex";
import type { Ship } from "./sailing";
import { ticksIn } from "./state";

/**
 * What is wrong with a save, which may be a file from anywhere. Everything the game reads is
 * checked here once, so that nothing else has to. Each function names the first fault, or null.
 */

export type Rec = Record<string, unknown>;
type Fault = string | null;

/** No list in a save needs to be longer than this, whatever becomes of the planet. */
const LIMITS = {
  regions: 100,
  islands: 1000,
  sites: 2000,
  boats: 200,
  fighters: 8,
  log: 60,
  fleet: 1000,
  locker: 500,
  voyage: 60,
};
/** More coin than this, or more of a good, is not a fortune but a mistake. */
const RICH = 1e9;
const HEAPS = 1e6;
/** A raid stronger than this is not one anybody could have sent. */
const HORDE = 1000;
/** A million million ticks is a thousand years of play. */
const AGES = 1e12;

export const isRecord = (v: unknown): v is Rec =>
  typeof v === "object" && v !== null && !Array.isArray(v);
/** A number no farther from zero than `limit`: absurd ones hang the chart or turn into NaN. */
const num = (v: unknown, limit = 1000): v is number =>
  typeof v === "number" && Math.abs(v) <= limit;
/** A number from 0 to `limit`. */
const upTo = (v: unknown, limit: number): v is number => num(v, limit) && v >= 0;
const share = (v: unknown): v is number => upTo(v, 1);
const count = (v: unknown, limit = Number.MAX_SAFE_INTEGER): v is number =>
  Number.isSafeInteger(v) && upTo(v, limit);
const flag = (v: unknown): v is boolean => typeof v === "boolean";
const text = (v: unknown): v is string => typeof v === "string" && v.length <= 200;
const oneOf = <T>(v: unknown, allowed: readonly T[]): v is T => allowed.some((a) => a === v);
/** Different entries, all from this list. */
const distinct = (v: unknown, allowed: readonly unknown[]): v is unknown[] =>
  Array.isArray(v) && new Set(v).size === v.length && v.every((i) => oneOf(i, allowed));
/** A list of things, each its own, no longer than `limit`. */
const list = (v: unknown, limit: number): v is Rec[] =>
  Array.isArray(v) && v.length <= limit && v.every(isRecord);
const goods = (v: unknown): v is Goods =>
  isRecord(v) &&
  Object.keys(v).length === GOOD_IDS.length &&
  GOOD_IDS.every((id) => count(v[id], HEAPS));
/** On the disc, with room for `reach` around it. */
const point = (v: Rec, reach = 0) =>
  num(v.x, DISC.radius) && num(v.y, DISC.radius) && Math.hypot(v.x, v.y) + reach <= DISC.radius;
/** A tick to wait for, no farther off than the game would ever set one. */
const soon = (v: unknown, now: number, days: number) => count(v, now + ticksIn(days));

/** Room that strange trades and people can add. What it held stays aboard when they go. */
const oddRoom = ({ effects }: Trade | Trait) => Math.max(0, effects.hold ?? 0);
/** Each trade can be held once, but any number of people can have the same trait. */
const ODD_ROOM =
  Object.values<Trade>(TRADES).reduce((sum, trade) => sum + oddRoom(trade), 0) +
  Math.max(...Object.values<Trait>(TRAITS).map(oddRoom)) * ROLE_IDS.length;
/** The most this hull could have aboard, with every bit of room there is. */
const mostAboard = (kind: HullId) => mostRoom(kind) + ODD_ROOM;

export function findFault(game: unknown): Fault {
  if (!isRecord(game)) return "no game";
  if (!text(game.seed) || !count(game.tick, AGES) || !count(game.losses)) return "header";
  if (!isRecord(game.rng) || !count(game.rng.s)) return "rng";
  if (!isRecord(game.ship)) return "ship";
  return (
    faultInWorld(game) ??
    faultInShip(game.ship, 1) ??
    faultInPurse(game) ??
    faultInHoldings(game) ??
    faultInWary(game) ??
    faultInFleet(game) ??
    faultInPeople(game) ??
    faultInJobs(game) ??
    faultInTrades(game) ??
    faultInBoats(game) ??
    faultInMeeting(game) ??
    faultInBattle(game) ??
    faultInStake(game)
  );
}

function faultInPurse({ stores, coin }: Rec): Fault {
  if (!goods(stores)) return "stores";
  return count(coin, RICH) ? null : "coin";
}

/** Islands that won't have the player back yet. */
function faultInWary({ wary, world, home, tick }: Rec): Fault {
  if (!list(wary, LIMITS.islands)) return "wary";
  const others = islandIds(world as Rec).filter((id) => id !== home);
  const each = distinct(
    wary.map((w) => w.island),
    others,
  );
  const most = Math.max(ASSAULT.wary, CLAIM.wary);
  return each && wary.every((w) => soon(w.until, tick as number, most)) ? null : "wary";
}

function faultInHoldings({ holdings, world, home, tick }: Rec): Fault {
  if (!list(holdings, LIMITS.islands)) return "holdings";
  const { islands, regions } = world as { islands: Rec[]; regions: Rec[] };
  const allowed = islands
    .filter((i) => i.id !== home && regions[i.region as number]?.ring !== "hub")
    .map((i) => i.id);
  if (
    !distinct(
      holdings.map((h) => h.island),
      allowed,
    )
  )
    return "holdings";
  for (const holding of holdings) {
    const fault = faultInHolding(holding, tick as number);
    if (fault) return `a holding's ${fault}`;
  }
  return null;
}

function faultInHolding(holding: Rec, now: number): Fault {
  const { stability, buildings, building, job, raid } = holding;
  if (!oneOf(holding.how, ["agreement", "outpost", "force"])) return "origins";
  if (![holding.since, holding.visited, holding.warned].every((t) => count(t, now))) return "dates";
  if (!soon(holding.quiet, now, STABILITY.nags)) return "dates";
  // The rest after a raid can be counted from when one that has yet to land does.
  const [, warning] = RAIDS.warning;
  if (!soon(holding.rested, now, warning + RAIDS.rest)) return "dates";
  if (!goods(holding.stores)) return "stores";
  // The stage can be behind, and it can be at 0 for a while: it isn't lost until fairly warned.
  if (!upTo(stability, STABILITY.max) || !oneOf(holding.stage, STAGES)) return "stability";
  if (!count(holding.garrison, HEAPS)) return "garrison";
  if (!share(holding.meal) || !share(holding.making) || !flag(holding.saidHungry))
    return "supplies";
  if (!distinct(buildings, BUILDING_IDS)) return "buildings";
  const okBuilding = (b: unknown) =>
    isRecord(b) &&
    oneOf(b.id, BUILDING_IDS) &&
    !buildings.includes(b.id) &&
    soon(b.ready, now, BUILDINGS[b.id as BuildingId].days);
  if (building !== null && !okBuilding(building)) return "buildings";
  if (job !== null && !(buildings.includes("workshop") && okJob(job, now))) return "workshop";
  const okRaid = (r: unknown) =>
    isRecord(r) && soon(r.lands, now, warning) && upTo(r.strength, HORDE) && r.strength > 0;
  return raid === null || okRaid(raid) ? null : "raid";
}

/** What the present fight is about: a held island being raided, or a free port under attack. */
function faultInStake({ stake, battle, boats, holdings, world }: Rec): Fault {
  // Whoever is sent to fight over an island is only about for as long as that fight.
  const sent = (boats as Rec[]).filter((b) => oneOf(b.kind, Object.values<BoatKind>(SENT)));
  if (stake === null) return sent.length === 0 ? null : "stake";
  if (!isRecord(stake) || battle === null) return "stake";
  const { fighters } = battle as { fighters: Rec[] };
  const [boat] = sent;
  if (sent.length !== 1 || !fighters.some((f) => f.boat === boat?.id)) return "stake";
  const on = (places: unknown) => (places as Rec[]).some((p) => p.island === stake.island);
  const held = on(holdings);
  const fits =
    (stake.what === "raid" && held) ||
    (stake.what === "assault" && !held && on((world as Rec).ports));
  const theirs = boat?.kind === SENT[stake.what as keyof typeof SENT];
  return fits && theirs ? null : "stake";
}

/** Anybody's ship. Other people's can be left with nobody aboard, after a bad enough fight. */
function faultInShip(ship: unknown, fewest: 0 | 1, sunk = false): Fault {
  if (!isRecord(ship)) return "ship";
  const { kind } = ship;
  if (!oneOf(kind, HULL_IDS)) return "ship kind";
  if (!point(ship) || !num(ship.heading) || !num(ship.speed) || !num(ship.turn)) return "ship";
  if (!oneOf(ship.rudder, [-1, 0, 1]) || !oneOf(ship.sail, [0, 1, 2])) return "ship orders";
  if (!flag(ship.anchored) || !(ship.aground === null || count(ship.aground))) return "ship status";
  if (!upTo(ship.hull, HULL.max) || (ship.hull === 0) !== sunk) return "hull";
  if (!upTo(ship.rig, RIG.max)) return "rig";
  if (!fittings(ship.gear, kind)) return "gear";
  if (!count(ship.hands, mostHands(ship as unknown as Ship)) || ship.hands < fewest) return "crew";
  if (!flag(ship.hungry) || !share(ship.meal)) return "crew";
  if (!goods(ship.hold) || weightOf(ship.hold) > mostAboard(kind)) return "cargo";
  return null;
}

/** No more of each than a hull has room for, whatever was allowed when they were fitted. */
function fittings(gear: unknown, kind: HullId): gear is Gear[] {
  if (!Array.isArray(gear) || !gear.every((g) => oneOf(g, FITTING_IDS))) return false;
  const empty = { kind, gear };
  return SLOTS.every((slot) => freeSlots(empty, slot) >= 0);
}

function faultInFleet({ called, laidUp, locker, holdings, home, tick }: Rec): Fault {
  if (!text(called)) return "ship's name";
  if (!Array.isArray(locker) || locker.length > LIMITS.locker) return "locker";
  if (!locker.every((g) => oneOf(g, FITTING_IDS))) return "locker";
  if (!list(laidUp, LIMITS.fleet)) return "fleet";
  const places = [home, ...(holdings as Rec[]).map((h) => h.island)];
  for (const berthed of laidUp) {
    const ok =
      text(berthed.called) &&
      oneOf(berthed.island, places) &&
      oneOf(berthed.how, ["kept", "building", "coming"]) &&
      soon(berthed.ready, tick as number, LIMITS.voyage);
    if (!ok) return "fleet";
    const fault = faultInShip(berthed.ship, 0);
    if (fault) return `a laid up ship's ${fault}`;
  }
  return null;
}

const okPerson = (p: unknown) =>
  isRecord(p) &&
  text(p.name) &&
  oneOf(p.role, ROLE_IDS) &&
  oneOf(p.trait, TRAIT_IDS) &&
  upTo(p.owed, 1000);

function faultInPeople({ people, ship }: Rec): Fault {
  if (!list(people, ROLE_IDS.length) || !people.every(okPerson)) return "people";
  const roles = people.map((p) => p.role);
  if (new Set(roles).size !== roles.length) return "people";
  return people.length <= ((ship as Rec).hands as number) ? null : "people";
}

/** The ids of every island, once `faultInLand` has passed them. */
const islandIds = (world: Rec) => (world.islands as Rec[]).map((i) => i.id);

/** Regions, islands and home, which have kept their shape since version 1. */
export function faultInLand(world: unknown, home: unknown): Fault {
  if (!isRecord(world) || !Array.isArray(world.regions) || !Array.isArray(world.islands))
    return "world";
  const { regions, islands } = world;
  if (regions.length === 0 || regions.length > LIMITS.regions) return "world size";
  if (islands.length > LIMITS.islands) return "world size";
  const okRegion = (r: unknown, i: number) =>
    isRecord(r) &&
    r.id === i &&
    point(r) &&
    text(r.name) &&
    oneOf(r.ring, ["hub", "inner", "middle", "rim"]);
  if (!regions.every(okRegion)) return "regions";
  const okIsland = (i: unknown) =>
    isRecord(i) &&
    count(i.id) &&
    count(i.region, regions.length - 1) &&
    upTo(i.reach, DISC.radius) &&
    point(i, i.reach) &&
    text(i.name) &&
    flag(i.seen) &&
    Array.isArray(i.coast) &&
    i.coast.length === ISLANDS.coastPoints &&
    i.coast.every((r) => upTo(r, i.reach as number) && r > 0);
  if (!islands.every(okIsland)) return "islands";
  const ids = islandIds(world);
  if (new Set(ids).size !== ids.length || !ids.includes(home) || !ids.includes(world.home))
    return "home";
  return null;
}

function faultInWorld(game: Rec): Fault {
  const land = faultInLand(game.world, game.home);
  if (land) return land;
  const world = game.world as Rec;
  if (!count(game.region, (world.regions as Rec[]).length - 1)) return "region";
  return faultInSites(game, world) ?? faultInPorts(game, world) ?? faultInWind(world.wind);
}

function faultInSites(game: Rec, world: Rec): Fault {
  const regions = world.regions as Rec[];
  const ids = new Set(islandIds(world));
  if (!list(world.sites, LIMITS.sites)) return "sites";
  const okSite = (s: Rec, i: number) =>
    s.id === i &&
    point(s) &&
    oneOf(s.kind, SITE_KIND_IDS) &&
    count(s.region, regions.length - 1) &&
    regions[s.region]?.ring !== "hub" &&
    (s.island === null || ids.has(s.island)) &&
    upTo(s.max, 1000) &&
    upTo(s.stock, s.max) &&
    share(s.unease) &&
    (s.shutUntil === null || soon(s.shutUntil, game.tick as number, UNEASE.shut)) &&
    flag(s.known);
  return world.sites.every(okSite) ? null : "sites";
}

function faultInPorts(game: Rec, world: Rec): Fault {
  const { islands, regions } = world as { islands: Rec[]; regions: Rec[] };
  const free = islands
    .filter((i) => i.id !== game.home && regions[i.region as number]?.ring !== "hub")
    .map((i) => i.id);
  if (!list(world.ports, LIMITS.islands)) return "ports";
  const { ports } = world;
  // Each at most once, or there would be two harbours to be in at the same time.
  if (
    !distinct(
      ports.map((p) => p.island),
      free,
    )
  )
    return "ports";
  const okBerth = (b: unknown) =>
    isRecord(b) &&
    (b.person === null || okPerson(b.person)) &&
    soon(b.until, game.tick as number, PEOPLE.stays * 2);
  const okPort = ({ makes, lacks, stock, usual, goodwill, ...rest }: Rec) =>
    (!("berth" in rest) || okBerth(rest.berth)) &&
    num(goodwill, CLAIM.most) &&
    distinct(makes, GOOD_IDS) &&
    distinct(lacks, GOOD_IDS) &&
    !makes.some((g) => lacks.includes(g)) &&
    goods(stock) &&
    goods(usual) &&
    // Prices divide by this.
    GOOD_IDS.every((id) => usual[id] > 0);
  return ports.every(okPort) ? null : "ports";
}

function faultInWind(wind: unknown): Fault {
  if (!isRecord(wind) || !num(wind.heading) || !Array.isArray(wind.phases)) return "wind";
  return wind.phases.length === 4 && wind.phases.every((p) => num(p)) ? null : "wind";
}

/** Something a workshop is making, or has made and can't put down. */
function okJob(job: unknown, now: number): boolean {
  if (!isRecord(job) || !oneOf(job.recipe, RECIPE_IDS)) return false;
  const { days, makes }: Recipe = RECIPES[job.recipe as RecipeId];
  const most = "good" in makes ? makes.amount : 0;
  const okLeft = !("left" in job) || (count(job.left, most) && job.left > 0);
  return okLeft && soon(job.ready, now, days);
}

/** The workshop at home, and the site being worked. */
function faultInJobs({ job, work, ship, world, tick }: Rec): Fault {
  if (job !== null && !okJob(job, tick as number)) return "workshop";
  const sites = (world as Rec).sites as Vec[];
  const at = ship as unknown as Vec & { anchored: boolean };
  const okWork = (w: unknown) =>
    isRecord(w) &&
    share(w.progress) &&
    count(w.site, sites.length - 1) &&
    at.anchored &&
    dist(sites[w.site] as Vec, at) <= SITES.reach;
  return work === null || okWork(work) ? null : "work";
}

function faultInTrades({ trades, world, home, tick }: Rec): Fault {
  if (!list(trades, UNEASE.most)) return "trades";
  if (
    !distinct(
      trades.map((t) => t.id),
      TRADE_IDS,
    )
  )
    return "trades";
  const away = islandIds(world as Rec).filter((id) => id !== home);
  // Each has the way out that its kind has, and only that, or it would never end.
  const okTrade = (t: Rec) => {
    const { ending }: Trade = TRADES[t.id as TradeId];
    const okUntil =
      ending.how === "wait" ? soon(t.until, tick as number, ending.days) : t.until === null;
    const okTo = ending.how === "deliver" ? oneOf(t.to, away) : t.to === null;
    return okUntil && okTo;
  };
  return trades.every(okTrade) ? null : "trades";
}

/** Whether this boat has gone down in the present fight. It is only forgotten when that is over. */
const isSunk = (battle: unknown, id: unknown) =>
  isRecord(battle) &&
  list(battle.fighters, LIMITS.fighters) &&
  battle.fighters.some((f) => f.boat === id && f.out === "sunk");

function faultInBoats({ boats, nextBoat, quiet, tick, world, battle }: Rec): Fault {
  if (!soon(quiet, tick as number, TRAFFIC.quiet)) return "boats";
  if (!count(nextBoat, RICH) || !list(boats, LIMITS.boats)) return "boats";
  if (new Set(boats.map((b) => b.id)).size !== boats.length) return "boats";
  const ids = islandIds(world as Rec);
  const okBound = (b: unknown) =>
    isRecord(b) && point(b) && (b.island === null || oneOf(b.island, ids));
  const okBoat = (b: Rec) =>
    count(b.id) &&
    b.id < nextBoat &&
    oneOf(b.kind, BOAT_KINDS) &&
    text(b.name) &&
    count(b.coin, RICH) &&
    (b.bound === null || okBound(b.bound)) &&
    oneOf(b.mood, ["sailing", "chasing", "fleeing"]) &&
    count(b.shy, 2 * AGES);
  for (const boat of boats) {
    if (!okBoat(boat)) return "boats";
    const fault = faultInShip(boat.ship, 0, isSunk(battle, boat.id));
    if (fault) return `another boat's ${fault}`;
  }
  return null;
}

/** Whether a boat of this id is about. */
const isAbout = (boats: unknown, id: unknown) => (boats as Rec[]).some((b) => b.id === id);

function faultInMeeting({ meeting, battle, boats }: Rec): Fault {
  if (meeting === null) return null;
  const ok =
    isRecord(meeting) &&
    battle === null &&
    isAbout(boats, meeting.boat) &&
    oneOf(meeting.by, ["you", "them"]) &&
    (meeting.toll === null || count(meeting.toll, RICH)) &&
    flag(meeting.talked) &&
    flag(meeting.demanded);
  return ok ? null : "meeting";
}

const facing = (v: unknown) => oneOf(v, FACINGS);
const hex = (v: unknown): v is Rec =>
  isRecord(v) &&
  num(v.q, FIELD.radius) &&
  num(v.r, FIELD.radius) &&
  Number.isInteger(v.q) &&
  Number.isInteger(v.r) &&
  hexDistance(v as unknown as Hex, { q: 0, r: 0 }) <= FIELD.radius;

function faultInBattle({ battle, boats, ship }: Rec): Fault {
  if (battle === null) return null;
  if (!isRecord(battle)) return "battle";
  const { land, wind, drift, fighters, turn, round, stage, log } = battle;
  if (!list(land, 3 * FIELD.radius * (FIELD.radius + 1) + 1) || !land.every(hex))
    return "battle land";
  if (!isRecord(wind) || !facing(wind.to) || !share(wind.strength)) return "battle wind";
  const okDrift = (d: unknown) =>
    isRecord(d) && facing(d.to) && count(d.every, 1000) && d.every > 0;
  if (drift !== null && !okDrift(drift)) return "battle drift";

  if (!list(fighters, LIMITS.fighters) || fighters.length < 2) return "fighters";
  const [first, ...others] = fighters as [Rec, ...Rec[]];
  if (first.boat !== null || first.side !== "you") return "fighters";
  if (new Set(others.map((f) => f.boat)).size !== others.length) return "fighters";
  if (!others.every((f) => isAbout(boats, f.boat))) return "fighters";
  const shipOf = (f: Rec) =>
    (f.boat === null ? ship : (boats as Rec[]).find((b) => b.id === f.boat)?.ship) as Rec;
  const okFighter = (f: Rec) =>
    oneOf(f.side, ["you", "them"]) &&
    hex(f.at) &&
    facing(f.facing) &&
    upTo(f.most, 100) &&
    upTo(f.moves, f.most) &&
    flag(f.acted) &&
    flag(f.braced) &&
    count(f.began, mostHands(shipOf(f) as unknown as Ship)) &&
    oneOf(f.out, ["struck", "fled", "sunk", null]);
  if (!fighters.every(okFighter)) return "fighters";

  if (!count(turn, fighters.length - 1)) return "battle turn";
  if (!count(round, 10_000)) return "battle round";
  // Somebody has to be able to end it.
  const left = (side: string) => fighters.some((f) => f.side === side && f.out === null);
  const beaten = fighters.some((f) => f.side === "them" && f.out === "struck");
  const okStage =
    stage === "fight"
      ? left("you") && left("them") && fighters[turn]?.out === null
      : stage === "spoils" && first.out === null && beaten && !left("them");
  if (!okStage) return "battle stage";
  if (!list(log, LIMITS.log) || !log.every((n) => okNote(n, fighters.length))) return "battle log";
  return null;
}

/** Each kind of note, and what the rest of it must be. */
function okNote(note: Rec, fighters: number): boolean {
  const who = (v: unknown) => count(v, fighters - 1);
  const amount = (v: unknown) => upTo(v, 1000);
  if (note.what === "round") return count(note.round, 10_000);
  if (!who(note.who)) return false;
  switch (note.what) {
    case "moved":
      return hex(note.from) && hex(note.to) && facing(note.facing);
    case "turned":
      return facing(note.facing);
    case "drifted":
      return hex(note.from) && hex(note.to);
    case "fired":
      return (
        who(note.at) &&
        oneOf(note.aim, ["hull", "rig", "crew"]) &&
        (!("by" in note) || oneOf(note.by, ["muskets", "guns", "chaser"])) &&
        (!("felled" in note) || amount(note.felled)) &&
        [note.shots, note.hits, note.lost].every(amount)
      );
    case "mended":
      return oneOf(note.part, ["hull", "rig"]) && amount(note.by);
    case "boarded":
      return who(note.at) && flag(note.won) && [note.lost, note.felled].every(amount);
    case "braced":
    case "struck":
    case "sank":
    case "fled":
      return true;
    default:
      return false;
  }
}
