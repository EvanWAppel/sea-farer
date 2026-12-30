import { planetNamed } from "../content/planet";
import { TEST_WORDS } from "../content/test-games";
import { PLACES } from "../content/tuning";
import { dayOf, type Game } from "../sim/game";
import { regionsHeld } from "../sim/hub";
import { parseSave, SaveError, writeSave } from "../sim/save";

import { forSaving } from "./edition";

/** One of the places the browser keeps a game in, counted from 1. */
export type Place = number;
export const ALL_PLACES: readonly Place[] = Array.from({ length: PLACES }, (_, i) => i + 1);

/**
 * Where the one test game is kept (D-080): apart from every place, so that trying something out
 * can't cost anybody a real game, and a real game is never saved over it.
 */
export const TEST_PLACE = "test";
/** Anywhere a game is kept: one of the places, or where the test game is. */
export type Slot = Place | typeof TEST_PLACE;

/**
 * The first place has the names from when there was only one, so nothing had to be moved, and a tab
 * still running that version of the page shares it properly: same game, same claim.
 */
export const named = (what: "save" | "owner", slot: Slot) =>
  slot === TEST_PLACE
    ? `sea-farer:test:${what}`
    : slot === 1
      ? `sea-farer:${what}`
      : `sea-farer:${what}:${slot}`;
/** The place that was played last. */
const LAST = "sea-farer:last";

/** What the title page says about a game. */
export interface About {
  /** What no two games on one planet have in common. It isn't for showing: `planet` is. */
  seed: string;
  planet: string;
  day: number;
  regions: number;
  /** Held, other than home. */
  islands: number;
  hull: Game["ship"]["kind"];
  called: string;
  settled: boolean;
  /** When, by the browser's clock. Null if it was saved before anybody wrote that down. */
  played: number | null;
}

export type Found =
  | { is: "empty" }
  | { is: "game"; about: About }
  /** Damaged, or from a newer version of the page. */
  | { is: "bad"; why: string };

