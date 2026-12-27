import {
  BOAT_NAMES,
  BOATS,
  type BoatClass,
  type BoatKind,
  HAGGLE,
  OUTFITS,
  type OutfitId,
  TRAFFIC,
} from "../content/boats";
import { GADGET_IDS, GADGETS } from "../content/fittings";
import { type Gear, GOODS, type Good, type Goods } from "../content/goods";
import { HULL_IDS, HULLS, type HullId } from "../content/hulls";
import { POWERS, type PowerId } from "../content/powers";
import { DISC, HULL, RIG } from "../content/tuning";
import { startBattle } from "./battle";
import { noGoods, roomIn, weightOf } from "./cargo";
import { callFleets, isOnErrand } from "./convoy";
import { barToFit, mostHands } from "./fittings";
import { dist, polar, TAU, type Vec } from "./geometry";
import { handlingFor } from "./handling";
import { sailorOf, steerFor } from "./pilot";
import { inPort } from "./port";
import { powerOf } from "./powers";
import { landOf } from "./regions";
import { int, next, pick, type Rng, range, seedRng } from "./rng";
import { type Ship, sail } from "./sailing";
import { weighted } from "./sites";
import { type Boat, type Game, type GameEvent, isHeld, isNight, secondsOf, ticksIn } from "./state";
import { isArmed, soundnessFor, strengthNow, strengthOf } from "./strength";
import { effectsAboard, effectsOf } from "./trades";
import {
  atCoast,
  coastRadius,
  type Island,
  islandById,
  type Ring,
  regionAt,
  type World,
} from "./world";

/** Tries at finding open water before giving up until next time. */
const TRIES = 20;
/** Close enough to a place at sea to call it reached. */
const ARRIVED = 200;
/** How far ahead of itself a fleeing boat looks. */
const AWAY = 2000;

/** One tick for everybody else afloat: sailing, thinking, arriving, and hailing the player. */
export function passBoats(game: Game): GameEvent[] {
  const { tick, world } = game;
  if (tick % TRAFFIC.think === 0) keepCompany(game);
  const night = isNight(game);
  const time = secondsOf(game);
  const events: GameEvent[] = [];
  for (const boat of game.boats) {
    const { ship } = boat;
    // Swinging round fast, it must think more often, or it would pass its course and come back.
    const every = Math.abs(ship.turn) > TRAFFIC.swinging ? TRAFFIC.turning : TRAFFIC.think;
    if ((tick + boat.id) % every === 0) events.push(...think(game, boat));
    // Whatever it bumps into, it knew was there.
    if (!ship.anchored) sail(ship, around(world, ship), time, handlingFor(ship, night));
  }
  return events;
}

/** How far from a boat to keep its islands ready, and how far it may go before looking again. */
const AROUND = 1300;
const STALE = 400;

/**
 * The planet, with only the islands near a boat. Going through all of them for every boat on every
 * tick is most of the work there is. Only a memory of what the planet already says: with it or
 * without it, everything happens the same.
 */
const surroundings = new WeakMap<Ship, { from: Island[]; at: Vec; near: World }>();

function around(world: World, ship: Ship): World {
  const known = surroundings.get(ship);
  if (known?.from === world.islands && dist(known.at, ship) < STALE) return known.near;
  const near = {
    ...world,
    islands: world.islands.filter((i) => dist(i, ship) < i.reach + AROUND),
  };
  surroundings.set(ship, { from: world.islands, at: { x: ship.x, y: ship.y }, near });
  return near;
}

const awayFrom = (game: Game, boat: Boat) => dist(boat.ship, game.ship);

export const sightOf = (game: Game): number => TRAFFIC.sight * effectsOf(game).sight;

/** Boats the player can make out from here. */
export function boatsInSight(game: Game): Boat[] {
  const far = sightOf(game);
  return game.boats.filter((b) => awayFrom(game, b) <= far);
}

/** The nearest boat close enough to talk to that is willing to, if there is one. */
export function boatInReach(game: Game): Boat | null {
  if (inPort(game)) return null;
  let best: Boat | null = null;
  let nearest: number = TRAFFIC.hail;
  for (const boat of game.boats) {
    const d = awayFrom(game, boat);
    if (d > nearest || isShy(game, boat)) continue;
    best = boat;
    nearest = d;
  }
  return best;
}

