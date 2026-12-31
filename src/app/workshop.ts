import { DRIVES, REFITS, type Refit } from "../content/drives";
import { FITTINGS } from "../content/fittings";
import { REFIT, WANTED } from "../content/fleet-words";
import { GOODS, type Goods, RECIPES, type Recipe } from "../content/goods";
import { HARBOUR_LEVELS } from "../content/harbour";
import { HULLS } from "../content/hulls";
import { CATEGORIES, type Category, QUEUE_WORDS } from "../content/levels";
import { PORT } from "../content/text";
import { levelOf } from "../sim/harbour";
import { depotHere } from "../sim/holdings";
import { type Offered, offerHere, roomOn, specOf, takenOn } from "../sim/queue";
import type { Command, Game, Item } from "../sim/state";
import { bringsOf } from "./harbour";
import { type Queued, queueOf } from "./queue";
import { doingWords, fittingDoes, haveWords, waits } from "./ships";
import { whyNot } from "./trial";

/**
 * The workshop's one screen in words (T-W06, D-078): what can be queued here, under its tabs, and
 * the queue beside them. Nothing here changes the game.
 */

/** One thing that could be queued here: a line under one of the tabs. */
export interface Line {
  /** What it is among the lines of its tab: a recipe, a hull, a drive, or `level-` and the level of home's. */
  id: string;
  name: string;
  /** What it is, and what it makes or does. */
  about: string;
  /** For a fitting, how many there are already. Empty for anything else. */
  have: string;
  /** What else is worth knowing first: what a level of home's brings, that a fitting would wait, that a hull comes under sail, or that an engine takes a yard. */
  notes: string[];
  needs: Partial<Goods>;
  days: number;
  spaces: number;
  /** The level that opens it, where the player hasn't reached it. Nothing else bars it then. */
  locked: number | null;
  /** Why it can't be queued now, or null if it can. */
  bar: string | null;
  /** The order that puts one on the queue. */
  order: Queues;
}

/** The orders that put something on a queue. */
type Queues = Extract<Command, { type: "craft" | "build-ship" | "refit" | "improve" }>;

/** A tab, with its lines: what the player's level can make first, then the next level's, locked. */
export interface Shelf {
  id: Category;
  name: string;
  lines: Line[];
}

/** The order that queues an item. A refusal is said in the words that go with that order. */
function orderFor(item: Item): Queues {
  if ("recipe" in item) return { type: "craft", recipe: item.recipe };
  if ("drive" in item) return { type: "refit", drive: item.drive };
  return "hull" in item ? { type: "build-ship", hull: item.hull } : { type: "improve" };
}

/** What an item is called, what it is, and whatever else there is to say of it. */
function wordsFor(game: Game, item: Item): Pick<Line, "id" | "name" | "about" | "have" | "notes"> {
  if ("recipe" in item) {
    const { name, about, makes }: Recipe = RECIPES[item.recipe];
    if ("good" in makes) {
      const does = PORT.makes(makes.amount, GOODS[makes.good].name);
      return { id: item.recipe, name, about: `${about} ${does}`, have: "", notes: [] };
    }
    const does = doingWords(fittingDoes(makes.gear, game.ship.kind));
    const wait = waits(game, makes.gear);
    return {
      id: item.recipe,
      name,
      about: [about, does].filter(Boolean).join(" "),
      have: haveWords(game, makes.gear),
      notes: wait ? [wait] : [],
    };
  }
  if ("hull" in item) {
    const { name, about } = HULLS[item.hull];
    return {
      id: item.hull,
      name,
      about: `${WANTED[item.hull]} ${about}`,
      have: "",
      notes: [REFIT.asBuilt],
    };
  }
  if ("drive" in item) {
    const { name, about } = DRIVES[item.drive];
    const { yard, part }: Refit = REFITS[item.drive];
    const notes = [
      ...(yard ? [REFIT.yard] : []),
      ...(part ? [REFIT.part(FITTINGS[part].name)] : []),
    ];
    return { id: item.drive, name: QUEUE_WORDS.refit(name), about, have: "", notes };
  }
  const next = HARBOUR_LEVELS[item.level - 1];
  if (!next) throw new Error(`no harbour level ${item.level}`);
  const brings = bringsOf(levelOf(game), next);
  return {
    id: `level-${item.level}`,
    name: next.name,
    about: next.about,
    have: "",
    notes: brings ? [brings] : [],
  };
}

function lineOf(game: Game, { item, level, spaces, bar }: Offered, locked: boolean): Line {
  const { needs, days } = specOf(item);
  return {
    ...wordsFor(game, item),
    needs,
    days,
    spaces,
    locked: locked ? level : null,
    bar: locked || bar === null ? null : whyNot(orderFor(item).type, bar),
    order: orderFor(item),
  };
}

/**
 * The tabs of the workshop at the place the ship is at, in order. A kind of recipe has a tab when
 * there is anything under it. Boats have one wherever hulls are built, and home has its own, even
 * with nothing to list at the player's level. None away from any queue.
 */
export function shelvesHere(game: Game): Shelf[] {
  const [depot, offer] = [depotHere(game), offerHere(game)];
  if (!depot || !offer) return [];
  const always: Partial<Record<Category, boolean>> = {
    boats: depot.harbour,
    home: depot.holding === null,
  };
  return CATEGORIES.map((id) => ({
    id,
    name: QUEUE_WORDS.categories[id],
    lines: [
      ...offer.can[id].map((o) => lineOf(game, o, false)),
      ...offer.next[id].map((o) => lineOf(game, o, true)),
    ],
  })).filter(({ id, lines }) => lines.length > 0 || always[id]);
}

/** Something on the queue here, with the room it takes and where it could be moved to. */
export interface Row extends Queued {
  spaces: number;
  /** Made, and still not in the ship it is for, so that it can be taken to bits for what it cost. */
  spare: boolean;
  /** The place in the queue it would take if moved up or down. Null if it can't be. */
  up: number | null;
  down: number | null;
}

export interface Bench {
  /** How much of the queue is taken, in words, and as a share of it. */
  room: string;
  share: number;
  /** What is being worked on, what waits behind that, and what is made and still there. */
  hand: Row[];
  waiting: Row[];
  made: Row[];
}

/** The queue of the place the ship is at, as the workshop shows it. Null away from any. */
export function benchHere(game: Game): Bench | null {
  const depot = depotHere(game);
  if (!depot) return null;
  const items = queueOf(game, depot);
  const waiting = items.filter((item) => item.state === "waiting");
  const rows = items.map((item): Row => {
    const at = waiting.indexOf(item);
    return {
      ...item,
      spaces: specOf(depot.jobs[item.which] as Item).spaces,
      spare: item.state === "made" && "drive" in (depot.jobs[item.which] as Item),
      up: waiting[at - 1]?.which ?? null,
      // Whatever isn't waiting is at -1, and the one after that is the first.
      down: at < 0 ? null : (waiting[at + 1]?.which ?? null),
    };
  });
  const [taken, room] = [takenOn(depot.jobs), roomOn(game)];
  return {
    room: QUEUE_WORDS.room(taken, room),
    share: taken / room,
    hand: rows.filter((row) => row.state === "hand"),
    waiting: rows.filter((row) => row.state === "waiting"),
    made: rows.filter((row) => row.state === "made"),
  };
}

/** Whether there is a page for all this here: a workshop to make things in, or a slip to build on. */
export const hasWorkshop = (game: Game): boolean => {
  const depot = depotHere(game);
  return depot !== null && (depot.workshop || depot.harbour);
};
