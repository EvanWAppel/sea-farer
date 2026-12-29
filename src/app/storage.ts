import { planetNamed } from "../content/planet";
import { PLACES } from "../content/tuning";
import { dayOf, type Game } from "../sim/game";
import { regionsHeld } from "../sim/hub";
import { parseSave, SaveError, writeSave } from "../sim/save";

/** One of the places the browser keeps a game in, counted from 1. */
export type Place = number;
export const ALL_PLACES: readonly Place[] = Array.from({ length: PLACES }, (_, i) => i + 1);

/**
 * The first place has the names from when there was only one, so nothing had to be moved, and a tab
 * still running that version of the page shares it properly: same game, same claim.
 */
const named = (what: "save" | "owner", place: Place) =>
  place === 1 ? `sea-farer:${what}` : `sea-farer:${what}:${place}`;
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

function read(text: string | null): Found {
  if (text === null) return { is: "empty" };
  let game: Game;
  try {
    game = parseSave(text);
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
const known = new Map<Place, { text: string | null; found: Found }>();

export function lookAt(place: Place): Found {
  const text = localStorage.getItem(named("save", place));
  const before = known.get(place);
  if (before && before.text === text) return before.found;
  const found = read(text);
  known.set(place, { text, found });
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

/** The game in a place. Throws SaveError if it won't open. */
export function openPlace(place: Place): Game {
  return parseSave(textIn(place));
}

/** Just what is kept there, whether or not it makes sense. */
function textIn(place: Place): string {
  const text = localStorage.getItem(named("save", place));
  if (text === null) throw new Error(`there is nothing in place ${place}`);
  return text;
}

/** Throws if the browser refuses, for example when storage is full. */
export function copyPlace(from: Place, to: Place): void {
  if (lookAt(to).is !== "empty") throw new Error(`place ${to} is taken`);
  localStorage.setItem(named("save", to), textIn(from));
}

/** The claim goes first, or a tab that is playing it could put it back in between. */
export function emptyPlace(place: Place): void {
  localStorage.removeItem(named("owner", place));
  localStorage.removeItem(named("save", place));
}

/** Whether a game was saved, and if not, what another tab has done with its place. */
export type Kept = "saved" | "elsewhere" | "replaced" | "deleted";

/**
 * Saves the game being played in this tab, for as long as no other tab has done anything else with
 * its place. Without a place, as when storage is blocked, it always refuses.
 */
export class Keeper {
  /** The proof that this tab is the one that may save there. */
  private owner: string | null = null;
  private readonly was: string | null;

  constructor(readonly place: Place | null) {
    this.was = place === null ? null : localStorage.getItem(named("save", place));
  }

  /** Throws if the browser refuses, for example when storage is full or switched off. */
  keep(game: Game): Kept {
    const { place } = this;
    if (place === null) throw new Error("there was nowhere to save when this game began");
    if (this.owner === null) {
      // It can be refused the first time, and somebody else can have been here since.
      if (localStorage.getItem(named("save", place)) !== this.was) return this.lost(place, game);
      this.owner = claim(place);
    }
    if (localStorage.getItem(named("owner", place)) !== this.owner) return this.lost(place, game);
    localStorage.setItem(named("save", place), writeSave(game, Date.now()));
    remember(place);
    return "saved";
  }

  private lost(place: Place, game: Game): Kept {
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
function claim(place: Place): string {
  const owner = String(Math.random());
  localStorage.setItem(named("owner", place), owner);
  return owner;
}

/** Be told when another tab changes what is in a place, or in any of them. Returns how to stop. */
export function onMoved(tell: () => void, place?: Place): () => void {
  const saves = (place === undefined ? ALL_PLACES : [place]).map((p) => named("save", p));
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
  download(writeSave(game), fileName(aboutOf(game)));
}

/** Give the player what is kept in a place, as it is. */
export function downloadPlace(place: Place): void {
  const found = lookAt(place);
  const name = found.is === "game" ? fileName(found.about) : `sea-farer-place-${place}`;
  download(textIn(place), name);
}

const fileName = ({ planet, called, day }: Pick<About, "planet" | "called" | "day">) =>
  `sea-farer-${[planet, called].map((name) => name.replace(/[^\w-]+/g, "-")).join("-")}-day-${day}`;

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
