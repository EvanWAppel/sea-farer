import { DRIVES, type DriveId, REFITS, STARTERS, type StarterId } from "../content/drives";
import type { Gear } from "../content/goods";
import { RIG, START } from "../content/tuning";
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
  const { level, yard, part } = REFITS[drive];
  if (game.ship.drive === drive) return "fitted";
  if (level > levelOf(game)) return "level";
  if (yard && !depot.yard) return "no-yard";
  // Two would only take each other out again.
  if (depot.jobs.some((job) => "drive" in job)) return "busy";
  if (part && !game.locker.includes(part)) return "no-part";
  return barToQueue(game, depot, { drive });
}

/** Put it on the queue of the harbour here. The ship can go to sea until it is made. */
export function orderRefit(game: Game, drive: DriveId): GameEvent[] {
  const bar = barToRefit(game, drive);
  if (bar) return refuse(bar);
  game.firstDrive = false;
  enqueue(game, harbourHere(game) as Depot, { drive });
  const { part } = REFITS[drive];
  if (part) game.locker = game.locker.toSpliced(game.locker.indexOf(part), 1);
  return [];
}

/** Put back in the locker what one of these was made round, if it was made round anything. */
export function savePart(game: Game, drive: DriveId): GameEvent[] {
  const { part } = REFITS[drive];
  if (!part) return [];
  game.locker.push(part);
  return [{ type: "part-saved", gear: part }];
}

/** Whether the player has this, or anything that was made round it, anywhere. */
export function hasPart(game: Game, part: Gear): boolean {
  const { ship, laidUp, captains, jobs, holdings, locker } = game;
  const ships = [ship, ...laidUp.map((l) => l.ship), ...captains.map((c) => c.ship)];
  const queued = [jobs, ...holdings.map((h) => h.jobs)].flat();
  return (
    locker.includes(part) ||
    ships.some(({ drive }) => REFITS[drive].part === part) ||
    queued.some((job) => "drive" in job && REFITS[job.drive].part === part)
  );
}

/** Find what a nuclear engine is made round, unless there is one already: one is enough of those. */
export function findPart(game: Game): GameEvent[] {
  const { part } = REFITS.nuclear;
  if (hasPart(game, part)) return [];
  game.locker.push(part);
  return [{ type: "found-gadget", gear: part }];
}

/** Take out what drives the player's ship, and put this in. What is of no more use goes ashore. */
export function fitDrive(game: Game, drive: DriveId): GameEvent[] {
  const { ship } = game;
  const saved = savePart(game, ship.drive);
  Object.assign(ship, asNew(drive));
  if (DRIVES[drive].pace === null) return saved;
  delete ship.clay;
  const isSail = (id: Ship["gear"][number]) => fittingOf(id).slot === "sails";
  game.locker.push(...ship.gear.filter(isSail));
  ship.gear = ship.gear.filter((id) => !isSail(id));
  return saved;
}

/** The state a drive is in when it has just been put in. */
export const asNew = (drive: DriveId): Pick<Ship, "drive" | "rig" | "fire" | "charge"> => ({
  drive,
  rig: RIG.max,
  fire: 0,
  charge: drive === "solar" ? 1 : 0,
});

/** Redeem the starter fitting once. Further changes go through the workshop. */
export function firstDrive(game: Game, drive: StarterId): GameEvent[] {
  if (
    !game.firstDrive ||
    !STARTERS.includes(drive) ||
    game.ship.kind !== "skiff" ||
    game.ship.drive !== "sail"
  )
    return refuse("not-now");
  if (harbourHere(game)?.island !== game.home) return refuse("not-in-port");
  game.firstDrive = false;
  game.started = drive;
  if (drive === "steam") game.ship.hold.coal += START.coal;
  return fitDrive(game, drive);
}
