import type { StarterId } from "../content/drives";
import { TICKS_PER_SECOND } from "../content/tuning";
import { type Game, newGame } from "../sim/game";
import { play } from "./bot";
import { WANT } from "./campaign";
import { hear } from "./empire";
import { newLuck, type Survey, surveyOf } from "./planets";
import { arm, turn } from "./reign";

export { againstLimits, LIKE_IDS, LIMIT_IDS, likesOf, namesToTry, scoreOf } from "./planets";

/** Look over the planet of this name. */
export const survey = (name: string): Survey => surveyOf(name, newGame(name));

/** How fast a new player's first hours go on one planet, with one start and one lot of luck (T-1005). */
export interface Pace {
  name: string;
  drive: StarterId;
  luck: number;
  /** Hours at normal speed until each, or null if it never came to that in the time there was. */
  muskets: number | null;
  cutter: number | null;
  /** Only looked for by whoever goes on to build an empire: `climb`. */
  island: number | null;
  sloop: number | null;
  losses: number;
  /** Where it was when it got nowhere for a long time, if it did. */
  stuck: string | null;
}

const HOUR = 3600 * TICKS_PER_SECOND;

/** Gather and craft for muskets and then for a cutter, and nothing else: the same bot for every start. */
export function begin(name: string, drive: StarterId, luck: number, hours: number): Pace {
  const game = newLuck(name, drive, luck);
  const report = play(name, ["muskets"], 2, hours * 60, false, drive, "cutter", game);
  const hoursOf = (minutes: number | null | undefined) => (minutes == null ? null : minutes / 60);
  return {
    name,
    drive,
    luck,
    muskets: hoursOf(report.minutes[0]),
    cutter: hoursOf(report.ordered),
    island: null,
    sloop: null,
    losses: report.losses,
    stuck: report.stuck,
  };
}

/**
 * Play as a campaign does, until there is a ship that can leave home's cluster. It takes on no fuel once
 * it is armed, so a steamer would be rowed.
 */
export function climb(
  name: string,
  drive: Exclude<StarterId, "steam">,
  luck: number,
  hours: number,
): Pace {
  const { game, me } = arm(name, hours * 60, newLuck(name, drive, luck));
  me.want = WANT;
  const pace: Pace = { name, drive, luck, ...sofar(game), island: null, losses: 0, stuck: null };
  while (game.tick < hours * HOUR && pace.sloop === null) {
    hear(game, me, turn(game, me));
    const now = sofar(game);
    pace.cutter ??= now.cutter;
    pace.sloop ??= now.sloop;
    if (game.holdings.length > 0) pace.island ??= game.tick / HOUR;
  }
  pace.losses = game.losses;
  return pace;
}

/** What it has by now, as if it got it this moment. */
function sofar({ ship, tick }: Game): Pick<Pace, "muskets" | "cutter" | "sloop"> {
  const now = tick / HOUR;
  const isSmall = ship.kind === "skiff" || ship.kind === "cutter";
  return {
    muskets: ship.gear.includes("muskets") ? now : null,
    cutter: ship.kind === "skiff" ? null : now,
    sloop: isSmall ? null : now,
  };
}
