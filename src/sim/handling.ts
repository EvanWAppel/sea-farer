import { DRIVING } from "../content/drives";
import { BONUSES } from "../content/holdings";
import { HULLS, type HullId } from "../content/hulls";
import { HUSH } from "../content/rim";
import { rules as breath } from "../content/seas/breathes-out";
import { GREEN } from "../content/seas/greenwood";
import { EDEN } from "../content/seas/reasonable";
import type { Effects } from "../content/trades";
import { CREW, FULL_HOLD, HULL, NO_SAIL, RIG, ROUGH, TOO_DEEP } from "../content/tuning";
import { DUST } from "../content/ur-dangers";
import { calmAt } from "./beasts";
import { loadOf } from "./cargo";
import { crossingAt, shortAt } from "./depths";
import { isSailing, paceNow, paceOf } from "./drives";
import type { Wind } from "./fields";
import type { Vec } from "./geometry";
import { following } from "./reasonableSea";
import { hasBonus } from "./regions";
import { currentShare, windIn } from "./relics";
import type { Handling, Ship } from "./sailing";
import { pace } from "./seas/afterglow";
import { asleep } from "./seas/asylum-water";
import { handling as breathHandling, shoved } from "./seas/breathes-out-water";
import { marketHandling } from "./seas/edge-water";
import { swamped, wearing } from "./seas/greenwood";
import { pace as resortPace } from "./seas/mai-tai-town";
import { weatherAt } from "./sky";
import { type Game, isNight, secondsOf } from "./state";
import { tollOf } from "./storm";
import { effectsAboard, effectsOf } from "./trades";
import { accessOf } from "./waterway";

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

/**
 * How any ship handles, from the state it is in and whatever strange things are aboard. An engine
 * pushes by its own `pace`: all it has, unless something is known of its fuel.
 */
export function handlingFor(
  ship: Ship,
  night: boolean,
  effects: Effects = effectsAboard(ship),
  pace: number = ship.drive === "horse" ? paceNow(ship) : paceOf(ship),
): Handling {
  const laden = 1 - FULL_HOLD * loadOf(ship, effects, night);
  const crew = (ship.hungry ? CREW.hungry : 1) * handsShare(ship, effects);
  const hull = ship.hull < HULL.holed ? HULL.drag : 1;
  const speed = effects.speed * laden * crew * rigShare(ship) * hull;
  const how = { turn: effects.turn * laden * crew, current: effects.current };
  if (isSailing(ship))
    return {
      ...how,
      speed: ship.clay ? speed * DUST.speed : speed,
      noSail: NO_SAIL + effects.noSail,
      thrust: effects.thrust,
    };
  // The wind is nothing to it, from any side. With nothing left to burn, they row.
  const thrust = Math.max(DRIVING.rowed, effects.thrust, pace * speed);
  return { ...how, speed: 0, noSail: 0, thrust };
}

/** The same with what is odd about the water where it is: a current held still, or a wind gone quiet. */
function handlingIn(game: Game, at: Vec, handling: Handling): Handling {
  handling.current *= currentShare(game, at);
  const calm = localCalm(game, at);
  if (calm === 1) return handling;
  // With no wind to speak of, they row.
  const thrust = Math.max(handling.thrust, HUSH.oars * (1 - calm));
  return { ...handling, speed: handling.speed * calm, thrust };
}

/** What a storm there leaves of it, for a ship driven by what this one is. */
function stormed(game: Game, at: Vec, ship: Ship, handling: Handling): Handling {
  const { speed } = tollOf(ship, weatherAt(game, at));
  handling.speed *= speed;
  handling.thrust *= speed;
  return handling;
}

/** How somebody else's ship handles where it is. */
export const handlingAt = (game: Game, ship: Ship, night: boolean): Handling =>
  stormed(game, ship, ship, handlingIn(game, ship, handlingFor(ship, night)));

function localCalm(game: Game, at: Vec) {
  const calm = calmAt(game, at);
  return calm === 1 ? 1 : calm + (1 - calm) * following(game.world, at);
}
/** The wind a ship would have at a place, whatever is living there. */
export function windOver(game: Game, at: Vec): Wind {
  const heading =
    "heading" in at && typeof at.heading === "number" ? at.heading : game.ship.heading;
  if (shoved(game)) return { to: heading, strength: breath.wind };
  const { to, strength } = windIn(game.world, at, secondsOf(game), heading);
  return { to, strength: strength * localCalm(game, at) };
}

/** How many times the usual current the player's anchor would hold in, at a place. */
export const anchorOf = (game: Game, at: Vec = game.ship): number =>
  effectsOf(game).anchor / currentShare(game, at);

/** How the player's ship handles now, or would somewhere else. */
export function handlingOf(game: Game, at: Vec = game.ship): Handling {
  const { ship } = game;
  const own = handlingFor(ship, isNight(game), effectsOf(game), paceNow(ship));
  const handling = handlingIn(game, at, own);
  marketHandling(game, at, handling);
  breathHandling(game, at, ship, handling);
  if (hasBonus(game, game.region, "pilots"))
    handling[isSailing(ship) ? "speed" : "thrust"] *= BONUSES.pilots.speed;
  // Out of its depth it wallows, whether it is sails or an engine that drives it.
  const short = shortAt(game.world, at, accessOf(ship));
  const share =
    short === 0 ? 1 : ((crossingAt(game.world, at) ? ROUGH : TOO_DEEP).speed[short] as number);
  if (game.claims.things.includes(EDEN.necklace)) {
    handling.speed *= EDEN.speed;
    handling.thrust *= EDEN.speed;
  }
  if (wearing(game)) {
    handling.speed *= GREEN.speed;
    handling.thrust *= GREEN.speed;
  }
  const speed = share * pace(game) * resortPace(game);
  handling.speed *= speed;
  handling.thrust *= speed;
  if (swamped(game) || asleep(game)) return { ...handling, speed: 0, thrust: 0 };
  return stormed(game, at, ship, handling);
}
