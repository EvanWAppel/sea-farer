import { DRIVES } from "../content/drives";
import { ASHORE, days } from "../content/empire-words";
import { REFIT } from "../content/fleet-words";
import { RECIPES } from "../content/goods";
import { HARBOUR_LEVELS } from "../content/harbour";
import { HULLS } from "../content/hulls";
import { QUEUE_WORDS } from "../content/levels";
import { PORT } from "../content/text";
import { type Depot, depotHere } from "../sim/holdings";
import { daysLeft, inHand, isMade, roomOn, takenOn } from "../sim/queue";
import type { Game, Job } from "../sim/state";

/** A place's queue in words (T-W03): what is in hand, what waits behind it, and how full it is. */

/** What an item on a queue is called. */
export function jobName(job: Job): string {
  if ("recipe" in job) return RECIPES[job.recipe].name;
  if ("hull" in job) return QUEUE_WORDS.hull(HULLS[job.hull].name, job.called);
  if ("drive" in job) return QUEUE_WORDS.refit(DRIVES[job.drive].name);
  const level = HARBOUR_LEVELS[job.level - 1];
  if (!level) throw new Error(`no harbour level ${job.level}`);
  return QUEUE_WORDS.level(level.name);
}

export interface Queued {
  /** Its place in the queue, which is what an order about it goes by. */
  which: number;
  name: string;
  /** Made and not yet put down, being worked on, or not started. */
  state: "made" | "hand" | "waiting";
  /** How long until it is ready, how much work it is, or what it is waiting for. */
  standing: string;
}

/** Every item on a queue, in order. */
export function queueOf(depot: Pick<Depot, "jobs" | "benches">): Queued[] {
  const working = inHand(depot);
  return depot.jobs.map((job, which) => {
    const name = jobName(job);
    if (isMade(job)) {
      const waits = "drive" in job ? REFIT.spare : PORT.ready(0);
      const standing = "left" in job && job.left ? ASHORE.noRoom : waits;
      return { which, name, state: "made", standing };
    }
    if (working.includes(job))
      return { which, name, state: "hand", standing: PORT.ready(daysLeft(job)) };
    return { which, name, state: "waiting", standing: days(daysLeft(job)) };
  });
}

/** One line for a queue seen from elsewhere: the first thing on it, and how many are behind. */
export function queueLine(depot: Pick<Depot, "jobs" | "benches">): string | null {
  const [first, ...rest] = queueOf(depot);
  if (!first) return null;
  // The first is made or in hand: there is always a bench for it.
  const line = `${first.name}. ${first.standing}`;
  return rest.length > 0 ? `${line} ${QUEUE_WORDS.behind(rest.length)}` : line;
}

/** The queue of the place the ship is at, and how much of its room is taken. Null away from any. */
export function queueHere(game: Game): { items: Queued[]; room: string } | null {
  const depot = depotHere(game);
  if (!depot) return null;
  return {
    items: queueOf(depot),
    room: QUEUE_WORDS.room(takenOn(depot.jobs), roomOn(game)),
  };
}
