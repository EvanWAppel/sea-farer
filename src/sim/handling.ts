import { BONUSES } from "../content/holdings";
import { HULLS } from "../content/hulls";
import { type Effects, NO_EFFECTS } from "../content/trades";
import { CREW, FULL_HOLD, GEAR, HULL, NO_SAIL, RIG } from "../content/tuning";
import { loadOf } from "./cargo";
import { hasBonus } from "./regions";
import type { Handling, Ship } from "./sailing";
import { type Game, isNight } from "./state";
import { effectsOf } from "./trades";

/** Share of full speed left with this few hands aboard. */
export function handsShare(ship: Pick<Ship, "kind" | "hands">): number {
  return Math.max(CREW.short, Math.min(1, ship.hands / HULLS[ship.kind].minHands));
}

/** Share of full speed the sails can still give. */
export function rigShare(ship: Pick<Ship, "rig">): number {
  return RIG.bare + (1 - RIG.bare) * (ship.rig / RIG.max);
}

/** How any ship handles, from the state it is in and whatever strange things are aboard. */
export function handlingFor(ship: Ship, night: boolean, effects: Effects = NO_EFFECTS): Handling {
  const laden = 1 - FULL_HOLD * loadOf(ship, effects, night);
  const crew = (ship.hungry ? CREW.hungry : 1) * handsShare(ship);
  const sails = (ship.gear.includes("sails") ? GEAR.sailSpeed : 1) * rigShare(ship);
  const hull = ship.hull < HULL.holed ? HULL.drag : 1;
  return {
    speed: effects.speed * laden * crew * sails * hull,
    turn: effects.turn * laden * crew,
    current: effects.current,
    noSail: NO_SAIL + effects.noSail,
  };
}

/** How the player's ship handles now. */
export function handlingOf(game: Game): Handling {
  const handling = handlingFor(game.ship, isNight(game), effectsOf(game));
  if (hasBonus(game, game.region, "pilots")) handling.speed *= BONUSES.pilots.speed;
  return handling;
}
