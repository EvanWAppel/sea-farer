import { DRIVE_IDS, DRIVES, REFITS } from "../content/drives";
import { RECIPE_IDS, RECIPES } from "../content/goods";
import { HARBOUR_LEVELS } from "../content/harbour";
import { HULL_IDS, HULLS } from "../content/hulls";
import { LEVEL_CARD, LEVEL_WORDS, QUEUE } from "../content/levels";
import { RECORD } from "../content/record-words";
import { levelOf, progressOf, TOP_LEVEL } from "../sim/experience";
import { choicesFor } from "../sim/perks";
import type { Game } from "../sim/state";

/** The player's level in words (T-W02, T-W06): on the HUD, and on the card that tells of a new one. */

export interface LevelOnHud {
  level: string;
  /** How far through the level, from 0 to 1, for the bar. */
  share: number;
  /** The same for whoever can't see the bar. */
  says: string;
  /** How many choices are waiting, or null with none. */
  waiting: string | null;
}

/** How many choices the player has still to make, in words, or null with none. */
export function choicesWaiting(game: Pick<Game, "xp" | "perks">): string | null {
  const { length } = choicesFor(game);
  return length > 0 ? RECORD.waiting(length) : null;
}

export function levelOnHud(game: Pick<Game, "xp" | "perks">): LevelOnHud {
  const level = levelOf(game);
  const share = progressOf(game);
  // Rounded down: nobody is told they are all the way there before they are.
  const says =
    level >= TOP_LEVEL ? LEVEL_WORDS.top : LEVEL_WORDS.toNext(Math.floor(share * 100), level + 1);
  return { level: LEVEL_WORDS.level(level), share, says, waiting: choicesWaiting(game) };
}

/** Levels reached since the player was last told: the one they were at, and the one they are at now. */
export interface Levelled {
  from: number;
  to: number;
}

/** Things of one kind that a level opens, by name. */
export interface Opened {
  kind: string;
  names: string[];
}

/**
 * What the levels from one to another open, both counted: recipes, hulls and steps of home's, each
 * by what it says of itself in `src/content`. A kind with nothing new is left out.
 */
export function opensAt(from: number, to: number): Opened[] {
  const within = ({ level }: { level: number }) => level >= from && level <= to;
  const { kinds } = LEVEL_CARD;
  return [
    { kind: kinds.recipes, names: RECIPE_IDS.map((id) => RECIPES[id]).filter(within) },
    { kind: kinds.hulls, names: HULL_IDS.map((id) => HULLS[id]).filter(within) },
    {
      kind: kinds.drives,
      names: DRIVE_IDS.map((id) => ({ name: DRIVES[id].name, level: REFITS[id].level })).filter(
        within,
      ),
    },
    { kind: kinds.home, names: HARBOUR_LEVELS.filter(within) },
  ]
    .map(({ kind, names }) => ({ kind, names: names.map(({ name }) => name) }))
    .filter(({ names }) => names.length > 0);
}

export interface LevelCard {
  title: string;
  text: string;
  /** The room on a queue now. */
  room: string;
  opens: Opened[];
}

/** The card for the level just reached. Several reached at once are told together. */
export function levelCard({ from, to }: Levelled): LevelCard {
  return {
    title: LEVEL_CARD.title(to),
    text: LEVEL_CARD.text,
    room: LEVEL_CARD.room(QUEUE.room(to), QUEUE.room(to) - QUEUE.room(from)),
    opens: opensAt(from + 1, to),
  };
}
