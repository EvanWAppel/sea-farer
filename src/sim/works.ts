import { CONTEST } from "../content/hub";
import { ahead, facingTo, type Hex, hexDistance, hexesWithin, hexKey, onMap } from "./hex";
import type { Battle, Fighter, Works } from "./state";

/** The machine, as something in the middle of a fight (M8). */

/** The machine, and what it takes up. Nobody can be where it is, so to a ship it is land. */
export function worksAt(at: Hex, ships: number): { land: Hex[]; works: Works } {
  const needs = CONTEST.needs[ships - 1];
  if (needs === undefined) throw new Error(`${ships} ships are too many to go down`);
  return { land: hexesWithin(CONTEST.size), works: { at, done: 0, needs } };
}

/** How many hexes there are between a place and the machine's side: 0 is next to it. */
export const awayFrom = (works: Works, at: Hex): number =>
  hexDistance(works.at, at) - CONTEST.size - 1;

/** Whether this hex is part of the machine, rather than of any land. */
export const isWorks = ({ works }: Pick<Battle, "works">, at: Hex): boolean =>
  works !== undefined && awayFrom(works, at) < 0;

/** Whether a ship here could work on the machine. */
export const canTend = (works: Works, { side, at }: Pick<Fighter, "side" | "at">): boolean =>
  side === "you" && awayFrom(works, at) === 0;

/** Rounds until it next moves everybody along: 0 is at the end of this one. Null if there is no machine. */
export function nextPush({ works, round }: Pick<Battle, "works" | "round">): number | null {
  const { pushes } = CONTEST;
  return works ? (pushes - (round % pushes)) % pushes : null;
}

export interface Push {
  who: number;
  from: Hex;
  to: Hex;
}

/** Who it would move if it did so now, and where to: one hex straight away from it, if there is room. */
export function pushesNow({
  works,
  land,
  fighters,
}: Pick<Battle, "works" | "land" | "fighters">): Push[] {
  if (!works) return [];
  const afloat = fighters.flatMap(({ at, out }, who) =>
    out === "fled" || out === "sunk" ? [] : [{ who, at }],
  );
  const far = ({ at }: { at: Hex }) => hexDistance(works.at, at);
  const taken = new Set([...land, ...afloat.map((f) => f.at)].map(hexKey));
  const pushes: Push[] = [];
  // Those farthest off go first, so they are out of the way of the ones behind.
  for (const { who, at: from } of afloat.sort((a, b) => far(b) - far(a) || a.who - b.who)) {
    const to = ahead(from, facingTo(works.at, from));
    if (!onMap(to) || taken.has(hexKey(to))) continue;
    taken.delete(hexKey(from));
    taken.add(hexKey(to));
    pushes.push({ who, from, to });
  }
  return pushes;
}
