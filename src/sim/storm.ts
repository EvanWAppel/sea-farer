import { TRAFFIC } from "../content/boats";
import { HULLS } from "../content/hulls";
import { LEVELS } from "../content/levels";
import type { Effects } from "../content/trades";
import { HULL, TICKS_PER_SECOND } from "../content/tuning";
import { DUST } from "../content/ur-dangers";
import { STORM, SYSTEM, type Unsafe } from "../content/weather";
import { beingPutBack } from "./convoy";
import { hasWeathered } from "./crews";
import { tooDeepAt } from "./deeps";
import { gain } from "./experience";
import { currentAt } from "./fields";
import { dist } from "./geometry";
import { isLeaking } from "./port";
import { homeSpan, reasonable } from "./reasonableSea";
import type { Ship } from "./sailing";
import {
  aheadOf,
  feltAt,
  nearbyWeather,
  type Overhead,
  reachAt,
  type Weather,
  weatherAt,
} from "./sky";
import type { Game, GameEvent } from "./state";
import { inUr } from "./temples";
import { effectsAboard, effectsOf } from "./trades";
import { founder } from "./wrecks";

/** What the weather does to ships (T-1105), and what the player is told of it. */

/** What a ship is up against, before how tough it is and what is aboard. */
export interface Toll {
  /** Share of its speed that is left. At 0 it can't move at all: nobody rows in that. */
  speed: number;
  /** How many times the usual fuel it burns. */
  burns: number;
  /** Points a second off the sails, and off the hull. */
  rig: number;
  hull: number;
}

const NOTHING: Toll = { speed: 1, burns: 1, rig: 0, hull: 0 };

/** What weather does to a ship, by what drives it. At anchor, nothing. */
export function tollOf(
  { drive, anchored, sail }: Pick<Ship, "drive" | "anchored" | "sail">,
  { strength, force }: Overhead,
): Toll {
  if (anchored || strength === 0) return NOTHING;
  const { speed, rips, burns } = STORM.drives[drive];
  const at = strength - 1;
  const left = speed[at] ?? 1;
  const set = sail === 0 ? STORM.furled : 1;
  return {
    // What can't stand a storm at all can't stand the edge of one.
    speed: left === 0 ? 0 : left + (1 - left) * (1 - force),
    burns: 1 + (burns - 1) * force,
    rig: (rips[at] ?? 0) * force * set,
    hull: (STORM.batters[at] ?? 0) * force,
  };
}

/** Take that off a ship for so many seconds, down to so much of its sails. Returns the points it cost. */
export function wear(
  ship: Ship,
  toll: Toll,
  { rigHurt, hurt }: Pick<Effects, "rigHurt" | "hurt">,
  seconds: number,
  least = 0,
  floor: number = STORM.spares,
): { rig: number; hull: number } {
  const share = seconds / HULLS[ship.kind].tough;
  const rig = Math.min(Math.max(0, ship.rig - least), toll.rig * rigHurt * share);
  const hull = Math.min(Math.max(0, ship.hull - floor), toll.hull * hurt * share);
  ship.rig -= rig;
  ship.hull -= hull;
  return { rig, hull };
}

/** Units a second that no ship and storm come together at. */
const HASTE = 500;

/**
 * Seconds until a storm is over the player's ship if both go on as they are, or null if not within so
 * many. `stays` is for a ship that stops where it is, as one at anchor does.
 */
