import {
  BOAT_NAMES,
  BOATS,
  type BoatClass,
  type BoatKind,
  HAGGLE,
  TRAFFIC,
} from "../content/boats";
import { type Gear, GOODS, type Good, type Goods } from "../content/goods";
import { HULL_IDS, HULLS, type HullId } from "../content/hulls";
import { DISC, HULL, RIG } from "../content/tuning";
import { noGoods, roomIn, weightOf } from "./cargo";
import { dist, polar, TAU, type Vec } from "./geometry";
import { handlingFor } from "./handling";
import { sailorOf, steerFor } from "./pilot";
import { inPort } from "./port";
import { int, next, pick, type Rng, range, seedRng } from "./rng";
import { type Ship, sail } from "./sailing";
import { weighted } from "./sites";
import { type Boat, type Game, type GameEvent, isNight, secondsOf, ticksIn } from "./state";
import { soundnessFor, strengthOf } from "./strength";
import { effectsOf } from "./trades";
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

const sightOf = (game: Game) => TRAFFIC.sight * effectsOf(game).sight;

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

/** Whatever this boat had with the player is over. After a pirate, no other tries for a while. */
export function leaveBe(game: Game, boat: Boat): void {
  boat.shy = game.tick + ticksIn(TRAFFIC.shy);
  if (boat.mood === "chasing") boat.mood = "sailing";
  if (BOATS[boat.kind].tolls) game.quiet = game.tick + ticksIn(TRAFFIC.quiet);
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

const isSafe = (at: Vec) => Math.hypot(at.x, at.y) <= DISC.radius * TRAFFIC.safe;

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
  const ring = ringHere(game);
  for (let n = game.boats.length; n < TRAFFIC.boats[ring]; n++) {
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
  const kind: BoatKind = !enough && next(rng) < TRAFFIC.pirates[ring] ? "pirate" : "trader";
  const cls: BoatClass = BOATS[kind];
  const build = match(rng, cls, waters, TRAFFIC.match[ring], strengthOf(game.ship));
  const boat = fitOut(game, rng, kind, waters, build, at);
  // The ports nearest the player, so that they pass close enough to be met.
  boat.bound = destination(game, boat, game.ship);
  if (boat.bound) boat.ship.heading = Math.atan2(boat.bound.y - at.y, boat.bound.x - at.x);
  return boat;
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
  return pick(
    rng,
    allNames().filter((name) => !taken.has(name)),
  );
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

const ARMS = { muskets: ["muskets"], nothing: [] } as const satisfies Record<string, Gear[]>;
type Arms = keyof typeof ARMS;
const ANY_HULL = Object.fromEntries(HULL_IDS.map((kind) => [kind, 1])) as Record<HullId, number>;

/** A ship between these many times as strong as `mine`, or the nearest to it that floats. */
export function match(
  rng: Rng,
  cls: BoatClass,
  ring: Exclude<Ring, "hub">,
  [least, most]: readonly [number, number],
  mine: number,
): Build {
  const from = least * mine;
  const to = most * mine;
  /** The crews that could bring this hull out right, in some state of repair. */
  const crews = (kind: HullId, arms: Arms) => {
    const { minHands, maxHands } = HULLS[kind];
    const gear = ARMS[arms];
    return Array.from({ length: maxHands - minHands + 1 }, (_, i) => minHands + i).filter(
      (hands) =>
        strengthOf({ kind, hands, gear, ...WORN }) <= to &&
        strengthOf({ kind, hands, gear, ...SOUND }) >= from,
    );
  };
  const armed = { muskets: cls.armed, nothing: 1 - cls.armed };
  const waysToArm = (kind: HullId) =>
    likely(armed, (arms) => armed[arms] > 0 && crews(kind, arms).length > 0);
  const suits = (kind: HullId) => Object.keys(waysToArm(kind)).length > 0;

  // Out of its depth, the player still meets people its own size: some skiffs go anywhere.
  const usual = likely(cls.hulls[ring], suits);
  const hulls = Object.keys(usual).length > 0 ? usual : likely(ANY_HULL, suits);
  if (Object.keys(hulls).length === 0) {
    const gear = cls.armed < 1 ? [] : [...ARMS.muskets];
    return { kind: "skiff", hands: HULLS.skiff.minHands, gear, ...WORN };
  }
  const kind = weighted<HullId>(rng, hulls);
  const arms = weighted<Arms>(rng, waysToArm(kind));
  const ship = { kind, gear: [...ARMS[arms]], hands: pick(rng, crews(kind, arms)) };
  const best = strengthOf({ ...ship, ...SOUND });
  const worst = strengthOf({ ...ship, ...WORN });
  const strength = range(rng, Math.max(from, worst), Math.min(to, best));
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
  if (boat.mood === "chasing" && awayFrom(game, boat) <= TRAFFIC.hail) return accost(game, boat);
  if (ship.anchored) {
    const stays = next(game.rng) >= TRAFFIC.think / ticksIn(TRAFFIC.stay);
    if (stays && boat.mood === "sailing") return [];
    ship.anchored = false;
    boat.bound = destination(game, boat, ship);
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
  if (boat.mood === "fleeing") return isShy(game, boat) ? "fleeing" : "sailing";
  const reach = (boat.mood === "chasing" ? TRAFFIC.shake : TRAFFIC.chase) * effectsOf(game).pirates;
  return awayFrom(game, boat) <= reach && covets(game, boat) ? "chasing" : "sailing";
}

/** Whether this boat would stop the player for money, and thinks it could. */
function covets(game: Game, boat: Boat): boolean {
  if (!BOATS[boat.kind].tolls || isShy(game, boat) || !isSafe(game.ship)) return false;
  if (game.tick < game.quiet) return false;
  const ring = ringHere(game);
  // Close to the middle of things, even they are ashamed to rob the unarmed.
  if ((ring === "inner" || ring === "hub") && !game.ship.gear.includes("muskets")) return false;
  if (strengthOf(boat.ship) < strengthOf(game.ship) * TRAFFIC.bold) return false;
  return !inPort(game);
}

/** Stop the player and ask for money. */
export function accost(game: Game, boat: Boat): GameEvent[] {
  if (game.meeting) return [];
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

/** Somewhere new to go: for a trader, one of the ports nearest to `near`. */
function destination(game: Game, boat: Boat, near: Vec): Boat["bound"] {
  if (boat.kind === "trader") {
    const ports = havens(game)
      .filter((i) => i.id !== boat.bound?.island)
      .sort((a, b) => dist(a, near) - dist(b, near))
      .slice(0, TRAFFIC.calls);
    if (ports.length > 0) return roadstead(game, pick(game.rng, ports), boat.ship);
  }
  return prowlPoint(game);
}

/** Where traders call: ports, or failing that any island worth the name. */
function havens(game: Game): Island[] {
  const { world } = game;
  const ports = world.ports.map((p) => islandById(world, p.island)).filter(isSafe);
  if (ports.length > 0) return ports;
  return world.islands.filter((i) => i.region !== 0 && i.reach >= TRAFFIC.haven && isSafe(i));
}

/** Just off an island, on the side the ship is coming from. */
function roadstead(game: Game, island: Island, ship: Ship): Boat["bound"] {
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