/** Read off the front of a save, where `writeSave` puts it, without reading all of it again. */
function playedIn(text: string): number | null {
  const at = Number(/^\{"app":"[^"]*","version":\d+,"played":(\d{1,15}),/.exec(text)?.[1]);
  return Number.isNaN(at) ? null : at;
}

/** What is kept there opens only as the kind of game that belongs there. */
function read(text: string | null, slot: Slot): Found {
  if (text === null) return { is: "empty" };
  let game: Game;
  try {
    game = parseSave(text, slot === TEST_PLACE);
  } catch (error) {
    // Whatever is wrong with this one, the others must still be there to play.
    console.warn("a saved game won't open", error);
    return { is: "bad", why: error instanceof SaveError ? error.message : `It broke: ${error}.` };
  }
  return { is: "game", about: { ...aboutOf(game), played: playedIn(text) } };
}

/** The same for a game that is already open. */
export const aboutOf = (game: Game): Omit<About, "played"> => ({
  seed: game.seed,
  planet: planetNamed(game.seed),
  day: dayOf(game),
  regions: regionsHeld(game),
  islands: game.holdings.length,
  hull: game.ship.kind,
  called: game.called,
  settled: game.hub.answer !== null,
});

/** What was found where, and in what. A save takes a while to read, and most of them never change. */
const known = new Map<Slot, { text: string | null; found: Found }>();

export function lookAt(slot: Slot): Found {
  const text = localStorage.getItem(named("save", slot));
  const before = known.get(slot);
  if (before && before.text === text) return before.found;
  const found = read(text, slot);
  known.set(slot, { text, found });
  return found;
}

export const firstEmpty = (): Place | null =>
  ALL_PLACES.find((place) => lookAt(place).is === "empty") ?? null;

/** The game to go on with: the last one played, or of those that open, the latest. */
export function lastPlayed(): Place | null {
  const last = Number(localStorage.getItem(LAST));
  const games = ALL_PLACES.flatMap((place) => {
    const found = lookAt(place);
    return found.is === "game" ? [{ place, played: found.about.played ?? 0 }] : [];
  });
  if (games.some(({ place }) => place === last)) return last;
  return games.sort((a, b) => b.played - a.played)[0]?.place ?? null;
}

/** The game kept somewhere. Throws SaveError if it won't open, or isn't the kind that belongs there. */
export function openPlace(slot: Slot): Game {
  return parseSave(textIn(slot), slot === TEST_PLACE);
}

/** Just what is kept there, whether or not it makes sense. */
function textIn(slot: Slot): string {
  const text = localStorage.getItem(named("save", slot));
  if (text === null) throw new Error(`there is nothing in place ${slot}`);
  return text;
}

/** Throws if the browser refuses, for example when storage is full. */
export function copyPlace(from: Place, to: Place): void {
  if (lookAt(to).is !== "empty") throw new Error(`place ${to} is taken`);
  localStorage.setItem(named("save", to), textIn(from));
}

/** The claim goes first, or a tab that is playing it could put it back in between. */
export function emptyPlace(slot: Slot): void {
  localStorage.removeItem(named("owner", slot));
  localStorage.removeItem(named("save", slot));
}

/** Whether a game was saved, and if not, what another tab has done with its place. */
export type Kept = "saved" | "elsewhere" | "replaced" | "deleted";

/**
 * Saves the game being played in this tab, for as long as no other tab has done anything else with
 * its place. Without a place, as when storage is blocked, it always refuses. A test game is saved
 * where the test game is kept and nowhere else, and nothing else is saved there.
 */
export class Keeper {
  /** The proof that this tab is the one that may save there. */
  private owner: string | null = null;
  private readonly was: string | null;

  constructor(readonly place: Slot | null) {
    this.was = place === null ? null : localStorage.getItem(named("save", place));
  }

  /** Read only the header here. Earlier v18 autosaves were all made in dev. */
  get fromDev(): boolean {
    if (!this.was) return false;
    const header = this.was.slice(0, this.was.indexOf(',"game":'));
    return (
      header.includes('"edition":"dev"') ||
      (header.includes('"version":18,') && !header.includes('"edition":'))
    );
  }

  /** Throws if the browser refuses, for example when storage is full or switched off. */
  keep(game: Game): Kept {
    const { place } = this;
    if (place === null) throw new Error("there was nowhere to save when this game began");
    if (game.testing !== (place === TEST_PLACE))
      throw new Error(
        game.testing
          ? `a test game can't be saved in place ${place}`
          : "only a test game is saved where the test game is kept",
      );
    if (this.owner === null) {
      // It can be refused the first time, and somebody else can have been here since.
      if (localStorage.getItem(named("save", place)) !== this.was) return this.lost(place, game);
      this.owner = claim(place);
    }
    if (localStorage.getItem(named("owner", place)) !== this.owner) return this.lost(place, game);
    localStorage.setItem(
      named("save", place),
      writeSave(forSaving(game), Date.now(), import.meta.env.DEV ? "dev" : "stable"),
    );
    // The game to go on with is the last real one, whatever has been tried out since.
    if (place !== TEST_PLACE) remember(place);
    return "saved";
  }

  private lost(place: Slot, game: Game): Kept {
    const now = lookAt(place);
    if (now.is === "empty") return "deleted";
    return now.is === "game" && now.about.seed !== game.seed ? "replaced" : "elsewhere";
  }
}

/** The game is safe by now. Without this, the title page only has to go by the times instead. */
function remember(place: Place): void {
  try {
    localStorage.setItem(LAST, String(place));
  } catch (error) {
    console.warn("no room to note which game was played last", error);
  }
}

/** Make this tab the one that may save there. Returns its proof. */
function claim(slot: Slot): string {
  const owner = String(Math.random());
  localStorage.setItem(named("owner", slot), owner);
  return owner;
}

/**
 * Be told when another tab changes what is kept somewhere, or anywhere at all, the test game
 * included. Returns how to stop.
 */
export function onMoved(tell: () => void, slot?: Slot): () => void {
  const all: readonly Slot[] = [...ALL_PLACES, TEST_PLACE];
  const saves = (slot === undefined ? all : [slot]).map((s) => named("save", s));
  const heard = ({ key }: StorageEvent) => {
    if (key === null || saves.includes(key)) tell();
  };
  window.addEventListener("storage", heard);
  return () => window.removeEventListener("storage", heard);
}

/** Whether the browser refused because there is no room, rather than for any other reason. */
export const isFull = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "QuotaExceededError";

export function downloadSave(game: Game): void {
  download(writeSave(forSaving(game)), fileName(aboutOf(game), game.testing));
}

/** Give the player what is kept in a place, as it is. */
export function downloadPlace(place: Place): void {
  const found = lookAt(place);
  const name = found.is === "game" ? fileName(found.about) : `sea-farer-place-${place}`;
  download(textIn(place), name);
}

/** By planet and ship, as nearly every game is on the same planet. A test game's says that it is one. */
const fileName = (
  { planet, called, day }: Pick<About, "planet" | "called" | "day">,
  testing = false,
): string => {
  const names = [planet, called].map((name) => name.replace(/[^\w-]+/g, "-")).join("-");
  return `sea-farer-${testing ? TEST_WORDS.fileMark : ""}${names}-day-${day}`;
};

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
