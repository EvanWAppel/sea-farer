import { CLAIM, GUARD, REGION } from "../content/holdings";
import { LESSON_IDS, type LessonId } from "../content/lessons";
import { START } from "../content/tuning";
import { officesOf } from "./offices";
import { controlled, outerBand, outerRing, regionOf } from "./regions";
import type { Game } from "./state";
import { isArmed } from "./strength";

/** What the state of a game shows its player to have learnt, whether or not anybody told them. */

type Shows = (game: Game) => boolean;

/** Past the first stretch: the first thing it was all for has been made, or taken. */
const isUnderWay: Shows = ({ ship, holdings }) =>
  isArmed(ship) || ship.kind !== "skiff" || holdings.length > 0;

/** They have taken an island by force, so they have won a fight. */
const hasFought: Shows = ({ holdings }) => holdings.some((h) => h.how === "force");

/** What is plainly mastered already. There is no use in being told that. */
const MASTERED: Partial<Record<LessonId, Shows>> = {
  sail: isUnderWay,
  goal: isUnderWay,
  wind: isUnderWay,
  anchor: (game) => game.work !== null || isUnderWay(game),
  sites: isUnderWay,
  hold: isUnderWay,
  home: (game) => game.jobs.length > 0 || isUnderWay(game),
  ports: ({ world }) => world.ports.some((p) => p.goodwill > CLAIM.starts),
  fight: hasFought,
  moving: hasFought,
  firing: hasFought,
  crew: ({ ship }) => ship.hands > START.hands,
  ship: ({ ship }) => ship.kind !== "skiff",
  choices: ({ perks }) => perks.length > 0,
  claim: ({ holdings }) => holdings.length > 0,
  holding: ({ holdings }) => holdings.length >= REGION.hold,
  regions: (game) => controlled(game).filter(Boolean).length > 1,
  guards: (game) =>
    game.holdings.some((h) => h.garrison >= GUARD[outerBand(game, regionOf(game, h.island))]),
  offices: (game) => officesOf(game).length > 0,
  powers: ({ powers }) =>
    powers.some((p) => p.terms.kind !== "unaware" && p.terms.kind !== "neutral"),
  envoys: ({ powers }) =>
    powers.some(({ terms }) => terms.tribute || terms.kind === "truce" || terms.kind === "pact"),
  captains: ({ captains }) => captains.some((c) => c.order),
  edge: (game) => game.holdings.some((h) => outerRing(game, regionOf(game, h.island)) === "rim"),
  hub: ({ hub }) => hub.cleared,
  machine: ({ hub }) => hub.settled !== null,
};

export const mastered = (game: Game): LessonId[] => LESSON_IDS.filter((id) => MASTERED[id]?.(game));
