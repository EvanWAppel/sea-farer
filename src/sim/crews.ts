import { LEVELS } from "../content/levels";
import { CREWED, STANDINGS, type Standing } from "../content/standing";
import type { Effects } from "../content/trades";
import type { Ship } from "./sailing";

/** What the crew of a ship learns, and what that makes of it (M12, T-1203). It goes by the ship. */

type Crewed = Pick<Ship, "xp">;

/** The number of a crew's standing in `STANDINGS`, from 0. */
const rankOf = (xp: number): number => STANDINGS.findLastIndex(({ from }) => xp >= from);

/** What the crew of a ship is, by what it has been through. */
export const standingOf = ({ xp }: Crewed): Standing => STANDINGS[rankOf(xp)] ?? STANDINGS[0];

/** What it would be next, and how far it is through what it is now, from 0 to 1. Null at the top. */
export function nextStanding({ xp }: Crewed): { next: Standing; share: number } | null {
  const next = STANDINGS[rankOf(xp) + 1];
  if (!next) return null;
  const { from } = standingOf({ xp });
  return { next, share: (xp - from) / (next.from - from) };
}

/** What that does for the ship. A green crew does nothing for it. */
export const crewEffects = (xp: number): readonly Partial<Effects>[] =>
  rankOf(xp) > 0 ? [standingOf({ xp }).effects] : [];

/** The ship has come this far, in units. */
export function hasSailed(ship: Crewed, far: number): void {
  ship.xp += (far / LEVELS.mile) * CREWED.earns.sailed;
}

/** It has seen a fight out, and may have won it. */
export function hasFought(ship: Crewed, won: boolean): void {
  ship.xp += CREWED.earns.fought + (won ? CREWED.earns.won : 0);
}

/** It has come through a storm this strong. */
export function hasWeathered(ship: Crewed, strength: number): void {
  ship.xp += CREWED.earns.weathered * strength;
}

/** Hands have been lost, of the many there were, and what they knew with them. Not for hands sent away. */
export function thinOut(ship: Crewed, was: number, left: number): void {
  if (left < was) ship.xp *= 1 - (CREWED.thins * (was - left)) / was;
}
