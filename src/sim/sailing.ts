import type { DriveId } from "../content/drives";
import type { Gear, Goods } from "../content/goods";
import { HULLS, type HullId } from "../content/hulls";
import { CURRENT, HELM, LANDING, NO_SAIL, SAIL_POWER, TICKS_PER_SECOND } from "../content/tuning";
import { currentAt, type Wind } from "./fields";
import { dist, type Vec, wrap } from "./geometry";
import { windIn } from "./relics";
import type { ShipLog } from "./roster";
import { atCoast, coastRadius, type Island, type World } from "./world";

export type Sail = 0 | 1 | 2;
export type Rudder = -1 | 0 | 1;

export interface Ship extends Vec {
  logbook?: ShipLog;
  /** Rim shelf she sailed from, until she reaches shallows again. */
  departure?: number;
  /** Which way the pilot is passing a large island, even while tacking. */
  rounding?: { island: number; side: -1 | 1; bearing?: number };
  kind: HullId;
  /** Timber already in the bunker keeps its place when coal comes aboard. */
  bunkeredTimber?: number;
  tarred?: true;
  /** Ticks of scraping still needed at anchor. */
  clay?: number;
  heading: number;
  /** Speed through the water, before current. */
  speed: number;
  /** Current turn rate in radians a second. */
  turn: number;
  rudder: Rudder;
  sail: Sail;
  anchored: boolean;
  /** The island it is resting against, if any. */
  aground: number | null;
  /** Condition of the hull, from 100 down to 0, which is under water. */
  hull: number;
  /** Condition of whatever drives it, sails and rigging or the works, from 100 down to 0. */
  rig: number;
  drive: DriveId;
  /** How much of the fuel in the fire is left, from 1 down to 0. The rest of it is in the hold. */
  fire: number;
  /** How full the battery is, from 0 to 1, if it has one. */
  charge: number;
  hands: number;
  /** Whether the provisions have run out. */
  hungry: boolean;
  /** How far the crew is through its next provision (0 to 1). */
  meal: number;
  hold: Goods;
  gear: Gear[];
  /** What the crew has learnt together (M12). Always 0 on a boat that isn't the player's. */
  xp: number;
}

/** How the ship handles now, given what it carries and what is aboard. 1 is a sound, empty ship of its class. */
export interface Handling {
  rimward?: number;
  speed: number;
  turn: number;
  /** How hard the current pushes it. */
  current: number;
  /** Degrees either side of the wind where the sails go slack. */
  noSail: number;
  /** Push that needs no wind, as a share of top speed. Only the anchor stops it. */
  thrust: number;
}

export interface Impact {
  island: Island;
  /** Speed straight into the land. */
  speed: number;
}

const DT = 1 / TICKS_PER_SECOND;

/**
 * Share of full speed at this angle off the wind: 0 is straight into it, PI is dead astern.
 * Nothing at all inside the no-sail zone.
 */
