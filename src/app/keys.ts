/**
 * Keys that have been moved. The rest of the game goes on knowing a key by where it is to begin with:
 * "KeyE" means the anchor, wherever the player has put the anchor. `standsFor` turns the key that was
 * pressed into that one, and `written` turns the name of that one into the name of the key to press.
 *
 * What is kept is which key has gone where, and a key is only ever moved by changing places. So no two
 * things can share one, and nothing can be left without.
 */

import { ANSWER_KEYS } from "../content/settings-words";

/** At sea and on everything opened over it, or in a fight. A key can mean something else in each. */
export type KeySet = "sea" | "fight";
export const KEY_SETS: readonly KeySet[] = ["sea", "fight"];

/** For each key that isn't where it was, by its code: the code of the key that does its work now. */
export type Moved = Readonly<Record<string, string>>;
export type MovedKeys = Readonly<Record<KeySet, Moved>>;
export const NONE_MOVED: MovedKeys = { sea: {}, fight: {} };

/** What is printed on each key by the browser's account, by its code. */
export type Layout = ReadonlyMap<string, string>;

const rowOf = (codes: string, names: string): [string, string][] =>
  codes.split(" ").map((code, i) => [code, names.charAt(i)]);

/** Every key that something can be put on, and what a US keyboard has on it. */
const PLACES = new Map<string, string>([
  ...[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((c): [string, string] => [`Key${c}`, c]),
  ...[..."0123456789"].map((c): [string, string] => [`Digit${c}`, c]),
  ...rowOf("Equal Minus Comma Period Slash Semicolon Quote", "+−,./;'"),
  ...rowOf("BracketLeft BracketRight Backslash Backquote", "[]\\`"),
]);
/** The same the other way round, for names written in the words. */
const CODES = new Map([...PLACES].map(([code, name]) => [name, code]));

export const canMove = (code: string): boolean => PLACES.has(code);

/** These do the same everywhere, on every page there is, so they stay where they are. */
const FIXED = /^(Escape|Enter|NumpadEnter|Space|Tab|Arrow(Left|Right|Up|Down))$/;
export const isFixed = (code: string): boolean => FIXED.test(code);

/** The key that does the work of this one now. */
export const placeOf = (moved: Moved, code: string): string => moved[code] ?? code;

/** The key whose work this one does now. */
export const standsFor = (moved: Moved, pressed: string): string =>
  Object.keys(moved).find((code) => moved[code] === pressed) ?? pressed;

/** Cards and conversations count only the answers on this page. */
export function answerIndex(code: string, count: number): number {
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
  return digit ? ANSWER_KEYS.slice(0, count).indexOf(digit) : -1;
}

/** The two keys that zoom, and the two on the number pad, which stay where they are. */
const ZOOMS: Readonly<Record<string, 1 | -1>> = {
  Equal: 1,
  Minus: -1,
  NumpadAdd: 1,
  NumpadSubtract: -1,
};
/** What those type, on a keyboard that has plus and minus somewhere else. */
const TYPED: Readonly<Record<string, "Equal" | "Minus">> = {
  "+": "Equal",
  "=": "Equal",
  "-": "Minus",
  _: "Minus",
};

/**
 * Which way a key zooms: 1 in, -1 out, 0 if it doesn't. By the key it is, wherever the zoom has been
 * put. Failing that by what it types, but only while neither that key nor the zoom has been moved:
 * a zoom that is moved is on one key, and not on its old one as well.
 */
export function zoomKey(moved: Moved, pressed: string, types: string): 1 | -1 | 0 {
  const code = standsFor(moved, pressed);
  const byPlace = ZOOMS[code];
  if (byPlace) return byPlace;
  const usual = TYPED[types];
  if (!usual || code !== pressed || placeOf(moved, usual) !== usual) return 0;
  return ZOOMS[usual] as 1 | -1;
}

/** Put the work of one key on another, whose own work goes where the first one's was. */
export function swap(moved: Moved, code: string, to: string): Moved {
  if (!canMove(code) || !canMove(to)) throw new Error(`${code} can't go on ${to}`);
  const next = { ...moved, [code]: to, [standsFor(moved, to)]: placeOf(moved, code) };
  return Object.fromEntries(Object.entries(next).filter(([from, at]) => from !== at));
}

/** Whether something that was stored is keys that have only changed places. */
export function isMoved(stored: unknown): stored is MovedKeys {
  if (typeof stored !== "object" || stored === null) return false;
  return KEY_SETS.every((set) => {
    const moved = (stored as Record<string, unknown>)[set];
    if (typeof moved !== "object" || moved === null) return false;
    const [from, to] = [Object.keys(moved), Object.values(moved)];
    return from.every(canMove) && [...from].sort().join() === to.map(String).sort().join();
  });
}

/** What is printed on a key: by the browser's account, or as in the US. */
export function printed(code: string, layout: Layout | null = null): string {
  const usual = PLACES.get(code);
  if (usual === undefined) throw new Error(`${code} has no name`);
  const says = layout?.get(code);
  // Every keyboard has its digits on that row, whatever comes first on it.
  if (!says || code.startsWith("Digit")) return usual;
  if (says === "=") return "+";
  if (says === "-") return "−";
  const large = says.toUpperCase();
  return large.length === says.length ? large : says;
}

/**
 * Keys as they are written in the words, "E", "W / S" or "1 Esc", as they are to be shown. What can't
 * be moved is the same as ever.
 */
export function written(keys: string, moved: Moved, layout: Layout | null = null): string {
  return keys
    .split(" ")
    .map((name) => {
      const code = CODES.get(name);
      // Between two keys it is a stroke, and not a key.
      return code === undefined || name === "/" ? name : printed(placeOf(moved, code), layout);
    })
    .join(" ");
}

/** Names in brackets with nothing else in there: "Captains (K)", "sail (W / S)". */
const IN_BRACKETS = /\(([A-Z\d](?: \/ [A-Z\d])*)\)/g;

/** A sentence that names keys, in brackets, as it is to be shown. */
export const withKeys = (text: string, moved: Moved, layout: Layout | null = null): string =>
  text.replace(IN_BRACKETS, (_, keys: string) => `(${written(keys, moved, layout)})`);

const SPOKEN: Record<string, string> = { Esc: "Escape", "+": "Plus", "−": "-" };

/** The same for `aria-keyshortcuts`, which has names of its own for a few. */
export const shortcuts = (keys: string, moved: Moved, layout: Layout | null = null): string =>
  written(keys, moved, layout)
    .split(" ")
    .filter((name) => name !== "/")
    .map((name) => SPOKEN[name] ?? name)
    .join(" ");
