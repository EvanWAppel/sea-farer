import { CURRENT, SAIL_POWER, SAILBOAT, TICKS_PER_SECOND } from "../content/tuning";
import { currentAt, windAt } from "./fields";
import { dist, type Vec, wrap } from "./geometry";
import { coastRadius, type Island, type World } from "./world";

export type Sail = 0 | 1 | 2;
export type Rudder = -1 | 0 | 1;

export interface Ship extends Vec {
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
}

const DT = 1 / TICKS_PER_SECOND;

/** Share of full speed at this angle off the wind: 0 is straight into it, PI is straight before it. */
export function sailPower(offWind: number): number {
  const deg = (Math.abs(wrap(offWind)) * 180) / Math.PI;
  for (let i = 1; i < SAIL_POWER.length; i++) {
    const [d0, p0] = SAIL_POWER[i - 1] as readonly [number, number];
    const [d1, p1] = SAIL_POWER[i] as readonly [number, number];
    if (deg <= d1) return p0 + ((deg - d0) / (d1 - d0)) * (p1 - p0);
  }
  return (SAIL_POWER.at(-1) as readonly [number, number])[1];
}

/** Move a value toward a target, closing most of the gap in `seconds`. */
function ease(from: number, to: number, seconds: number): number {
  return from + (to - from) * (1 - Math.exp(-DT / seconds));
}

export function canAnchor(at: Vec): boolean {
  const c = currentAt(at);
  return Math.hypot(c.x, c.y) <= CURRENT.anchorLimit;
}

/** Advance the ship one tick. Returns the island it just ran into, if it did. */
export function sail(ship: Ship, world: World, time: number): Island | null {
  if (ship.anchored) {
    ship.speed = 0;
    ship.turn = 0;
    return null;
  }

  const wind = windAt(world.wind, ship, time);
  const offWind = wrap(ship.heading - wind.to - Math.PI);
  const target =
    SAILBOAT.speed * (SAILBOAT.sails[ship.sail] as number) * sailPower(offWind) * wind.strength;
  ship.speed = ease(ship.speed, target, target > ship.speed ? SAILBOAT.gather : SAILBOAT.coast);

  const grip = SAILBOAT.oars + (1 - SAILBOAT.oars) * (ship.speed / SAILBOAT.speed);
  ship.turn = ease(ship.turn, ship.rudder * SAILBOAT.turn * grip, SAILBOAT.helm);
  ship.heading = wrap(ship.heading + ship.turn * DT);

  const current = currentAt(ship);
  ship.x += (Math.cos(ship.heading) * ship.speed + current.x) * DT;
  ship.y += (Math.sin(ship.heading) * ship.speed + current.y) * DT;
  return stopAtLand(ship, world);
}

function stopAtLand(ship: Ship, world: World): Island | null {
  for (const island of world.islands) {
    const d = dist(ship, island);
    if (d > island.reach + SAILBOAT.radius) continue;
    const angle = Math.atan2(ship.y - island.y, ship.x - island.x);
    const shore = coastRadius(island, angle) + SAILBOAT.radius;
    if (d >= shore) continue;
    // Coasts never fold back on themselves, so straight out from the middle is always open water.
    ship.x = island.x + Math.cos(angle) * shore;
    ship.y = island.y + Math.sin(angle) * shore;
    ship.speed = Math.min(ship.speed, SAILBOAT.speed * 0.25);
    const fresh = ship.aground !== island.id;
    ship.aground = island.id;
    return fresh ? island : null;
  }
  // Stay "aground" until properly clear, so scraping along a coast is one bump, not dozens.
  if (ship.aground !== null) {
    const island = world.islands.find((i) => i.id === ship.aground);
    const clear = island
      ? coastRadius(island, Math.atan2(ship.y - island.y, ship.x - island.x)) + SAILBOAT.radius * 4
      : 0;
    if (!island || dist(ship, island) > clear) ship.aground = null;
  }
  return null;
}