export const isShy = (game: Game, boat: Boat): boolean => game.tick < boat.shy;

/** Whether it sails for a power that the player is at war with. */
export const isEnemy = (game: Game, { flag }: Pick<Boat, "flag">): boolean =>
  flag !== undefined && powerOf(game, flag).terms.kind === "war";

/** Whatever this boat had with the player is over. After one that gave chase, no other does for a while. */
export function leaveBe(game: Game, boat: Boat): void {
  boat.shy = game.tick + ticksIn(TRAFFIC.shy);
  if (BOATS[boat.kind].tolls || boat.mood === "chasing")
    game.quiet = game.tick + ticksIn(TRAFFIC.quiet);
  if (boat.mood === "chasing") boat.mood = "sailing";
}

/** The player has attacked or robbed somebody. Every trader who saw it makes itself scarce. */
export function scatter(game: Game): void {
  for (const boat of game.boats) {
    if (boat.kind !== "trader" || awayFrom(game, boat) > TRAFFIC.sight) continue;
    boat.mood = "fleeing";
    boat.shy = game.tick + ticksIn(TRAFFIC.shy);
  }
}

// ---- Coming and going

const ringHere = (game: Game): Ring => {
  const region = game.world.regions[game.region];
  if (!region) throw new Error(`no region ${game.region}`);
  return region.ring;
};

export const isSafe = (at: Vec): boolean => Math.hypot(at.x, at.y) <= DISC.radius * TRAFFIC.safe;

const isOpen = (game: Game, at: Vec) =>
  isSafe(at) && game.world.islands.every((i) => dist(i, at) > i.reach + TRAFFIC.clear);

/** Forget the boats that are far away, and let others appear beyond the horizon. */
function keepCompany(game: Game): void {
  const sight = sightOf(game);
  game.boats = game.boats.filter(({ ship }) => {
    const away = dist(ship, game.ship);
    // One that strays too near the rim goes unseen if it can, but it can't be let go over.
    const limit = away > sight ? TRAFFIC.lost : TRAFFIC.over;
    return away <= TRAFFIC.gone && Math.hypot(ship.x, ship.y) <= DISC.radius * limit;
  });
  callFleets(game);
  const ring = ringHere(game);
  // Fleets come on top, or a busy sea would have nobody else on it.
  const others = game.boats.filter((b) => b.fleet === undefined).length;
  for (let n = others; n < TRAFFIC.boats[ring]; n++) {
    const at = beyondSight(game);
    if (at) game.boats.push(newBoat(game, ring, at));
  }
}

/** Open water the player can't see, even with help. */
function beyondSight(game: Game): Vec | null {
  const near = Math.max(TRAFFIC.appear[0], sightOf(game) * 1.05);
  const far = Math.max(TRAFFIC.appear[1], near * 1.1);
  for (let i = 0; i < TRIES; i++) {
    const off = polar(next(game.rng) * TAU, range(game.rng, near, far));
    const at = { x: game.ship.x + off.x, y: game.ship.y + off.y };
    if (isOpen(game, at)) return at;
  }
  return null;
}

function newBoat(game: Game, ring: Ring, at: Vec): Boat {
  const { rng } = game;
  const waters = ring === "hub" ? "inner" : ring;
  // Pirates stay near the player and traders don't, so without a limit they would pile up.
  const pirates = game.boats.filter((b) => b.kind === "pirate").length;
  const enough = pirates >= Math.ceil(TRAFFIC.pirates[ring] * TRAFFIC.boats[ring]);
  const whose = watersOf(game, at);
  const kind: BoatKind =
    whose && isPatrolled(game, ring)
      ? "patrol"
      : !enough && next(rng) < TRAFFIC.pirates[ring]
        ? "pirate"
        : "trader";
  const theirs = kind === "patrol" || (kind === "trader" && whose && next(rng) < TRAFFIC.theirs);
  const { cls, gadgets } = classFor(kind, whose, ring);
  const build = match(rng, cls, waters, TRAFFIC.match[ring], strengthNow(game), gadgets);
  const boat = fitOut(game, rng, kind, waters, build, at);
  if (whose && theirs) boat.flag = whose;
  // The ports nearest the player, so that they pass close enough to be met.
  boat.bound = destination(game, boat, game.ship);
  if (boat.bound) boat.ship.heading = Math.atan2(boat.bound.y - at.y, boat.bound.x - at.x);
  return boat;
}

