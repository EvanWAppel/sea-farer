import { HULLS } from "../content/hulls";
import { DAY_SECONDS, DISC, HELM, LANDING, PILOT, RIM, SHELF } from "../content/tuning";
import { canReach, fitStart, passageTo, sailableAhead } from "./depths";
import { currentAt } from "./fields";
import { dist, polar, TAU, type Vec, wrap } from "./geometry";
import { anchorOf, handlingAt, handlingOf } from "./handling";
import { following, reasonable, windFor } from "./reasonableSea";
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
import { type Access, accessOf, extent } from "./waterway";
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
  draft: Access;
}

/** The player's ship, as it would be `at` a place, or any other afloat in the game. */
export function sailorOf(game: Game, ship: Ship = game.ship, at: Vec = ship): Sailor {
  const leads = ship === game.ship;
  const how = leads ? handlingOf(game, at) : handlingAt(game, ship, isNight(game));
  return { ship, world: game.world, time: secondsOf(game), how, leads, draft: accessOf(ship) };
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
  /** Velocity over the ground and its component across the line. */
  vx: number;
  vy: number;
  across: number;
}

/** Every heading the sails can stand, or an engine push along, with how fast each one gains on a place, starting from `from`. */
function gains(sailor: Sailor, from: Vec, to: Vec): Course[] {
  const { ship, world, time, how, leads } = sailor;
  const wind = windIn(world, from, time);
  const share = following(world, from);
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
    const local = windFor(wind, heading, share);
    const power = isLed || share === 1 ? 1 : sailPower(heading - local.to - Math.PI, how.noSail);
    const windSpeed = power * local.strength * how.speed;
    const speed =
      top * (limited ? inshorePower(windSpeed, how.thrust) : Math.max(windSpeed, how.thrust));
    if (speed === 0) continue;
    const vx = hx * speed + current.x * how.current;
    const vy = hy * speed + current.y * how.current;
    courses.push({ heading, gain: ux * vx + uy * vy, speed, vx, vy, across: ux * vy - uy * vx });
  }
  return courses;
}

/** Whether full sail on the best course from here would carry the ship away from the rim. */
export function canReturn(game: Game, from: Vec = game.ship): boolean {
  if (from.x === 0 && from.y === 0) return true;
  // Stilled water is no help to a ship that has gone over the edge of it.
  const radius = Math.hypot(from.x, from.y);
  if (radius >= DISC.radius) return false;
  const { ship, world } = game;
  const sailor = sailorOf(game, ship, from);
  let at = from;
  if (!ship.anchored && ship.speed > 0) {
    const out = (from.x * Math.cos(ship.heading) + from.y * Math.sin(ship.heading)) / radius;
    if (out > 0) {
      // Allow the helm to bite and the bow to swing through a quarter turn.
      const current = currentAt(world, from);
      const pull = ((from.x * current.x + from.y * current.y) * sailor.how.current) / radius;
      const seconds = HELM.helm + Math.PI / (2 * HULLS[ship.kind].turn * sailor.how.turn);
      const scale = 1 + (seconds * Math.max(0, ship.speed * out + pull)) / radius;
      if (radius * scale >= DISC.radius) return false;
      at = { x: from.x * scale, y: from.y * scale };
    }
  }
  return gains(sailor, at, { x: 0, y: 0 }).some(({ gain }) => gain > 0);
}

/**
 * How things stand with the rim, mildest first. "near": carrying on like this soon leads somewhere
 * the ship can't get back from, or can't anchor. "stuck": it can't get back now, but the anchor
 * holds. "last": the anchor holds, but not for much longer. "turn": only the helm can help. "lost": neither.
 */
export const EDGE_RISKS = ["none", "near", "stuck", "last", "turn", "lost"] as const;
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
  const outward = ship.x * Math.cos(ship.heading) + ship.y * Math.sin(ship.heading) > 0;
  if (!holds && outward) return "turn";
  // A lull on the way out mustn't withdraw the warning. Allow for the wind
  // filling the sails again while the ship runs down the slope.
  const speed = outward
    ? Math.max(ship.speed, HULLS[ship.kind].speed * (HELM.sails[ship.sail] as number))
    : ship.speed;
  const ahead = (seconds: number) => ({
    x: ship.x + (Math.cos(ship.heading) * speed + current.x * push) * seconds,
    y: ship.y + (Math.sin(ship.heading) * speed + current.y * push) * seconds,
  });
  if (holds && !canHold(ahead(RIM.last))) return "last";
  if (!returns) return "stuck";
  if (outward && ship.sail && Math.hypot(ship.x, ship.y) >= DISC.radius - DISC.edge) return "near";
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
/** This near the edge, a ship that has to tack is soon over the rim. */
const BRINK = DISC.brink;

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

