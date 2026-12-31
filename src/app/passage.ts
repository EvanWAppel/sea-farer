import { CAPTAINS, RAIDING } from "../content/captains";
import { FORAY } from "../content/company";
import { HULL, RIG } from "../content/tuning";
import { harbourNear, sailDays } from "../sim/convoy";
import { depotOn } from "../sim/holdings";
import { regionOf } from "../sim/regions";
import { mealsFor } from "../sim/routes";
import { type Captain, type Game, ticksIn } from "../sim/state";
import { daysUntil } from "./words";

/** What a captain has to finish, mend and sail before doing something new, by the rules they go by. */

/** Somewhere they get to, in days from now, and the first they could leave it. */
interface Stop {
  island: number;
  comes: number;
  leaves: number;
}

const isHarbour = (game: Game, island: number): boolean => depotOn(game, island)?.harbour === true;

/** Captains see to things by the hour, so whatever they wait for is over at the next one. */
function onTheHour(game: Game, days: number): number {
  const hour = ticksIn(1 / 24);
  return daysUntil(game, (Math.floor((game.tick + ticksIn(days)) / hour) + 1) * hour);
}

/** Where they are free to do as they are told: where they are going, or home from there if it isn't the player's. */
export function firstStop(game: Game, captain: Captain): Stop {
  const { leg, island, ready } = captain;
  const comes = leg ? daysUntil(game, leg.lands) : 0;
  const isOurs = depotOn(game, island) !== null;
  const turnround = isOurs ? CAPTAINS.turnround : 0;
  const leaves = leg ? comes + turnround : Math.max(0, daysUntil(game, ready));
  const stop = { island, comes, leaves };
  return isOurs ? stop : toHarbour(game, captain, stop);
}

function toHarbour(game: Game, captain: Captain, { island, leaves }: Stop): Stop {
  const to = harbourNear(game, island, captain.ship);
  const comes = onTheHour(game, leaves) + sailDays(game, captain, to, island);
  return { island: to, comes, leaves: comes + CAPTAINS.turnround };
}

/** The same captain with a hull and rig that have been this long in harbour. */
function mended(captain: Captain, days: number): Captain {
  const { ship } = captain;
  const by = RAIDING.mends * days;
  const [hull, rig] = [Math.min(HULL.max, ship.hull + by), Math.min(RIG.max, ship.rig + by)];
  return { ...captain, ship: { ...ship, hull, rig, hungry: false } };
}

export interface Passage {
  /** Days until they are there, */
  days: number;
  /** the captain as they will be then, */
  later: Captain;
  /** and whether that includes waiting for the ship to be mended. */
  mends: boolean;
}

/**
 * On the way to patrol a region, whatever they are doing now. A hull too poor to patrol is mended
 * until it will do if they are there already, and all the way if they aren't.
 */
export function toPatrol(game: Game, captain: Captain, region: number): Passage {
  const isIn = (island: number) => regionOf(game, island) === region;
  let stop = firstStop(game, captain);
  const isFit = captain.ship.hull >= RAIDING.mend;
  if (isFit && isIn(stop.island)) return { days: stop.comes, later: captain, mends: false };
  if (!isFit && !isHarbour(game, stop.island)) stop = toHarbour(game, captain, stop);
  let ready = captain;
  let leaves = stop.leaves;
  if (isHarbour(game, stop.island)) {
    const needs = isIn(stop.island) ? RAIDING.mend : HULL.max;
    const mending = Math.max(0, needs - captain.ship.hull) / RAIDING.mends;
    // Repairs begin on the first hourly visit, which also counts as an
    // hour's work. On completing the last repair the ship can leave at once.
    const done = stop.comes + Math.max(0, mending - 1 / 24);
    if (isIn(stop.island))
      return { days: onTheHour(game, done), later: mended(captain, mending), mends: true };
    leaves = Math.max(leaves, done);
    ready = mended(captain, leaves - stop.comes);
  }
  const bases = [game.home, ...game.holdings.map((h) => h.island)].filter(isIn);
  const way = Math.min(...bases.map((id) => sailDays(game, ready, id, stop.island)));
  const mends = ready.ship.hull > captain.ship.hull;
  return { days: onTheHour(game, leaves) + way, later: ready, mends };
}

/** A raider as they set out: mended first if they are in a harbour, or have to go to one. */
export function toRaid(game: Game, captain: Captain): { later: Captain; mends: boolean } {
  const { ship, leg, island } = captain;
  const eaten = leg ? mealsFor(ship, daysUntil(game, leg.lands)) : 0;
  const isFit =
    ship.hull >= RAIDING.mend && ship.hold.provisions - eaten >= mealsFor(ship, FORAY.food);
  if (ship.hull >= FORAY.sound || (isFit && !isHarbour(game, island)))
    return { later: captain, mends: false };
  return { later: mended(captain, (FORAY.sound - ship.hull) / RAIDING.mends), mends: true };
}
