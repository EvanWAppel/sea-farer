import { SKIFF } from "../content/tuning";
import { currentAt, windAt } from "./fields";
import { type Command, type Game, handlingOf, secondsOf } from "./game";
import { dist, TAU, type Vec, wrap } from "./geometry";
import { sailPower } from "./sailing";
import { coastRadius, type Island } from "./world";

const COURSES = 48;
/** How far ahead to look for land. */
const LOOK = 800;
const LOOK_STEP = 50;
/** Room to leave between the boat and a coast. */
const BERTH = 45;
/** What a change of course costs, in units a second for each radian: enough to stop it dithering. */
const FICKLE = 7;

/** How far this course stays clear of these islands, as a share of `far`. */
function clearAhead(near: readonly Island[], from: Vec, heading: number, far: number): number {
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

/** Every heading the sails can stand, with how fast each one gains on a place. */
function gains(game: Game, to: Vec): { heading: number; gain: number }[] {
  const { ship, world } = game;
  const how = handlingOf(game);
  const wind = windAt(world.wind, ship, secondsOf(game));
  const current = currentAt(ship);
  const away = dist(ship, to);
  const ux = (to.x - ship.x) / away;
  const uy = (to.y - ship.y) / away;

  const courses: { heading: number; gain: number }[] = [];
  for (let i = 0; i < COURSES; i++) {
    const heading = (i / COURSES) * TAU;
    const power = sailPower(wrap(heading - wind.to - Math.PI), how.noSail);
    if (power === 0) continue;
    const speed = SKIFF.speed * power * wind.strength * how.speed;
    const gain =
      ux * (Math.cos(heading) * speed + current.x * how.current) +
      uy * (Math.sin(heading) * speed + current.y * how.current);
    courses.push({ heading, gain });
  }
  return courses;
}

/** Whether full sail on the best course would carry the ship away from the rim, not toward it. */
export function canReturn(game: Game): boolean {
  if (game.ship.x === 0 && game.ship.y === 0) return true;
  return gains(game, { x: 0, y: 0 }).some(({ gain }) => gain > 0);
}

/** The heading that gains on a place fastest, given the wind, the current and the land. */
export function courseTo(game: Game, to: Vec): number {
  const { ship, world } = game;
  const far = Math.min(LOOK, Math.max(LOOK_STEP, dist(ship, to)));
  const courses = gains(game, to).map(({ heading, gain }) => {
    const turn = Math.abs(wrap(heading - ship.heading));
    return { heading, score: gain - turn * FICKLE };
  });
  courses.sort((a, b) => b.score - a.score);

  // Looking for land is the slow part, and it can only make a course worse. So take the most
  // promising first, and stop once none of the rest could beat the best one found.
  const near = world.islands.filter((i) => dist(i, ship) < far + i.reach + BERTH);
  let best = ship.heading;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const { heading, score } of courses) {
    if (score <= bestScore) break;
    const real = score - (1 - clearAhead(near, ship, heading, far)) * SKIFF.speed * 2;
    if (real > bestScore) {
      best = heading;
      bestScore = real;
    }
  }
  return best;
}

/** The orders that sail the ship toward a place by the best course. Ask again a few times a second. */
export function sailToward(game: Game, to: Vec): Command[] {
  const { ship } = game;
  const off = wrap(courseTo(game, to) - ship.heading - ship.turn * SKIFF.helm);
  const rudder = off > 0.08 ? 1 : off < -0.08 ? -1 : 0;
  const orders: Command[] = [];
  if (ship.sail !== 2) orders.push({ type: "sail", set: 2 });
  if (ship.rudder !== rudder) orders.push({ type: "rudder", to: rudder });
  return orders;
}
