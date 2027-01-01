import { BATTERY, DRIVES, DRIVING, type Drive, type DriveId, type Fuel } from "../content/drives";
import type { Good } from "../content/goods";
import { HULLS } from "../content/hulls";
import { HELM, TICKS_PER_SECOND } from "../content/tuning";
import { effectiveSail, type Ship } from "./sailing";
import { lightAt, weatherAt } from "./sky";
import type { Game, GameEvent } from "./state";
import { tollOf } from "./storm";

/**
 * What drives a ship when it isn't the wind (T-1101, T-1102, D-072, D-073): the fuel it burns, the
 * battery it runs down, and what either comes to in speed.
 */

type Driven = Pick<Ship, "drive" | "kind" | "fire" | "charge" | "hold">;

const driveOf = ({ drive }: { drive: DriveId }): Drive => DRIVES[drive];

/** Whether it goes through anything out of the hold. */
export const burnsFuel = (ship: { drive: DriveId }): boolean => driveOf(ship).burns !== null;

/** What it is burning, or would be next: the best of its fuels there is any of aboard. */
export const fuelAboard = ({ drive, hold }: Pick<Ship, "drive" | "hold">): Good | null =>
  driveOf({ drive }).burns?.fuels.find(({ good }) => hold[good] > 0)?.good ?? null;

export const isSailing = ({ drive }: { drive: DriveId }): boolean => drive === "sail";

/** How much faster than a skiff a hull gets through what drives it. It goes by its size in the water. */
const thirst = ({ kind }: Pick<Ship, "kind">): number => HULLS[kind].radius / HULLS.skiff.radius;

/** How many units of its best fuel a ship has left, with what is in the fire. */
const unitsLeft = ({ drive, fire, hold }: Driven): number =>
  (driveOf({ drive }).burns?.fuels ?? []).reduce(
    (sum, { good, worth }) => sum + hold[good] * worth,
    fire,
  );

/** Seconds a ship can keep full ahead up for. Null if that isn't up to any fuel or battery. */
export function secondsLeft(ship: Driven): number | null {
  const { burns } = driveOf(ship);
  if (burns) return (unitsLeft(ship) * burns.lasts) / thirst(ship);
  // As if there were no light at all. A bigger hull has a bigger battery.
  return ship.drive === "solar" ? ship.charge * BATTERY.lasts : null;
}

/** How a ship is off for whatever it goes by. */
export type Supply = "plenty" | "low" | "out";

export function supplyOf(ship: Driven): Supply {
  const left = secondsLeft(ship);
  if (left === null) return "plenty";
  if (left <= 0) return "out";
  const isLow = ship.drive === "solar" ? ship.charge < BATTERY.weak : left < DRIVING.low;
  return isLow ? "low" : "plenty";
}

/** The share a battery this full can still give, for as long as there is anything in it. */
const vigour = (charge: number): number =>
  Math.max(BATTERY.dregs, Math.min(1, charge / BATTERY.weak));

/** Share of top speed an engine gives with all it needs. A ship under sail has none. */
export const paceOf = (ship: { drive: DriveId }): number => driveOf(ship).pace ?? 0;

/** The same with what the ship really has: none at all once it is out. */
export function paceNow(ship: Driven): number {
  if (supplyOf(ship) === "out") return 0;
  return paceOf(ship) * (ship.drive === "solar" ? vigour(ship.charge) : 1);
}

const WORSE: readonly Supply[] = ["plenty", "low", "out"];

/** One tick of the player's fire burning down, or battery. Says so when it has come to a warning. */
export function passDrive(game: Game): GameEvent[] {
  const { ship } = game;
  const { burns } = driveOf(ship);
  if (!burns && ship.drive !== "solar") return [];
  const was = supplyOf(ship);
  // The helm says how hard it works. At anchor, not at all.
  const seconds = (HELM.sails[effectiveSail(game.world, ship)] as number) / TICKS_PER_SECOND;
  const events: GameEvent[] = [];
  if (burns) {
    const { burns: harder, speed } = tollOf(ship, weatherAt(game, ship));
    if (!speed) return events;
    events.push(...burn(ship, (seconds * thirst(ship) * harder) / burns.lasts, burns.fuels));
  } else charge(game, seconds);
  const left = supplyOf(ship);
  if (left !== "plenty" && WORSE.indexOf(left) > WORSE.indexOf(was))
    events.push({ type: "supply", left });
  return events;
}

/** Burn this much of a unit. What burns out is made up from the hold the next time any is wanted. */
function burn(ship: Ship, amount: number, fuels: readonly Fuel[]): GameEvent[] {
  if (amount === 0) return [];
  const events: GameEvent[] = [];
  if (ship.fire <= 0) {
    const at = fuels.findIndex(({ good }) => ship.hold[good] > 0);
    const next = fuels[at];
    if (!next) return [];
    ship.hold[next.good] -= 1;
    ship.fire = next.worth;
    // Whatever is used once this has gone may have been meant for something else.
    const instead = fuels.slice(at + 1).find(({ good }) => ship.hold[good] > 0);
    if (ship.hold[next.good] === 0 && instead) events.push({ type: "burning", good: instead.good });
  }
  ship.fire = Math.max(0, ship.fire - amount);
  return events;
}

/** What light there is goes in, and what she goes by comes out. */
function charge(game: Game, seconds: number): void {
  const { ship } = game;
  // Asked of an empty battery too, so that it doesn't flicker between empty and not.
  const drain = seconds * vigour(ship.charge);
  const gain = (BATTERY.fills * lightAt(game, ship)) / TICKS_PER_SECOND;
  ship.charge = Math.max(0, Math.min(1, ship.charge + (gain - drain) / BATTERY.lasts));
}
