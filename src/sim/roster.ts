import { SEA_CLAIMS } from "../content/claiming";
import { PEOPLE_NAMES } from "../content/crew";
import { SERVICE } from "../content/roster";
import { SEA as ASYLUM } from "../content/seas/asylum-words";
import { LANDING } from "../content/tuning";
import { mostHands, recordedHands } from "./fittings";
import { pick, seedRng } from "./rng";
import type { Ship } from "./sailing";
import { returned } from "./seas/afterglow";
import type { Captain, Game } from "./state";
import { atCoast, islandById } from "./world";

export interface Hand {
  name: string;
  origin: number;
  xp: number;
  specialist?: true;
}
export interface Flotilla {
  name: string;
  region: number;
  xp: number;
  captain: Hand;
  /** The next name in the muster, independent of the weather and events. */
  next: number;
}
export interface ShipLog {
  port: number;
  xp: number;
  crew: Hand[];
  /** The last reading of the aggregate standing. Losses don't unteach the survivors. */
  standing: number;
}

export function rank(xp: number) {
  const bands = SERVICE.levels;
  const level = bands.findLastIndex((n) => n <= xp) + 1;
  const start = bands[level - 1] ?? 0;
  const next = bands[level];
  return { level, share: next === undefined ? 1 : (xp - start) / (next - start) };
}

function enlist(game: Game, origin: number, n: number): Hand {
  const rng = seedRng(`muster:${game.seed}:${n}`);
  const drawn = `${pick(rng, PEOPLE_NAMES.first)} ${pick(rng, PEOPLE_NAMES.last)}`;
  const taken = (name: string) =>
    game.seas[ASYLUM]?.facts.hand === name ||
    returned(game, name) ||
    game.flotilla?.captain.name === name ||
    game.people.some((person) => person.name === name) ||
    game.captains.some((c) => c.name === name) ||
    [game, ...game.captains, ...game.laidUp].some(({ ship }) =>
      ship.logbook?.crew.some((p) => p.name === name),
    );
  let name = drawn;
  let suffix = 2;
  while (taken(name)) name = SERVICE.namesake(drawn, suffix++);
  for (const sea of SEA_CLAIMS) origin = sea.recruit?.(game, origin, n) ?? origin;
  return { name, origin, xp: 0 };
}

function firstWatch(game: Game): Flotilla {
  return {
    name: pick(seedRng(`flotilla:${game.seed}`), SERVICE.flotillas),
    region: islandById(game.world, game.home).region,
    xp: 0,
    captain: enlist(game, game.home, 0),
    next: 1,
  };
}

function credit(
  fleet: Flotilla,
  log: ShipLog,
  officer: Captain | Hand,
  earned: number,
  rate: typeof SERVICE.sea | typeof SERVICE.harvest,
) {
  fleet.xp += earned * rate.flotilla;
  log.xp += earned * rate.hull;
  officer.xp = (officer.xp ?? 0) + earned * rate.captain;
  for (const hand of log.crew) hand.xp += earned * rate.hand;
}

/** Called only once the goods are actually aboard. */
export function recordHarvest(game: Game, ship: Ship): void {
  if (!game.flotilla || !ship.logbook || (ship !== game.ship && ship.logbook === game.ship.logbook))
    syncRoster(game);
  const fleet = game.flotilla as Flotilla;
  const captain = ship === game.ship ? fleet.captain : game.captains.find((c) => c.ship === ship);
  if (captain && ship.logbook) credit(fleet, ship.logbook, captain, 1, SERVICE.harvest);
}

/** Only the flagship and ships on manual courses come into port by coordinates. */
function berthed(game: Game, ship: Ship, last: number): number {
  if (!ship.anchored) return last;
  for (const land of game.world.islands) {
    const reach = land.reach + LANDING;
    if (
      Math.abs(ship.x - land.x) > reach ||
      Math.abs(ship.y - land.y) > reach ||
      !atCoast(land, ship)
    )
      continue;
    const here = ({ island }: { island: number }) => island === land.id;
    if (game.world.ports.some(here)) {
      if (!game.visitedMarkets.includes(land.id)) game.visitedMarkets.push(land.id);
      // A captain can make landfall beyond the flagship’s sight.
      if (ship !== game.ship) land.seen = true;
      return land.id;
    }
    if (land.id === last || land.id === game.home || game.holdings.some(here)) return land.id;
  }
  return last;
}

