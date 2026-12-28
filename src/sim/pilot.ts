import { HULLS } from "../content/hulls";
import { HELM, RIM } from "../content/tuning";
import { currentAt } from "./fields";
import { dist, TAU, type Vec, wrap } from "./geometry";
import { anchorOf, handlingAt, handlingOf } from "./handling";
import { going, windIn } from "./relics";
import { canAnchor, type Handling, type Rudder, type Sail, type Ship, sailPower } from "./sailing";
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
}

/** The player's ship, as it would be `at` a place, or any other afloat in the game. */
export function sailorOf(game: Game, ship: Ship = game.ship, at: Vec = ship): Sailor {
  const leads = ship === game.ship;
  const how = leads ? handlingOf(game, at) : handlingAt(game, ship, isNight(game));
  return { ship, world: game.world, time: secondsOf(game), how, leads };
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
const BERTH = 45;
/** What a change of course costs, in units a second for each radian: enough to stop it dithering. */
const FICKLE = 7;

/** How far this course stays clear of these islands, as a share of `far`. */
export function clearAhead(
  near: readonly Island[],
  from: Vec,
  heading: number,
  far: number,
): number {
  const ux = Math.cos(heading);
  const uy = Math.sin(heading);
  for (let d = LOOK_STEP; d <= far; d += LOOK_STEP) {
    const at = { x: from.x + ux * d, y: from.y + uy * d };
    for (const island of near) {
      const gap = dist(at, island);
      if (gap > island.reach + BERTH) continue;
      if (gap < coastRadius(island, Math.atan2(at.y - island.y, at.x - island.x)) + BERTH)
        return (d - LOOK_STEP) / far;
    }
  }
  return 1;
}

/** Every heading the sails can stand, or an engine push along, with how fast each one gains on a place, starting from `from`. */
function gains(sailor: Sailor, from: Vec, to: Vec): { heading: number; gain: number }[] {
  const { ship, world, time, how, leads } = sailor;
  const wind = windIn(world, from, time);
  const isLed = leads && going(world, "bellows", from) !== null;
  const current = currentAt(world, from);
  const away = dist(from, to);
  const ux = (to.x - from.x) / away;
  const uy = (to.y - from.y) / away;
  const top = HULLS[ship.kind].speed;

  const courses: { heading: number; gain: number }[] = [];
  for (const { heading, ux: hx, uy: hy } of HEADINGS) {
    const power = isLed ? 1 : sailPower(heading - wind.to - Math.PI, how.noSail);
    const speed = top * Math.max(power * wind.strength * how.speed, how.thrust);
    if (speed === 0) continue;
    const gain =
      ux * (hx * speed + current.x * how.current) + uy * (hy * speed + current.y * how.current);
    courses.push({ heading, gain });
  }
  return courses;
}

/** Whether full sail on the best course from here would carry the ship away from the rim. */
export function canReturn(game: Game, from: Vec = game.ship): boolean {
  if (from.x === 0 && from.y === 0) return true;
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

/** The heading that gains on a place fastest, given the wind, the current and the land. */
export function courseTo(sailor: Sailor, to: Vec): number {
  const { ship, world } = sailor;
  const far = Math.min(LOOK, Math.max(LOOK_STEP, dist(ship, to)));
  const courses = gains(sailor, ship, to);
  for (const c of courses) c.gain -= Math.abs(wrap(c.heading - ship.heading)) * FICKLE;

  // Looking for land is the slow part, and it can only make a course worse. So take the most
  // promising first, and stop once none of the rest could beat the best one found.
  const near = world.islands.filter((i) => dist(i, ship) < far + i.reach + BERTH);
  let best = ship.heading;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (;;) {
    let first: (typeof courses)[number] | undefined;
    for (const c of courses) if (c.gain > (first?.gain ?? bestScore)) first = c;
    if (!first) break;
    const clear = clearAhead(near, ship, first.heading, far);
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
