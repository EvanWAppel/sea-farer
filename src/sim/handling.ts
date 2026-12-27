import { BONUSES } from "../content/holdings";
import { HULLS, type HullId } from "../content/hulls";
import type { Effects } from "../content/trades";
import { CREW, FULL_HOLD, HULL, NO_SAIL, RIG } from "../content/tuning";
import { loadOf } from "./cargo";
import { hasBonus } from "./regions";
import type { Handling, Ship } from "./sailing";
import { type Game, isNight } from "./state";
import { effectsAboard, effectsOf } from "./trades";

/** Fewer hands than this and the ship can't be sailed properly. */
export const leastHands = (kind: HullId, { needs }: Pick<Effects, "needs">): number =>
  Math.max(1, Math.round(HULLS[kind].minHands * needs));

/** Share of full speed left with this few hands aboard. */
export function handsShare(
  ship: Pick<Ship, "kind" | "hands" | "gear">,
  effects: Effects = effectsAboard(ship),
): number {
  return Math.max(CREW.short, Math.min(1, ship.hands / leastHands(ship.kind, effects)));
}

/** Share of full speed the sails can still give. */
export function rigShare(ship: Pick<Ship, "rig">): number {
  return RIG.bare + (1 - RIG.bare) * (ship.rig / RIG.max);
}

/** How any ship handles, from the state it is in and whatever strange things are aboard. */
export function handlingFor(
  ship: Ship,
  night: boolean,
  effects: Effects = effectsAboard(ship),
): Handling {
  const laden = 1 - FULL_HOLD * loadOf(ship, effects, night);
  const crew = (ship.hungry ? CREW.hungry : 1) * handsShare(ship, effects);
  const hull = ship.hull < HULL.holed ? HULL.drag : 1;
  return {
    speed: effects.speed * laden * crew * rigShare(ship) * hull,
    turn: effects.turn * laden * crew,
    current: effects.current,
    noSail: NO_SAIL + effects.noSail,
    thrust: effects.thrust,
  };
}

/** How the player's ship handles now. */
export function handlingOf(game: Game): Handling {
  const handling = handlingFor(game.ship, isNight(game), effectsOf(game));
  if (hasBonus(game, game.region, "pilots")) handling.speed *= BONUSES.pilots.speed;
  return handling;
}