/** The power whose waters these are: whoever has the nearest island, if that is near enough. */
function watersOf(game: Game, at: Vec): PowerId | null {
  let whose: PowerId | null = null;
  let nearest: number = TRAFFIC.waters;
  for (const { by, island } of game.domains) {
    const d = dist(landOf(game, island), at);
    if (d > nearest) continue;
    whose = by;
    nearest = d;
  }
  return whose;
}

/** Whether the next boat in a power's waters is a patrol. Like pirates, they stay, so there is a limit. */
function isPatrolled(game: Game, ring: Ring): boolean {
  const patrols = game.boats.filter((b) => b.kind === "patrol" && b.fleet === undefined).length;
  const most = Math.ceil(TRAFFIC.patrols * TRAFFIC.boats[ring]);
  return patrols < most && next(game.rng) < TRAFFIC.patrols;
}

/** What somebody of this kind sails, and the chance of something odd aboard. Patrols suit their power. */
export function classFor(
  kind: BoatKind,
  by: PowerId | null,
  ring: Ring,
): { cls: BoatClass; gadgets: number } {
  if (kind !== "patrol" || !by) return { cls: BOATS[kind], gadgets: GADGETS.boat[ring] };
  const { hulls, outfits, gadgets } = POWERS[by].patrols;
  return { cls: { ...BOATS.patrol, hulls, outfits }, gadgets };
}

/** Give a ship a name, a cargo and some coin, and somewhere to be. */
export function fitOut(
  game: Game,
  rng: Rng,
  kind: BoatKind,
  waters: Exclude<Ring, "hub">,
  build: Build,
  at: Vec,
): Boat {
  const cls: BoatClass = BOATS[kind];
  return {
    id: game.nextBoat++,
    kind,
    name: newName(game, rng),
    ship: {
      ...build,
      ...at,
      heading: 0,
      speed: 0,
      turn: 0,
      rudder: 0,
      sail: 2,
      anchored: false,
      aground: null,
      hungry: false,
      meal: 0,
      hold: lade(rng, cls, waters, roomIn(build)),
    },
    coin: Math.round((int(rng, ...cls.coin) * HULLS[build.kind].hold) / HULLS.skiff.hold),
    bound: null,
    mood: "sailing",
    shy: 0,
  };
}

const allNames = () => {
  const { first, last } = BOAT_NAMES;
  return first.flatMap((a) => last.map((b) => `${a} ${b}`));
};

/** A name that none of the player's ships has, nor anybody else afloat. */
export function newName({ called, boats, laidUp }: Game, rng: Rng): string {
  const taken = new Set([called, ...boats.map((b) => b.name), ...laidUp.map((l) => l.called)]);
  // Somebody with a fleet can use up every name there is, and after that they are numbered.
  for (let n = 1; ; n++) {
    const names = allNames().map((name) => (n === 1 ? name : `${name} ${n}`));
    const free = names.filter((name) => !taken.has(name));
    if (free.length > 0) return pick(rng, free);
  }
}

/** What the player's first ship is called, on this planet. */
export const christen = (seed: string): string => pick(seedRng(`ship:${seed}`), allNames());

/** Fill part of a hold with a few kinds of thing. */
function lade(rng: Rng, cls: BoatClass, ring: Exclude<Ring, "hub">, room: number): Goods {
  const hold = noGoods({ provisions: int(rng, 2, 5) });
  const want = room * range(rng, ...cls.laden);
  for (let lot = 0; lot < 3; lot++) {
    const good = weighted<Good>(rng, cls.cargo[ring]);
    const fits = Math.floor((want - weightOf(hold)) / GOODS[good].weight);
    if (fits > 0) hold[good] += int(rng, Math.ceil(fits / 3), fits);
  }
  return hold;
}

export type Build = Pick<Ship, "kind" | "hands" | "gear" | "hull" | "rig">;

