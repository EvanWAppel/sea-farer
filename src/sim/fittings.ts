import { FITTED, FITTINGS, type Fitting } from "../content/fittings";
import type { Gear } from "../content/goods";
import { HULL_IDS, HULLS, type HullId, type Slot } from "../content/hulls";
import { type Effects, NO_EFFECTS } from "../content/trades";
import type { Ship } from "./sailing";

/** A ship as far as its fittings go. One that doesn't say what drives it is under sail. */
type Fitted = Pick<Ship, "kind"> & Partial<Pick<Ship, "drive">> & { gear: readonly Gear[] };

export const fittingOf = (id: Gear): Fitting => FITTINGS[id];

/** How many of these the ship has. */
export const countOf = (ship: { gear: readonly Gear[] }, id: Gear): number =>
  ship.gear.filter((g) => g === id).length;

/** Slots of a kind it has in all. Without a mast there is nowhere to put a sail. */
export const slotsIn = ({ kind, drive = "sail" }: Omit<Fitted, "gear">, slot: Slot): number =>
  slot === "sails" && drive !== "sail" ? 0 : HULLS[kind].slots[slot];

/** Slots of a kind still free. */
export const freeSlots = (ship: Fitted, slot: Slot): number =>
  slotsIn(ship, slot) - ship.gear.filter((g) => fittingOf(g).slot === slot).length;

/** Why a ship can't take another of these, or null if it can. */
export type FitBar = "part" | "no-sails" | "fitted" | "too-small" | "no-slot";

export function barToFit(ship: Fitted, id: Gear): FitBar | null {
  const { slot, least, part, most = 1 } = fittingOf(id);
  if (part) return "part";
  if (slotsIn(ship, slot) < HULLS[ship.kind].slots[slot]) return "no-sails";
  if (countOf(ship, id) >= most) return "fitted";
  if (least && HULL_IDS.indexOf(ship.kind) < HULL_IDS.indexOf(least)) return "too-small";
  return freeSlots(ship, slot) > 0 ? null : "no-slot";
}

/** The weight a hull with these fittings can carry, before anything strange. */
export function roomIn({ kind, gear }: Fitted): number {
  const { hold } = HULLS[kind];
  let room = hold;
  for (const id of gear) {
    const { room: more } = fittingOf(id);
    if (more) room += Math.max(FITTED.room, Math.round(hold * more));
  }
  return room;
}

/** The most hands there are berths for. */
export function mostHands({ kind, gear }: Fitted): number {
  const berths = gear.reduce((sum, id) => sum + (fittingOf(id).berths ?? 0), 1);
  return Math.floor(HULLS[kind].maxHands * berths);
}

/** The night round can return one named hand to a full crew. Hiring still needs a berth. */
export function recordedHands(ship: Ship) {
  const crew = ship.logbook?.crew;
  return mostHands(ship) + Number(Array.isArray(crew) && crew.length === ship.hands);
}

/** The most any ship of this hull could carry, however it is fitted. */
export const mostRoom = (kind: HullId): number => {
  const gear = Array.from({ length: HULLS[kind].slots.hold }, (): Gear => "hold");
  return roomIn({ kind, gear });
};

/** Those of the effects that are added up rather than multiplied. */
export const ADDED: ReadonlySet<string> = new Set([
  "hold",
  "noSail",
  "thrust",
  "mends",
] satisfies (keyof Effects)[]);

/** Several sets of effects as one. */
export function combine(sets: readonly Partial<Effects>[]): Effects {
  const total = { ...NO_EFFECTS };
  for (const set of sets)
    for (const key in set) {
      const k = key as keyof Effects;
      const value = set[k] as number;
      total[k] = ADDED.has(k) ? total[k] + value : total[k] * value;
    }
  return total;
}

/** What each fitting aboard does. */
export const fittedEffects = (ship: { gear: readonly Gear[] }): Partial<Effects>[] =>
  ship.gear.flatMap((id) => fittingOf(id).effects ?? []);