export function comesIn(
  game: Game,
  storm: Weather,
  within: number,
  stays: boolean = game.ship.anchored,
): number | null {
  const { ship, world, tick } = game;
  if (storm.dust && !inUr(world, ship)) return null;
  const [x, y] = [storm.x - ship.x, storm.y - ship.y];
  const far = x * x + y * y;
  // Nothing closes that fast, and most of them are on the other side of the planet.
  if (far > (storm.reach + (stays ? SYSTEM.pace : HASTE) * within) ** 2) return null;
  const reach = Math.max(reachAt(storm, tick), reachAt(storm, tick + within * TICKS_PER_SECOND));
  const gap = far - reach * reach;
  if (gap <= 0 && !reasonable(world, ship)) return 0;
  const { to, pace } = aheadOf(game, storm);
  const current = currentAt(world, ship);
  const dx = stays ? 0 : Math.cos(ship.heading) * ship.speed + current.x;
  const dy = stays ? 0 : Math.sin(ship.heading) * ship.speed + current.y;
  const vx = Math.cos(to) * pace - dx,
    vy = Math.sin(to) * pace - dy;
  const closing = -(x * vx + y * vy);
  const square = vx * vx + vy * vy;
  const meets = closing * closing - square * gap;
  if (meets < 0 || (gap > 0 && closing <= 0)) return null;
  const root = Math.sqrt(meets);
  const first = square ? Math.max(0, (closing - root) / square) : 0;
  const last = square ? Math.min(within, (closing + root) / square) : within;
  if (first > last) return null;
  // Only the part of the ship's track outside home is exposed. It may
  // already be under the storm's footprint while still sheltered.
  const at = (t: number) => ({ x: ship.x + t * dx, y: ship.y + t * dy });
  const home = homeSpan(world, at(first), at(last));
  if (!home || home.start > 0) return first;
  return home.end < 1 ? first + home.end * (last - first) : null;
}

/** Whether it is over the ship. */
export const isUnder = ({ ship, tick, world }: Game, storm: Weather): boolean =>
  storm.kind === "storm" &&
  feltAt(storm, ship, tick) > 0 &&
  (!storm.dust || inUr(world, ship)) &&
  !reasonable(world, ship);

/** How far its edge is from the ship. */
const gapTo = ({ ship, tick }: Game, storm: Weather): number =>
  dist(storm, ship) - reachAt(storm, tick);

const nearest = (game: Game, storms: Weather[]): Weather | null =>
  storms.reduce<Weather | null>((a, b) => (a && gapTo(game, a) <= gapTo(game, b) ? a : b), null);

/** Whether it is on its way to the ship, as it goes or if it stops here. */
const isDue = (game: Game, storm: Weather): boolean =>
  comesIn(game, storm, STORM.forgets) !== null || comesIn(game, storm, STORM.drifts, true) !== null;

/** The storm that matters most to the player: one overhead, or the nearest that is about to be. */
export function stormOn(game: Game): Weather | null {
  const { systems } = game.sky;
  const over = systems.filter((s) => isUnder(game, s));
  if (over.length > 0)
    return over.reduce((a, b) => ((b.dust ? 0 : b.strength) > (a.dust ? 0 : a.strength) ? b : a));
  return nearest(
    game,
    systems.filter((s) => s.told && isDue(game, s)),
  );
}

/** The nearest storm that the player was warned of, and that is going by. */
export const stormBy = (game: Game): Weather | null =>
  nearest(
    game,
    game.sky.systems.filter((s) => s.told && !isUnder(game, s) && !isDue(game, s)),
  );

/** Why the hull would go on losing at anchor, whatever the weather does, or null if it wouldn't. */
export const unsafeAtAnchor = (game: Game): Unsafe | null =>
  tooDeepAt(game) > 0 ? "too-deep" : isLeaking(game) ? "leaking" : null;

function scrape(ship: Ship, over: Overhead, ticks: number): GameEvent[] {
  if (ship.drive !== "sail") return [];
  if (ship.anchored && ship.clay) {
    ship.clay -= ticks;
    if (ship.clay <= 0) {
      delete ship.clay;
      return [{ type: "clay", clean: true }];
    }
  } else if (!ship.anchored && ship.sail > 0 && over.dust) {
    const dirty = ship.clay;
    ship.clay = DUST.scrape;
    if (!dirty) return [{ type: "clay", clean: false }];
  }
  return [];
}

/** What the storms do to the player's ship this tick. */
export function passStorms(game: Game): GameEvent[] {
  const { ship, sky } = game;
  const over = weatherAt(game, ship);
  const events = rideOut(game);
  if (ship.clay || over.dust) events.push(...scrape(ship, over, 1));
  if (over.strength === 0) return [...events, ...clearUp(game)];
  if (!sky.took) {
    sky.took = { rig: 0, hull: 0 };
    events.push({ type: "storm-here", strength: over.strength });
  }
  const toll = tollOf(ship, over);
  if (toll.rig + toll.hull === 0) return events;
  const { took } = sky;
  const was = ship.hull;
  const { rig, hull } = wear(ship, toll, effectsOf(game), 1 / TICKS_PER_SECOND);
  if (rig > 0 && took.rig === 0) events.push({ type: "storm-rips" });
  if (hull > 0 && took.hull === 0) events.push({ type: "storm-hurts" });
  if (was >= HULL.holed && ship.hull < HULL.holed) events.push({ type: "holed" });
  took.rig += rig;
  took.hull += hull;
  return events;
}

