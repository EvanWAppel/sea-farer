import type { AnswerId } from "../content/hub";
import { HULL, RIG } from "../content/tuning";
import { mostHands } from "../sim/fittings";
import type { Command, Game } from "../sim/game";
import { barDown } from "../sim/hub";
import { isArmed } from "../sim/strength";

/** The last thing a campaign does: go down in the middle, past whoever is there, and give an answer. */

/** What it tells the machine. It has an empire to run, and this one pays. */
const SAYS: AnswerId = "keep";
/** Hull, sails and berths filled, as shares of all there could be, before it goes down. */
const FIT = { ship: 0.85, crew: 0.75 };

/** Whether there is somebody to see down there who would open the door today. */
export const isWaitedFor = ({ hub, tick }: Game): boolean =>
  hub.stage === "open" && tick >= hub.ready;

/** Whether the ship would do for it. Whoever is sent up is matched to what comes down, so size is no matter. */
export function isFitFor({ ship }: Pick<Game, "ship">): boolean {
  return (
    isArmed(ship) &&
    ship.hull >= HULL.max * FIT.ship &&
    ship.rig >= RIG.max * FIT.ship &&
    ship.hands >= mostHands(ship) * FIT.crew
  );
}

/** Give the answer, once it has been asked for, and go down, once it is there and fit to. */
export function settle(game: Game): Command | null {
  if (game.hub.stage === "asking") return { type: "answer-machine", answer: SAYS };
  return barDown(game) === null && isFitFor(game) ? { type: "go-down" } : null;
}