const WORN = { hull: (HULL.max * TRAFFIC.worn) / 100, rig: (RIG.max * TRAFFIC.worn) / 100 };
const SOUND = { hull: HULL.max, rig: RIG.max };

const OUTFIT_IDS = Object.keys(OUTFITS) as OutfitId[];
const sizeOf = (kind: HullId) => HULL_IDS.indexOf(kind);

/** What a hull ends up with, going down the list of what somebody wanted. Null if it is too small. */
function fitted(kind: HullId, outfit: OutfitId, gadget: Gear | null): Gear[] | null {
  const { gear, least }: { gear: readonly Gear[]; least?: HullId } = OUTFITS[outfit];
  if (least && sizeOf(kind) < sizeOf(least)) return null;
  const has: Gear[] = [];
  for (const id of gadget ? [...gear, gadget] : gear)
    if (barToFit({ kind, gear: has }, id) === null) has.push(id);
  return has;
}

/** A hull, fitted out and manned, with its strength when it is sound. */
interface Crewed {
  kind: HullId;
  gear: Gear[];
  hands: number;
  best: number;
}

/** Every crew that could sail a hull fitted out like this. */
function crewsFor(kind: HullId, outfit: OutfitId, gadget: Gear | null): Crewed[] {
  const gear = fitted(kind, outfit, gadget);
  if (!gear) return [];
  const { minHands } = HULLS[kind];
  const effects = effectsAboard({ gear });
  return Array.from({ length: mostHands({ kind, gear }) - minHands + 1 }, (_, i) => {
    const hands = minHands + i;
    return { kind, gear, hands, best: strengthOf({ kind, gear, hands, ...SOUND }, effects) };
  });
}

/** Share of its best strength that the worst-worn ship has left. */
const wornShare = () => {
  const ship = { kind: "skiff", hands: 1, gear: [] } as const;
  return strengthOf({ ...ship, ...WORN }) / strengthOf({ ...ship, ...SOUND });
};

/**
 * A ship between these many times as strong as `mine`, or the nearest to it that floats. `gadgets` is
 * the chance that it has something odd aboard.
 */
export function match(
  rng: Rng,
  cls: BoatClass,
  ring: Exclude<Ring, "hub">,
  [least, most]: readonly [number, number],
  mine: number,
  gadgets: number = GADGETS.boat[ring],
): Build {
  const from = least * mine;
  const to = most * mine;
  const worn = wornShare();
  const gadget = next(rng) < gadgets ? pick(rng, GADGET_IDS) : null;
  const ways = OUTFIT_IDS.filter((id) => (cls.outfits[id] ?? 0) > 0);
  const known = new Map<HullId, Partial<Record<OutfitId, Crewed[]>>>();
  /** The crews that could bring this hull out right, in some state of repair, by how it is fitted. */
  const crews = (kind: HullId) => {
    const before = known.get(kind);
    if (before) return before;
    const suit: Partial<Record<OutfitId, Crewed[]>> = {};
    for (const id of ways) {
      const some = crewsFor(kind, id, gadget).filter(
        ({ best }) => best * worn <= to && best >= from,
      );
      if (some.length > 0) suit[id] = some;
    }
    known.set(kind, suit);
    return suit;
  };
  const suits = (kind: HullId) => Object.keys(crews(kind)).length > 0;

  const usual = likely(cls.hulls[ring], suits);
  // Out of its depth, the player still meets people its own size: some skiffs go anywhere.
  const around = HULL_IDS.slice(0, sizeOf(TRAFFIC.biggest[ring]) + 1);
  const kind = Object.keys(usual).length > 0 ? weighted<HullId>(rng, usual) : around.find(suits);
  if (!kind) {
    const all = around.flatMap((k) => ways.flatMap((id) => crewsFor(k, id, gadget)));
    const off = ({ best }: Crewed) => Math.max(from / best, (best * worn) / to);
    const { best, ...ship } = all.reduce((a, b) => (off(b) < off(a) ? b : a));
    return { ...ship, ...(best < from ? SOUND : WORN) };
  }
  const suit = crews(kind);
  const outfit = weighted<OutfitId>(
    rng,
    likely(cls.outfits, (id) => id in suit),
  );
  const { best, ...ship } = pick(rng, suit[outfit] as Crewed[]);
  const strength = range(rng, Math.max(from, best * worn), Math.min(to, best));
  return { ...ship, ...wear(rng, soundnessFor(strength / best)) };
}