/**
 * Count the time under way in each storm, and learn from it on coming out. It is the storm that
 * remembers, so going in and out of one teaches nothing more, and nor does sitting at anchor. No ship
 * is ever under a cloud, as `isUnder` has it, so those teach nothing.
 */
function rideOut(game: Game): GameEvent[] {
  const { ship, sky } = game;
  const events: GameEvent[] = [];
  for (const storm of nearbyWeather(sky.systems, ship)) {
    // There is nothing to learn from being dirty.
    if (storm.ridden === null || storm.dust) continue;
    if (isUnder(game, storm)) {
      if (!ship.anchored) storm.ridden++;
    } else if (storm.ridden >= STORM.teaches * TICKS_PER_SECOND) {
      storm.ridden = null;
      hasWeathered(ship, storm.strength);
      events.push(...gain(game, LEVELS.earns.weathered * storm.strength));
    }
  }
  return events;
}

/**
 * What the storms do to everybody else who is under way near the player, in so many seconds. They take
 * their sails in before it gets as bad as it can for the player, but ordinary traffic can founder. A captain's
 * own ship is the one that is worn: the boat is only how it is seen. Out of sight, there is no weather.
 */
export function wearBoats(game: Game, seconds: number): void {
  for (const vessel of game.boats) {
    const { ship: boat, captain } = vessel;
    const owner = captain === undefined ? undefined : game.captains.find((c) => c.id === captain);
    if (owner && beingPutBack(game, owner)) continue;
    const over = weatherAt(game, boat);
    if (boat.clay || over.dust) {
      scrape(boat, over, seconds * TICKS_PER_SECOND);
      if (owner) {
        if (boat.clay) owner.ship.clay = boat.clay;
        else delete owner.ship.clay;
      }
    }
    const toll = tollOf(boat, over);
    if (toll.rig + toll.hull === 0) continue;
    const ship = owner?.ship ?? boat;
    wear(
      ship,
      toll,
      effectsAboard(boat),
      seconds,
      TRAFFIC.worn,
      captain === undefined ? 0 : STORM.spares,
    );
    if (ship.hull <= 0 && captain === undefined) founder(game, vessel);
    Object.assign(boat, { hull: ship.hull, rig: ship.rig });
  }
}

/** There is none overhead. If there was, and it isn't about to be back, say what it cost. */
function clearUp(game: Game): GameEvent[] {
  const { sky, ship, tick } = game;
  const { took } = sky;
  if (!took) return [];
  const isBy = (s: Weather) => {
    const reach = reachAt(s, tick);
    return s.kind === "storm" && !s.dust && reach > 0 && dist(s, ship) < reach + STORM.clears;
  };
  if (!reasonable(game.world, ship) && sky.systems.some(isBy)) return [];
  sky.took = null;
  // What has gone over the ship isn't still going by. If they run after it, it is news again.
  for (const s of sky.systems) if (s.told && !isDue(game, s)) s.told = false;
  return [{ type: "storm-over", ...took }];
}

/**
 * Warn of storms on their way. One that has been warned of stays so until it is well off, whatever the
 * ship does meanwhile: a change of course isn't another storm.
 */
export function watchSky(game: Game): GameEvent[] {
  const { ship, sky } = game;
  const events: GameEvent[] = [];
  for (const storm of sky.systems) {
    if (storm.kind !== "storm") continue;
    if (storm.dust && !inUr(game.world, ship)) {
      storm.told = false;
      continue;
    }
    if (storm.told) {
      storm.told =
        gapTo(game, storm) < STORM.leaves || comesIn(game, storm, STORM.forgets) !== null;
      continue;
    }
    if (comesIn(game, storm, STORM.warning) === null) continue;
    storm.told = true;
    // One that is overhead already says so by itself.
    if (isUnder(game, storm)) continue;
    const from = Math.atan2(storm.y - ship.y, storm.x - ship.x);
    events.push({
      type: "storm-coming",
      strength: storm.strength,
      from,
      ...(storm.dust && { dust: true as const }),
    });
  }
  return events;
}
