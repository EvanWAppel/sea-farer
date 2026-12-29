import { HIRING } from "../content/captain-words";
import { ROLES } from "../content/crew";
import { amid } from "../content/empire-words";
import { PAGE_NOTES, type PAGES } from "../content/fleet-words";
import { HULL, RIG } from "../content/tuning";
import { applicantHere } from "../sim/captains";
import { leastHands } from "../sim/handling";
import { depotHere } from "../sim/holdings";
import { openPortHere } from "../sim/port";
import { daysLeft, inHand } from "../sim/queue";
import type { Game } from "../sim/state";
import { effectsOf } from "../sim/trades";
import { areUnpaid, seekerHere } from "./crew";
import { ashoreOn, worstOn } from "./empire";
import { fittable } from "./ships";

/** The pages of a harbour. */
export type PageId = keyof typeof PAGES;

/** A few words beside a page's name, so that a look along the tabs says what is worth doing. */
export function noteFor(game: Game, page: PageId): string | null {
  switch (page) {
    case "ship":
      return shipNote(game);
    case "harbour":
      return isSound(game) ? null : PAGE_NOTES.mend;
    case "crew":
      return crewNote(game);
    case "workshop": {
      const depot = depotHere(game);
      const [first] = depot ? inHand(depot) : [];
      return first ? PAGE_NOTES.busy(daysLeft(first)) : PAGE_NOTES.idle;
    }
    case "island": {
      const holding = ashoreOn(game);
      const worst = holding && worstOn(game, holding);
      return worst ? amid(worst.label) : null;
    }
    case "market":
      return null;
  }
}

const isSound = ({ ship }: Game) => ship.hull === HULL.max && ship.rig === RIG.max;

function shipNote(game: Game): string {
  if (!isSound(game)) return PAGE_NOTES.mend;
  // Ships laid up here are on this page too (T-W06), and one that is ready is worth the look.
  const here = depotHere(game)?.island;
  const waiting = game.laidUp.filter((l) => l.island === here && l.how === "kept").length;
  if (waiting > 0) return PAGE_NOTES.waiting(waiting);
  const n = fittable(game);
  return n > 0 ? PAGE_NOTES.toFit(n) : PAGE_NOTES.sound;
}

function crewNote(game: Game): string {
  const { ship } = game;
  if (areUnpaid(game)) return PAGE_NOTES.unpaid;
  if (ship.hands < leastHands(ship.kind, effectsOf(game))) return PAGE_NOTES.short;
  const seeker = seekerHere(game);
  if (openPortHere(game) && applicantHere(game)) return seeker ? HIRING.noteBoth : HIRING.note;
  return seeker ? PAGE_NOTES.seeking(ROLES[seeker.role].name) : PAGE_NOTES.hands(ship.hands);
}