export function sailPower(offWind: number, noSail = NO_SAIL): number {
  const deg = (Math.abs(wrap(offWind)) * 180) / Math.PI;
  const out = (deg - noSail) / (180 - noSail);
  if (out <= 0) return 0;
  // Asked thousands of times a second, so no unpacking of pairs, which is slow.
  for (let i = 1; i < SAIL_POWER.length; i++) {
    const a = SAIL_POWER[i - 1] as readonly [number, number];
    const b = SAIL_POWER[i] as readonly [number, number];
    if (out <= b[0]) return a[1] + ((out - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  }
  return 1;
}

/** The angle between the bow and where the wind comes from. */
export function offWind(ship: Ship, wind: Wind): number {
  return wrap(ship.heading - wind.to - Math.PI);
}

/** Move a value toward a target, closing most of the gap in `seconds`. */
function ease(from: number, to: number, seconds: number): number {
  return from + (to - from) * (1 - Math.exp(-DT / seconds));
}

export function canAnchor(world: Pick<World, "slack">, at: Vec, holds = 1): boolean {
  const c = currentAt(world, at);
  return Math.hypot(c.x, c.y) <= CURRENT.anchorLimit * holds;
}

const HALF = HELM.sails[1] as number;

/** Inshore speed as a share of hull speed. Weak winds may already be below the limit. */
export const inshorePower = (wind: number, thrust: number) =>
  Math.max(Math.min(wind, HALF), thrust * HALF);

export function inshore(world: World, ship: Vec, minimumReach = 0): boolean {
  return world.islands.some(
    (i) =>
      i.reach >= minimumReach &&
      Math.abs(i.x - ship.x) <= i.reach + LANDING &&
      Math.abs(i.y - ship.y) <= i.reach + LANDING &&
      atCoast(i, ship),
  );
}

/** Keep the helm order so it resumes on leaving the coast. */
export function effectiveSail(world: World, ship: Ship): Sail {
  if (ship.sail !== 2) return ship.sail;
  return inshore(world, ship) ? 1 : 2;
}

/** Advance the ship one tick. Returns what it just ran into, if it did. */
export function sail(ship: Ship, world: World, time: number, how: Handling): Impact | null {
  if (ship.anchored) {
    ship.speed = 0;
    steer(ship, how);
    return null;
  }

  const wind = windIn(world, ship, time, ship.heading);
  const power = sailPower(offWind(ship, wind), how.noSail) * wind.strength * how.speed;
  const top = HULLS[ship.kind].speed;
  const near = inshore(world, ship);
  const set = HELM.sails[ship.sail] as number;
  const target =
    near && ship.sail === 2
      ? top * inshorePower(power, how.thrust)
      : top * set * Math.max(power, how.thrust);
  ship.speed = ease(ship.speed, target, target > ship.speed ? HELM.gather : HELM.coast);

  if (near) ship.speed = Math.min(ship.speed, top * HALF * Math.max(1, how.thrust));

  steer(ship, how);
  const current = currentAt(world, ship);
  const move = {
    x: Math.cos(ship.heading) * ship.speed + current.x * how.current,
    y: Math.sin(ship.heading) * ship.speed + current.y * how.current + (how.rimward ?? 0),
  };
  ship.x += move.x * DT;
  ship.y += move.y * DT;
  return stopAtLand(ship, world, move);
}

/** The faster it goes, the better it answers the helm. At a standstill the crew rows it around. */
function steer(ship: Ship, how: Handling): void {
  const { speed, turn } = HULLS[ship.kind];
  const grip = HELM.oars + (1 - HELM.oars) * Math.min(1, ship.speed / (speed * HELM.grip));
  ship.turn = ease(ship.turn, ship.rudder * turn * how.turn * grip, HELM.helm);
  ship.heading = wrap(ship.heading + ship.turn * DT);
}

function stopAtLand(ship: Ship, world: World, move: Vec): Impact | null {
  const { radius, speed: top } = HULLS[ship.kind];
  for (const island of world.islands) {
    // Every boat asks this of every island on every tick, so rule most of them out cheaply.
    const near = island.reach + radius;
    if (Math.abs(ship.x - island.x) > near || Math.abs(ship.y - island.y) > near) continue;
    const d = dist(ship, island);
    if (d > near) continue;
    const angle = Math.atan2(ship.y - island.y, ship.x - island.x);
    const shore = coastRadius(island, angle) + radius;
    if (d >= shore) continue;
    // Coasts never fold back on themselves, so straight out from the middle is always open water.
    ship.x = island.x + Math.cos(angle) * shore;
    ship.y = island.y + Math.sin(angle) * shore;
    ship.speed = Math.min(ship.speed, top * HELM.scrape);
    const fresh = ship.aground !== island.id;
    ship.aground = island.id;
    const speed = Math.max(0, -(move.x * Math.cos(angle) + move.y * Math.sin(angle)));
    return fresh ? { island, speed } : null;
  }
  // Stay "aground" until properly clear, so scraping along a coast is one bump, not dozens.
  if (ship.aground !== null) {
    const island = world.islands.find((i) => i.id === ship.aground);
    const clear = island
      ? coastRadius(island, Math.atan2(ship.y - island.y, ship.x - island.x)) + radius * 4
      : 0;
    if (!island || dist(ship, island) > clear) ship.aground = null;
  }
  return null;
}
