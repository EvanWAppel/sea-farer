import { HULLS } from "../content/hulls";
import { type Depth, DISC, HELM, LANDING, RIM } from "../content/tuning";
import { canReach, draftOf, isSailable, passageTo, sailableAhead } from "./depths";
import { currentAt } from "./fields";
import { dist, polar, TAU, type Vec, wrap } from "./geometry";
import { anchorOf, handlingAt, handlingOf } from "./handling";
import { going, windIn } from "./relics";
import {
  canAnchor,
  type Handling,
  inshore,
  inshorePower,
  type Rudder,
  type Sail,
  type Ship,
  sailPower,
} from "./sailing";
import { type Command, type Game, isNight, secondsOf } from "./state";
import { coastRadius, type Island, type World } from "./world";

/** A ship and all its pilot needs to know. The same pilot sails every boat, and the bot's. */
export interface Sailor {
  ship: Ship;
  world: World;
  /** Game seconds. */
  time: number;
  how: Handling;
  /** Whether it is the one the wind comes round after, where the bellows are going. */
  leads: boolean;
  /** The deepest water it will go into, if it can get to where it is going without. */
  draft: Depth;
}

/** The player's ship, as it would be `at` a place, or any other afloat in the game. */
export function sailorOf(game: Game, ship: Ship = game.ship, at: Vec = ship): Sailor {
  const leads = ship === game.ship;
  const how = leads ? handlingOf(game, at) : handlingAt(game, ship, isNight(game));
  return { ship, world: game.world, time: secondsOf(game), how, leads, draft: draftOf(ship) };
}

const COURSES = 48;
const HEADINGS = Array.from({ length: COURSES }, (_, i) => {
  const heading = (i / COURSES) * TAU;
  return { heading, ux: Math.cos(heading), uy: Math.sin(heading) };
});
/** How far ahead to look for land. */
const LOOK = 800;
const LOOK_STEP = 50;
/** Room to leave between the boat and a coast. */
const BERTH = 50;
/** What a change of course costs, in units a second for each radian: enough to stop it dithering. */
const FICKLE = 7;

/** How far this course stays clear of these islands, as a share of `far`. */
export function clearAhead(
  near: readonly Island[],
  from: Vec,
  heading: number,
  far: number,
  berth = BERTH,
): number {
  const ux = Math.cos(heading);
  const uy = Math.sin(heading);
  for (let d = LOOK_STEP; d <= far; d += LOOK_STEP) {
    const at = { x: from.x + ux * d, y: from.y + uy * d };
    for (const island of near) {
      const gap = dist(at, island);
      if (gap > island.reach + berth) continue;
      if (gap < coastRadius(island, Math.atan2(at.y - island.y, at.x - island.x)) + berth)
        return (d - LOOK_STEP) / far;
    }
  }
  return 1;
}

interface Course {
  heading: number;
  /** Units a second gained on the place, */
  gain: number;
  /** and through the water. */
  speed: number;
}

/** Every heading the sails can stand, or an engine push along, with how fast each one gains on a place, starting from `from`. */
function gains(sailor: Sailor, from: Vec, to: Vec): Course[] {
  const { ship, world, time, how, leads } = sailor;
  const wind = windIn(world, from, time);
  const isLed = leads && going(world, "bellows", from) !== null;
  const current = currentAt(world, from);
  const away = dist(from, to);
  const ux = (to.x - from.x) / away;
  const uy = (to.y - from.y) / away;
  const top = HULLS[ship.kind].speed;

  // On a long coastal leg the slower pace matters. A short crossing leaves the limit almost immediately.
  const limited = inshore(world, from, LARGE);
  const courses: Course[] = [];
  for (const { heading, ux: hx, uy: hy } of HEADINGS) {
    const power = isLed ? 1 : sailPower(heading - wind.to - Math.PI, how.noSail);
    const windSpeed = power * wind.strength * how.speed;
    const speed =
      top * (limited ? inshorePower(windSpeed, how.thrust) : Math.max(windSpeed, how.thrust));
    if (speed === 0) continue;
    const gain =
      ux * (hx * speed + current.x * how.current) + uy * (hy * speed + current.y * how.current);
    courses.push({ heading, gain, speed });
  }
  return courses;
}

/** Whether full sail on the best course from here would carry the ship away from the rim. */
export function canReturn(game: Game, from: Vec = game.ship): boolean {
  if (from.x === 0 && from.y === 0) return true;
  // Stilled water is no help to a ship that has gone over the edge of it.
  if (Math.hypot(from.x, from.y) >= DISC.radius) return false;
  return gains(sailorOf(game, game.ship, from), from, { x: 0, y: 0 }).some(({ gain }) => gain > 0);
}

