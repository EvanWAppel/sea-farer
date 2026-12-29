import { DRIVES, type DriveId, REFITS } from "../content/drives";
import { RIG } from "../content/tuning";
import { levelOf } from "./experience";
import { fittingOf } from "./fittings";
import { type Depot, harbourHere } from "./holdings";
import { barToQueue, enqueue } from "./queue";
import type { Ship } from "./sailing";
import { type Game, type GameEvent, type Refusal, refuse } from "./state";

/** Changing what drives a ship (T-1103, D-072): one more thing for the queue of a harbour. */

/** What stands in the way of ordering this here, or null if nothing does. */
export function barToRefit(game: Game, drive: DriveId): Refusal | null {
  const depot = harbourHere(game);
  if (!depot) return "not-in-port";
  const { level, yard } = REFITS[drive];
  if (game.ship.drive === drive) return "fitted";
  if (level > levelOf(game)) return "level";
  if (yard && !depot.yard) return "no-yard";
  // Two would only take each other out again.
  if (depot.jobs.some((job) => "drive" in job)) return "busy";
  return barToQueue(game, depot, { drive });
}

/** Put it on the queue of the harbour here. The ship can go to sea until it is made. */
export function orderRefit(game: Game, drive: DriveId): GameEvent[] {
  const bar = barToRefit(game, drive);
  if (bar) return refuse(bar);
  enqueue(game, harbourHere(game) as Depot, { drive });
  return [];
}

/** Take out what drives the player's ship, and put this in. What is of no more use goes ashore. */
export function fitDrive(game: Game, drive: DriveId): void {
  const { ship } = game;
  Object.assign(ship, asNew(drive));
  if (DRIVES[drive].pace === null) return;
  const isSail = (id: Ship["gear"][number]) => fittingOf(id).slot === "sails";
  game.locker.push(...ship.gear.filter(isSail));
  ship.gear = ship.gear.filter((id) => !isSail(id));
}

/** The state a drive is in when it has just been put in. */
export const asNew = (drive: DriveId): Pick<Ship, "drive" | "rig" | "fire" | "charge"> => ({
  drive,
  rig: RIG.max,
  fire: 0,
  charge: drive === "solar" ? 1 : 0,
});
