import { CLAIM, GUARD, REGION } from "../content/holdings";
import { EARLY_LESSONS, LESSON_IDS, type LessonId } from "../content/lessons";
import { START } from "../content/tuning";
import { officesOf } from "./offices";
import { controlled, outerRing, regionOf } from "./regions";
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
    game.holdings.some((h) => h.garrison >= GUARD[outerRing(game, regionOf(game, h.island))]),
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

/**
 * What whoever played before there were lessons has come across, and so was told in some other way.
 * A new player who has just come across it is about to be told.
 */
const BEEN_THERE: Partial<Record<LessonId, Shows>> = {
  hazards: ({ world }) => world.hazards.some((h) => h.met),
  machinery: ({ world }) => world.relics.some((r) => r.known),
  creatures: ({ beasts }) => beasts.some((b) => b.known),
  landmarks: ({ world }) => world.landmarks.some((l) => l.told),
  unrest: ({ holdings }) => holdings.some((h) => h.stage !== "calm"),
  raids: ({ holdings }) => holdings.some((h) => h.raid),
  hub: ({ hub }) => hub.tries > 0,
};

export const mastered = (game: Game): LessonId[] => LESSON_IDS.filter((id) => MASTERED[id]?.(game));

/** Everything a game from before there were lessons should count as taught. */
export const learntBefore = (game: Game): LessonId[] =>
  LESSON_IDS.filter(
    (id) => EARLY_LESSONS.includes(id) || MASTERED[id]?.(game) || BEEN_THERE[id]?.(game),
  );