/**
 * How things stand with the rim, mildest first. "near": carrying on like this soon leads somewhere
 * the ship can't get back from, or can't anchor. "stuck": it can't get back now, but the anchor
 * holds. "last": the anchor holds, but not for much longer. "lost": neither.
 */
export const EDGE_RISKS = ["none", "near", "stuck", "last", "lost"] as const;
export type EdgeRisk = (typeof EDGE_RISKS)[number];

export function edgeRisk(game: Game): EdgeRisk {
  const { ship, world } = game;
  const canHold = (at: Vec) => canAnchor(world, at, anchorOf(game, at));
  const holds = canHold(ship);
  const returns = canReturn(game);
  if (!returns && !holds) return "lost";
  if (ship.anchored) return returns ? "none" : "stuck";
  const current = currentAt(world, ship);
  const push = handlingOf(game).current;
  const ahead = (seconds: number) => ({
    x: ship.x + (Math.cos(ship.heading) * ship.speed + current.x * push) * seconds,
    y: ship.y + (Math.sin(ship.heading) * ship.speed + current.y * push) * seconds,
  });
  if (holds && !canHold(ahead(RIM.last))) return "last";
  if (!returns) return "stuck";
  const soon = ahead(RIM.warning);
  return canReturn(game, soon) && canHold(soon) ? "none" : "near";
}

/** Land this far across can't be got round by looking a little way ahead. The hub is, and continents. */
export const LARGE = 800;
/** How far off its capes to go round it. All channels are twice as wide. */
const OFFING = LANDING + BERTH;
/** How far to either side, in radians, a cape counts. */
const CAPE = 0.15;
/** How far ahead along the way round to steer for. */
const STRIDE = 800;
/** How far round to go between looks at the wind, in radians, when working out how long a side takes. */
const LEG = 0.6;
/**
 * On the way round it looks no farther ahead than this, or beating along a coast every tack would seem
 * to end on land. Beside large land it leaves alone any course with less than this share of the speed
 * of the fastest one, or it would lie there with its bow nearly in the wind.
 */
const ROUNDING = { look: 400, drive: 0.3 };
/** How much quicker the other side has to be, as a share, to be worth turning right round for. */
const LOYAL = 0.3;
/** Slower than this, in units a second, counts as not getting anywhere. */
const CRAWL = 4;
/** Farther out than this share of the disc, a ship that has to tack is soon over the rim. */
const BRINK = 0.84;

/** Whether a place is on this island. There is no way round to that. */
const isAshore = (island: Island, at: Vec) =>
  dist(at, island) < coastRadius(island, Math.atan2(at.y - island.y, at.x - island.x));

/** Whether the coast of this island is in the way, in a straight line. */
function isBehind(island: Island, from: Vec, to: Vec): boolean {
  const away = dist(from, to);
  const ux = (to.x - from.x) / away;
  const uy = (to.y - from.y) / away;
  // Along the line: how far to where it is nearest the middle, and half of what is within reach.
  const middle = (island.x - from.x) * ux + (island.y - from.y) * uy;
  const off = Math.abs((island.x - from.x) * uy - (island.y - from.y) * ux);
  if (off >= island.reach) return false;
  const half = Math.sqrt(island.reach ** 2 - off ** 2);
  const end = Math.min(away, middle + half);
  for (let d = Math.max(0, middle - half); d < end; d += LOOK_STEP) {
    const x = from.x + ux * d - island.x;
    const y = from.y + uy * d - island.y;
    if (Math.hypot(x, y) < coastRadius(island, Math.atan2(y, x))) return true;
  }
  return false;
}

/** A place on the way round an island, in this direction from its middle. */
function offCoast(island: Island, angle: number): Vec {
  let out = 0;
  for (const by of [-1, -0.5, 0, 0.5, 1])
    out = Math.max(out, coastRadius(island, angle + by * CAPE));
  const step = polar(angle, out + OFFING);
  return { x: island.x + step.x, y: island.y + step.y };
}

const best = (courses: readonly Course[]) => courses.reduce((n, c) => Math.max(n, c.gain), 0);

/**
 * About how many seconds it takes along this arc round an island, with the wind there will be by
 * then: they know their weather. By the rim it takes for ever.
 */
function secondsRound(sailor: Sailor, island: Island, here: number, by: number): number {
  const legs = Math.max(1, Math.ceil(Math.abs(by) / LEG));
  const at = (leg: number) => offCoast(island, here + (by * leg) / legs);
  let seconds = 0;
  for (let leg = 0; leg < legs; leg++) {
    const [from, to] = [at(leg), at(leg + 1)];
    const isSafe = Math.hypot(to.x, to.y) < DISC.radius * BRINK;
    const pace = isSafe ? best(gains({ ...sailor, time: sailor.time + seconds }, from, to)) : 0;
    seconds += dist(from, to) / Math.max(CRAWL, pace);
  }
  return seconds;
}