/** Only the chances that pass a test. */
function likely<K extends string>(
  chances: Partial<Record<K, number>>,
  test: (key: K) => boolean,
): Partial<Record<K, number>> {
  const kept = (Object.entries(chances) as [K, number][]).filter(([key]) => test(key));
  return Object.fromEntries(kept) as Partial<Record<K, number>>;
}

/** Share the damage out between hull and rig, so that together they are this sound. */
function wear(rng: Rng, soundness: number): Pick<Ship, "hull" | "rig"> {
  const spare = Math.max(0, Math.min(1 - soundness, soundness - TRAFFIC.worn / 100));
  const tilt = range(rng, -spare, spare);
  // Fractions can add up to a hair over 1, which a save would be right to object to.
  return {
    hull: HULL.max * Math.min(1, soundness + tilt),
    rig: RIG.max * Math.min(1, soundness - tilt),
  };
}

// ---- Thinking

/** Decide what it is about, and set the helm for it. */
function think(game: Game, boat: Boat): GameEvent[] {
  const { ship } = boat;
  boat.mood = moodNow(game, boat);
  if (boat.mood === "chasing" && awayFrom(game, boat) <= TRAFFIC.hail) return confront(game, boat);
  if (ship.anchored) {
    const stays = next(game.rng) >= TRAFFIC.think / ticksIn(TRAFFIC.stay);
    if (stays && boat.mood === "sailing") return [];
    ship.anchored = false;
    // A fleet that has got there early waits for its moment.
    if (boat.fleet === undefined) boat.bound = destination(game, boat, ship);
  }
  const to = target(game, boat);
  Object.assign(
    ship,
    to
      ? steerFor({ ...sailorOf(game, ship), world: around(game.world, ship) }, to)
      : { sail: 0, rudder: 0 },
  );
  return [];
}

function moodNow(game: Game, boat: Boat): Boat["mood"] {
  const { mood, kind } = boat;
  if (mood === "fleeing" && isShy(game, boat)) return "fleeing";
  // Traders keep clear of anybody their power is at war with.
  if (kind === "trader" && isEnemy(game, boat)) {
    const near = mood === "fleeing" ? TRAFFIC.shake : TRAFFIC.chase;
    return awayFrom(game, boat) <= near ? "fleeing" : "sailing";
  }
  if (mood === "fleeing" || !isHunter(game, boat)) return "sailing";
  const { tolls } = BOATS[kind];
  const reach =
    (mood === "chasing" ? TRAFFIC.shake : TRAFFIC.chase) * (tolls ? effectsOf(game).pirates : 1);
  if (awayFrom(game, boat) > reach || !likesItsChances(game, boat)) return "sailing";
  return mood !== "chasing" && tolls && isWatched(game, boat) ? "sailing" : "chasing";
}

/** Whether it gives chase at all: pirates, and in a war the other side's patrols, unless they are busy. */
export const isHunter = (game: Game, boat: Boat): boolean =>
  BOATS[boat.kind].tolls ||
  (boat.kind === "patrol" && isEnemy(game, boat) && !isOnErrand(game, boat));

/** Whether there is a patrol in sight of it, which is no place to start anything. */
const isWatched = (game: Game, { ship }: Boat): boolean =>
  game.boats.some((b) => b.kind === "patrol" && dist(b.ship, ship) <= TRAFFIC.sight);

/** Whether this boat would stop the player, and thinks it could. */
function likesItsChances(game: Game, boat: Boat): boolean {
  if (isShy(game, boat) || !isSafe(game.ship)) return false;
  if (game.tick < game.quiet) return false;
  const ring = ringHere(game);
  // Close to the middle of things, even they are ashamed to rob the unarmed.
  if ((ring === "inner" || ring === "hub") && !isArmed(game.ship)) return false;
  if (strengthOf(boat.ship) < strengthNow(game) * TRAFFIC.bold) return false;
  return !inPort(game);
}