/** Only rearrange the muster when numbers change or somebody signs on or leaves. */
function muster(game: Game, fleet: Flotilla): void {
  const owners = [game, ...game.captains, ...game.laidUp];
  const available: Hand[] = [];
  const aboard = new Set<string>();
  const specialists = new Map<string, Hand>();
  const books = new Set<ShipLog>();
  for (const { ship } of owners) {
    // Hulls made from a shared specification must be as independent as after a save round trip.
    if (ship.logbook && books.has(ship.logbook))
      ship.logbook = { ...ship.logbook, crew: ship.logbook.crew.map((p) => ({ ...p })) };
    if (ship.logbook) books.add(ship.logbook);
  }
  for (const { ship } of owners) {
    const log = ship.logbook as ShipLog;
    for (const p of log.crew) if (p.specialist) specialists.set(p.name, p);
    log.crew = log.crew.filter((p) => !p.specialist);
    const berths = ship.hands - (ship === game.ship ? game.people.length : 0);
    available.push(...log.crew.splice(Math.max(0, berths)));
    for (const hand of log.crew) aboard.add(hand.name);
  }
  for (const owner of owners) {
    const { ship } = owner;
    const log = ship.logbook as ShipLog;
    const names = ship === game.ship ? game.people : [];
    const origin = "origin" in owner && owner.origin !== undefined ? owner.origin : log.port;
    while (log.crew.length + names.length < ship.hands) {
      let hand = available.shift();
      while (hand && aboard.has(hand.name)) hand = available.shift();
      hand ??= enlist(game, origin, fleet.next++);
      aboard.add(hand.name);
      log.crew.push(hand);
    }
    for (const person of names) {
      log.crew.push(
        specialists.get(person.name) ?? {
          name: person.name,
          origin: log.port,
          xp: 0,
          specialist: true,
        },
      );
    }
  }
}

function book(ship: Ship, port: number): ShipLog {
  ship.logbook ??= { xp: 0, standing: ship.xp, port, crew: [] };
  return ship.logbook;
}

function learn(fleet: Flotilla, ship: Ship, log: ShipLog, officer: Captain | Hand) {
  const change = ship.xp - log.standing;
  log.standing = ship.xp;
  if (change > 0) credit(fleet, log, officer, change, SERVICE.sea);
}

/** Follow ships, skippers and hands as they move between commands. */
export function syncRoster(game: Game, passive = false): void {
  game.flotilla ??= firstWatch(game);
  const fleet = game.flotilla;
  const flag = book(game.ship, game.home);
  flag.port = berthed(game, game.ship, flag.port);
  let changed =
    flag.crew.length !== game.ship.hands ||
    game.people.some(
      (p, i) => flag.crew[flag.crew.length - game.people.length + i]?.name !== p.name,
    );
  for (const c of game.captains) {
    c.xp ??= 0;
    c.origin ??= c.leg?.from ?? c.island;
    // A ship newly made from the flagship's specification needs its own book.
    if (c.ship.logbook === flag) delete c.ship.logbook;
    const log = book(c.ship, c.origin);
    if (!c.course) log.port = c.leg?.from ?? c.island;
    if (c.course?.arrived) {
      // The boat on the chart carries the live anchor state. The stored hull may still be at rest.
      const afloat = game.boats.find((b) => b.captain === c.id);
      if (afloat) log.port = berthed(game, afloat.ship, log.port);
    }
    if (log.crew.length !== c.ship.hands) changed = true;
  }
  for (const { ship, island } of game.laidUp) {
    // Existing laid-up crews only move on orders. The yard can launch a new hull between them.
    if (passive && ship.logbook) continue;
    if (ship.logbook === flag) delete ship.logbook;
    const log = book(ship, island);
    log.port = island;
    if (log.crew.length !== ship.hands) changed = true;
  }
  if (changed) muster(game, fleet);
  learn(fleet, game.ship, flag, fleet.captain);
  for (const c of game.captains) learn(fleet, c.ship, c.ship.logbook as ShipLog, c);
}

/** Called after the ship, island and captain checks. */
export function validRoster(game: Game): boolean {
  const fleet = game.flotilla;
  const score = (n: number) => Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER;
  const name = (s: string) => typeof s === "string" && s.trim().length > 0;
  const islands = new Set(game.world.islands.map((i) => i.id));
  const port = (id: number) => islands.has(id);
  const person = (p: Hand) =>
    !!p &&
    name(p.name) &&
    score(p.xp) &&
    port(p.origin) &&
    (p.specialist === undefined || p.specialist === true);
  if (
    fleet !== undefined &&
    (!fleet ||
      !name(fleet.name) ||
      !score(fleet.xp) ||
      !Number.isSafeInteger(fleet.next) ||
      fleet.next < 1 ||
      !person(fleet.captain) ||
      !game.world.regions.some((r) => r.id === fleet.region))
  )
    return false;
  if (
    game.captains.some(
      (c) => (c.xp !== undefined && !score(c.xp)) || (c.origin !== undefined && !port(c.origin)),
    )
  )
    return false;
  return [game, ...game.captains, ...game.laidUp].every(({ ship }) => {
    const l = ship.logbook;
    return (
      l === undefined ||
      (!!l &&
        score(l.xp) &&
        score(l.standing) &&
        port(l.port) &&
        Array.isArray(l.crew) &&
        l.crew.length <= (game.seas[ASYLUM] ? recordedHands(ship) : mostHands(ship)) &&
        l.crew.every(person))
    );
  });
}