/** The next place to steer for on the way round an island, by the side that is quicker from here. */
function wayRound(sailor: Sailor, island: Island, to: Vec): Vec {
  const { ship } = sailor;
  const off = island.reach + OFFING;
  const here = Math.atan2(ship.y - island.y, ship.x - island.x);
  const there = Math.atan2(to.y - island.y, to.x - island.x);
  const left = (((there - here) % TAU) + TAU) % TAU;
  // Whichever side it is already pointing along has a head start, or it would go to and fro.
  const headway = Math.sin(ship.heading - here);
  const seconds = (by: number) =>
    secondsRound(sailor, island, here, by) * (1 - LOYAL * headway * Math.sign(by));
  const by = seconds(left) < seconds(left - TAU) ? left : left - TAU;
  // From out at sea, to where the way round is a tangent. From close by, a stretch along it.
  const tangent = Math.acos(Math.min(1, off / Math.max(off, dist(ship, island))));
  const ahead = Math.min(Math.abs(by), Math.max(tangent, STRIDE / off));
  return offCoast(island, here + ahead * Math.sign(by));
}

/** Where to steer for to get to a place: the place itself, unless there is large land in the way. */
function toward(sailor: Sailor, large: readonly Island[], to: Vec): Vec {
  const { ship } = sailor;
  let first: Island | null = null;
  for (const island of large) {
    if (!isBehind(island, ship, to)) continue;
    if (!first || dist(ship, island) < dist(ship, first)) first = island;
  }
  return first && !isAshore(first, to) ? wayRound(sailor, first, to) : to;
}

/** The heading that gains on a place fastest, given the wind, the current, the land and the depth. */
export function courseTo(sailor: Sailor, place: Vec): number {
  const { ship, world, draft } = sailor;
  const large = world.islands.filter((i) => i.reach >= LARGE);
  // Deep water is gone round like land is, unless there is no other way or the ship is in it already.
  const isKeeping =
    draft !== "ocean" && isSailable(world, ship, draft) && canReach(world, ship, place, draft);
  const via = passageTo(world, ship, place, draft);
  const to = toward(sailor, large, via);
  const isRounding = to !== via;
  const far = Math.min(isRounding ? ROUNDING.look : LOOK, Math.max(LOOK_STEP, dist(ship, to)));
  let courses = gains(sailor, ship, to);
  if (isRounding || large.some((i) => dist(i, ship) < i.reach + STRIDE)) {
    const fastest = courses.reduce((n, c) => Math.max(n, c.speed), 0);
    courses = courses.filter((c) => c.speed >= fastest * ROUNDING.drive);
  }
  for (const c of courses) c.gain -= Math.abs(wrap(c.heading - ship.heading)) * FICKLE;

  // Looking for land is the slow part, and it can only make a course worse. So take the most
  // promising first, and stop once none of the rest could beat the best one found.
  // Measure clearance from the side of the hull, not the centre of the ship.
  const berth = BERTH + HULLS[ship.kind].radius;
  const near = world.islands.filter((i) => dist(i, ship) < far + i.reach + berth);
  let best = ship.heading;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (;;) {
    let first: (typeof courses)[number] | undefined;
    for (const c of courses) if (c.gain > (first?.gain ?? bestScore)) first = c;
    if (!first) break;
    let clear = clearAhead(near, ship, first.heading, far, berth);
    if (isKeeping && clear > 0)
      clear = Math.min(clear, sailableAhead(world, ship, first.heading, far, draft) / far);
    const real = first.gain - (1 - clear) * HULLS[ship.kind].speed * 2;
    if (real > bestScore) {
      best = first.heading;
      bestScore = real;
    }
    first.gain = Number.NEGATIVE_INFINITY; // Looked at.
  }
  return best;
}

/** How to set the sails and the helm to go toward a place. Ask again a few times a second. */
export function steerFor(sailor: Sailor, to: Vec): { sail: Sail; rudder: Rudder } {
  const { ship } = sailor;
  const off = wrap(courseTo(sailor, to) - ship.heading - ship.turn * HELM.helm);
  return { sail: 2, rudder: off > 0.08 ? 1 : off < -0.08 ? -1 : 0 };
}

/** The orders that sail the player's ship toward a place by the best course. */
export function sailToward(game: Game, to: Vec): Command[] {
  const { ship } = game;
  const { sail, rudder } = steerFor(sailorOf(game), to);
  const orders: Command[] = [];
  if (ship.sail !== sail) orders.push({ type: "sail", set: sail });
  if (ship.rudder !== rudder) orders.push({ type: "rudder", to: rudder });
  return orders;
}
