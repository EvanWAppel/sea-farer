import { HULLS } from "../content/hulls";
import { type Errand, POWERS, REALM } from "../content/powers";
import { DAY_SECONDS } from "../content/tuning";
import { dist } from "./geometry";
import { holdingOn } from "./holdings";
import { landOf } from "./regions";
import { type Fleet, type Game, type Power, ticksIn } from "./state";

/**
 * What the powers have at sea. Only as much as an attack on the player needs: the whole of it, with
 * the same names, comes with the powers' own part (T-601), and replaces this file.
 */

interface Orders {
  why: Errand;
  strength: number;
  from: number;
  to: number;
  /** The fewest days until it lands. */
  days?: number;
}

/** Send a fleet. */
export function sendFleet(game: Game, power: Power, orders: Orders): Fleet {
  const { why, strength, from, to, days = 0 } = orders;
  const pace = HULLS.sloop.speed * POWERS[power.id].pace * DAY_SECONDS;
  const sails = Math.max(days, dist(landOf(game, from), landOf(game, to)) / pace);
  const lands = game.tick + ticksIn(Math.min(REALM.voyage, sails));
  const id = game.nextFleet++;
  const fleet = { id, by: power.id, why, strength, from, to, left: game.tick, lands };
  game.fleets.push(fleet);
  return fleet;
}

/** Take fleets off the sea. An attack on the player that isn't coming any more is no longer a raid. */
export function callHome(game: Game, which: (fleet: Fleet) => boolean): void {
  for (const { by, to, why } of game.fleets.filter(which)) {
    const holding = why === "attack" ? holdingOn(game, to) : null;
    if (holding?.raid?.by === by) holding.raid = null;
  }
  game.fleets = game.fleets.filter((f) => !which(f));
}