/** Speed made good along the line, sharing the time between two tacks
 * so that their cross-track drift cancels. Adding a multiple of drift to
 * every gain leaves the average of any balanced pair unchanged. Minimise
 * the largest adjusted gain by bisecting towards the opposite tack. */
function balancedSpeed(courses: Course[]) {
  let slope = 0;
  let low = -PILOT.driftWeight,
    high = PILOT.driftWeight;
  let pace = Infinity;
  for (let k = 0; k < PILOT.refinements; k++) {
    let gain = -Infinity,
      side = 0;
    for (const c of courses) {
      const score = c.gain + c.across * slope;
      if (score > gain) {
        gain = score;
        side = c.across;
      }
    }
    pace = Math.min(pace, gain);
    if (side > 0) high = slope;
    else low = slope;
    slope = (low + high) / 2;
  }
  return pace;
}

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
    if (Math.hypot(to.x, to.y) >= DISC.radius - BRINK) return Infinity;
    const pace = balancedSpeed(gains({ ...sailor, time: sailor.time + seconds }, from, to));
    seconds += (PILOT.arcTime * dist(from, to)) / Math.max(PILOT.crawl, pace);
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
  // Measure from the destination when the side was chosen. A chase can
  // move a little on every order and still end up round the other side.
  const last = ship.rounding;
  const keep =
    last?.island === island.id &&
    last.bearing !== undefined &&
    Math.abs(wrap(there - last.bearing)) < PILOT.newBearing;
  const side = keep ? last.side : 0;
  const cost = (by: number) => {
    const discount =
      side === 0
        ? PILOT.headStart * headway * Math.sign(by)
        : side === Math.sign(by)
          ? PILOT.saving
          : 0;
    return secondsRound(sailor, island, here, by) * (1 - discount);
  };
  const by = cost(left) < cost(left - TAU) ? left : left - TAU;
  const chosen = by < 0 ? -1 : 1;
  if (side !== chosen) ship.rounding = { island: island.id, side: chosen, bearing: there };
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
  if (first && !isAshore(first, to)) return wayRound(sailor, first, to);
  delete ship.rounding;
  return to;
}

/** Leave room to turn, and for a lull if the best tack barely holds against the slope. */
function clearOfFall({ ship, world, how }: Sailor, courses: Course[], place: Vec, radius: number) {
  if (radius < SHELF.ocean.outer) return { courses, urgent: false };
  const ahead = PILOT.turnAway;
  const pullAt = (at: Vec, r: number) => {
    const current = currentAt(world, at);
    return ((at.x * current.x + at.y * current.y) * how.current) / r;
  };
  const pull = pullAt(ship, radius);
  const inland = (c: Course) => -(c.vx * ship.x + c.vy * ship.y) / radius;
  const best = courses.reduce((speed, c) => Math.max(speed, inland(c)), -Infinity);
  // A following wind can swing against us before we get back. Allow a
  // day's drift under that wind, or this one if it is worse.
  const fastest = courses.reduce((speed, c) => Math.max(speed, c.speed), 0);
  const drive = best + pull;
  const reserve = how.speed ? Math.min(drive, fastest * PILOT.windward) : drive;
  const margin = DAY_SECONDS * Math.max(0, pull - reserve);
  // On the final approach allow room to tack past a berth, subject to the same return check.
  const landing =
    dist(ship, place) <= LOOK && Math.hypot(place.x, place.y) <= DISC.radius - DISC.landLimit;
  const safe = DISC.radius - (landing ? DISC.landLimit : BRINK) - margin;
  if (radius + ahead * HULLS[ship.kind].speed * 2 < safe) return { courses, urgent: false };

  const clear = courses.filter((c) => {
    const at = { x: ship.x + ahead * c.vx, y: ship.y + ahead * c.vy };
    const r = Math.hypot(at.x, at.y);
    return r < safe && pullAt(at, r) < drive;
  });
  if (clear.length) return { courses: clear, urgent: false };
  // A ship with power to spare can finish its turn. With drift to make
  // up, even the cost of turning must not outweigh the best way back.
  for (const c of courses) {
    const out = Math.hypot(ship.x + ahead * c.vx, ship.y + ahead * c.vy);
    c.gain = (safe - out) / ahead;
  }
  return { courses, urgent: margin > 0 };
}