/** It has caught up with the player. Pirates want money, and patrols don't want to talk. */
export function confront(game: Game, boat: Boat): GameEvent[] {
  if (boat.kind !== "patrol") return accost(game, boat);
  if (isHeld(game)) return [];
  leaveBe(game, boat);
  return startBattle(game, boat.id, "them");
}

/** Stop the player and ask for money. */
export function accost(game: Game, boat: Boat): GameEvent[] {
  if (isHeld(game)) return [];
  const toll = Math.max(HAGGLE.least, Math.floor(game.coin * HAGGLE.toll));
  game.meeting = { boat: boat.id, by: "them", toll, talked: false, demanded: false };
  return [{ type: "hailed", boat: boat.id, toll }];
}

/** Where to point the boat now, or null if there is nowhere to go. */
function target(game: Game, boat: Boat): Vec | null {
  const { ship } = boat;
  if (boat.mood === "chasing") return game.ship;
  if (boat.mood === "fleeing" && awayFrom(game, boat) < TRAFFIC.shake) return wayOut(game, ship);
  if (!boat.bound || hasArrived(game, boat)) {
    if (boat.bound?.island != null) {
      Object.assign(ship, { anchored: true, speed: 0, turn: 0 });
      return null;
    }
    boat.bound = destination(game, boat, ship);
  }
  return boat.bound;
}

function hasArrived(game: Game, { bound, ship }: Boat): boolean {
  if (!bound) return false;
  if (bound.island === null) return dist(bound, ship) < ARRIVED;
  return atCoast(islandById(game.world, bound.island), ship);
}

/** Straight away from the player, but not off the planet. */
function wayOut(game: Game, ship: Ship): Vec {
  const off = polar(Math.atan2(ship.y - game.ship.y, ship.x - game.ship.x), AWAY);
  const to = { x: ship.x + off.x, y: ship.y + off.y };
  const pull = Math.min(1, (DISC.radius * TRAFFIC.safe) / Math.hypot(to.x, to.y));
  return { x: to.x * pull, y: to.y * pull };
}

/** Somewhere new to go: for a trader, one of the ports nearest to `near`, and for a patrol an island. */
function destination(game: Game, boat: Boat, near: Vec): Boat["bound"] {
  const { kind, flag, bound } = boat;
  const places = kind === "trader" ? havens(game) : kind === "patrol" ? beats(game, flag) : [];
  const nearest = places
    .filter((i) => i.id !== bound?.island)
    .sort((a, b) => dist(a, near) - dist(b, near))
    .slice(0, TRAFFIC.calls);
  if (nearest.length === 0) return prowlPoint(game);
  return roadstead(game, pick(game.rng, nearest), boat.ship);
}

/** Where a patrol calls: the islands of whoever sent it. */
const beats = (game: Game, flag: PowerId | undefined): Island[] =>
  game.domains
    .filter((d) => d.by === flag)
    .map((d) => landOf(game, d.island))
    .filter(isSafe);

/** Where traders call: ports, or failing that any island worth the name. */
function havens(game: Game): Island[] {
  const { world } = game;
  const ports = world.ports.map((p) => islandById(world, p.island)).filter(isSafe);
  if (ports.length > 0) return ports;
  return world.islands.filter((i) => i.region !== 0 && i.reach >= TRAFFIC.haven && isSafe(i));
}

/** Just off an island, on the side the ship is coming from. */
export function roadstead(game: Game, island: Island, ship: Ship): Boat["bound"] {
  const angle = Math.atan2(ship.y - island.y, ship.x - island.x) + range(game.rng, -0.5, 0.5);
  const off = polar(angle, coastRadius(island, angle) + HULLS[ship.kind].radius + 80);
  return { x: island.x + off.x, y: island.y + off.y, island: island.id };
}

/** Somewhere in open water in the player's region. */
function prowlPoint(game: Game): Boat["bound"] {
  const { rng, world, region } = game;
  const centre = world.regions[region];
  if (!centre) throw new Error(`no region ${region}`);
  for (let i = 0; i < TRIES; i++) {
    const off = polar(next(rng) * TAU, Math.sqrt(next(rng)) * TRAFFIC.prowl);
    const at = { x: centre.x + off.x, y: centre.y + off.y };
    if (isOpen(game, at) && regionAt(world, at).id === region) return { ...at, island: null };
  }
  return null;
}
