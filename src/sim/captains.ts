import { CAPTAINS, HABITS, type Habit, LOYALTY } from "../content/captains";
import { roomIn } from "./fittings";
import {
  type Captain,
  type CaptainMood,
  type Game,
  type GameEvent,
  type Order,
  refuse,
} from "./state";
import { strengthOf } from "./strength";

/** Captains: who they are, what they cost, and what they think of the player (T-701, T-704). */

const habitOf = ({ habit }: Pick<Captain, "habit">): Habit => HABITS[habit];

export function captainById(game: Game, id: number): Captain {
  const captain = game.captains.find((c) => c.id === id);
  if (!captain) throw new Error(`no captain ${id}`);
  return captain;
}

/** Coin a day, in command of the ship they have, or of another. */
export const captainWage = (
  captain: Pick<Captain, "habit">,
  { kind }: Pick<Captain["ship"], "kind">,
): number => CAPTAINS.wage[kind] * (habitOf(captain).wage ?? 1);

/** What their ship comes to in a fight, with them in it. */
export const captainStrength = (captain: Captain): number =>
  strengthOf(captain.ship) * (habitOf(captain).strength ?? 1);

/** The weight they can carry. */
export const captainRoom = (captain: Captain): number =>
  Math.floor(roomIn(captain.ship) * (habitOf(captain).hold ?? 1));

export const moodOf = ({ loyalty }: Pick<Captain, "loyalty">): CaptainMood =>
  loyalty < LOYALTY.forSale ? "for-sale" : loyalty < LOYALTY.sour ? "sour" : "content";

// Stubs, for the parts of M7 to fill in.

export function hireCaptain(_game: Game, _which: number): GameEvent[] {
  return refuse("not-now");
}

export function orderCaptain(_game: Game, _id: number, _order: Order | null): GameEvent[] {
  return refuse("not-now");
}

export function matchOffer(_game: Game, _id: number): GameEvent[] {
  return refuse("not-now");
}

export function promote(_game: Game, _id: number, _which: number): GameEvent[] {
  return refuse("not-now");
}

export function payOff(_game: Game, _id: number): GameEvent[] {
  return refuse("not-now");
}

/** Everything captains do over a stretch of time. */
export function passCaptains(_game: Game, _days: number): GameEvent[] {
  return [];
}