/** The heading that gains on a place fastest, given the wind, the current, the land and the depth. */
export function courseTo(sailor: Sailor, place: Vec): number {
  const { ship, world, draft } = sailor;
  const large = world.islands.filter((i) => i.reach >= LARGE);
  const start = fitStart(world, ship, draft);
  const keeping = draft !== "ocean" && canReach(world, start, place, draft);
  const escaping = keeping && start !== ship;
  const via = escaping ? start : passageTo(world, ship, place, draft);
  const to = toward(sailor, large, via);
  const isRounding = to !== via;
  const close = isRounding || large.some((i) => dist(i, ship) < i.reach + STRIDE);
  const hull = HULLS[ship.kind];
  const look =
    hull.turn >= PILOT.slowTurn
      ? PILOT.closeLook
      : ship.speed < PILOT.slowSpeed
        ? PILOT.slowStartLook
        : PILOT.slowLook;
  const far = Math.min(close ? look : LOOK, Math.max(LOOK_STEP, dist(ship, to)));
  let courses = gains(sailor, ship, to);
  if (close && !reasonable(world, ship)) {
    const bow = windIn(world, ship, sailor.time, ship.heading).to + Math.PI;
    const target = wrap(Math.atan2(to.y - ship.y, to.x - ship.x) - bow);
    const beating =
      Math.abs(target) < PILOT.beating &&
      !sailor.how.thrust &&
      !(sailor.leads && going(world, "bellows", ship));
    if (beating)
      for (const c of courses) {
        const angle = wrap(c.heading - bow);
        c.gain = c.speed * Math.cos(angle - target * PILOT.aim);
      }
    const fastest = courses.reduce((n, c) => Math.max(n, c.speed), 0);
    courses = courses.filter((c) => c.speed >= fastest * PILOT.minDrive);
    // Finish putting the bow through the wind before changing tack again.
    if (
      !isRounding &&
      ship.speed < PILOT.crawl &&
      !sailor.how.thrust &&
      ship.rudder &&
      !sailPower(ship.heading - bow, sailor.how.noSail)
    )
      for (const c of courses)
        if (Math.sign(wrap(c.heading - ship.heading)) !== ship.rudder) c.gain -= hull.speed;
  }
  // Even a ship deliberately attempting a rough crossing has no reason to
  // cut into the ocean. Keep a tack with outward ground speed in reserve.
  const radius = Math.hypot(ship.x, ship.y);
  const margin = SHELF.ocean.outer + PILOT.oceanRoom;
  if (
    draft !== "ocean" &&
    radius < margin &&
    radius >= SHELF.ocean.outer &&
    Math.hypot(place.x, place.y) >= margin
  ) {
    const outward = courses.filter((c) => ship.x * c.vx + ship.y * c.vy >= 0);
    if (outward.length) courses = outward;
  }
  const safe = clearOfFall(sailor, courses, place, radius);
  courses = safe.courses;
  const turning = safe.urgent || escaping ? 0 : close ? PILOT.closeTurnCost : PILOT.turnCost;
  for (const c of courses) c.gain -= Math.abs(wrap(c.heading - ship.heading)) * turning;

  // Looking for land is the slow part, and it can only make a course worse. So take the most
  // promising first, and stop once none of the rest could beat the best one found.
  // Measure clearance from the side of the hull, not the centre of the ship.
  const berth = BERTH + hull.radius;
  const near = world.islands.filter((i) => dist(i, ship) < far + i.reach + berth);
  // On a crossing the current can carry a tack across the ocean boundary.
  // Keep the usual heading check for a boat confined to a shelf.
  const crossing = extent(draft) > 0;
  let best = ship.heading;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (;;) {
    let first: (typeof courses)[number] | undefined;
    for (const c of courses) if (c.gain > (first?.gain ?? bestScore)) first = c;
    if (!first) break;
    const track = close ? Math.atan2(first.vy, first.vx) : first.heading;
    let clear = clearAhead(near, ship, track, far, berth);
    if (keeping && !escaping && clear > 0)
      clear = Math.min(
        clear,
        sailableAhead(
          world,
          ship,
          crossing ? Math.atan2(first.vy, first.vx) : first.heading,
          far,
          draft,
        ) / far,
      );
    const real = first.gain - (1 - clear) * hull.speed * 2;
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
  const tolerance = ship.rounding ? PILOT.closeTolerance : PILOT.tolerance;
  return { sail: 2, rudder: off > tolerance ? 1 : off < -tolerance ? -1 : 0 };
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
