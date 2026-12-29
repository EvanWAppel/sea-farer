import type { Good } from "./goods";

/**
 * What drives a ship (PRD §6, D-072, D-073). Any hull takes any of them, one at a time. "Power" is
 * already a word for a faction here, so these are drives. Numbers are *start values*.
 */
export const DRIVE_IDS = ["sail", "steam", "solar", "diesel", "nuclear"] as const;
export type DriveId = (typeof DRIVE_IDS)[number];

/** The ones a new game can begin with, and wash up in again after losing a ship. */
export const STARTERS = ["sail", "steam", "solar"] as const satisfies readonly DriveId[];
export type StarterId = (typeof STARTERS)[number];

/** One kind of fuel. It is burned straight out of the hold, a unit at a time. */
export interface Fuel {
  good: Good;
  /** How far a unit of it goes, next to one of the first kind. */
  worth: number;
}

export interface Drive {
  name: string;
  /**
   * The share of a hull's top speed it keeps up, whatever the wind does. Everything that slows a
   * ship under sail slows it as well. Null for what goes by the wind.
   */
  pace: number | null;
  /** What it burns, in the order it is used, or null if it burns nothing. */
  burns: { lasts: number; fuels: readonly Fuel[] } | null;
  /** What it is mended with in port. */
  mends: "canvas" | "metal";
}

/** *Start values*, for the bot and the playtests to correct. */
export const DRIVES = {
  sail: { name: "Sail", pace: null, burns: null, mends: "canvas" },
  steam: {
    name: "Steam",
    pace: 0.72,
    burns: {
      lasts: 40,
      fuels: [
        { good: "coal", worth: 1 },
        { good: "timber", worth: 0.5 },
      ],
    },
    mends: "metal",
  },
  solar: { name: "Solar", pace: 0.66, burns: null, mends: "metal" },
  diesel: {
    name: "Diesel",
    pace: 0.88,
    burns: { lasts: 70, fuels: [{ good: "oil", worth: 1 }] },
    mends: "metal",
  },
  nuclear: { name: "Nuclear", pace: 1, burns: null, mends: "metal" },
} as const satisfies Record<DriveId, Drive>;

/** Drives in general. `lasts` above is how many seconds a unit goes at full ahead, in a skiff. */
export const DRIVING = {
  /** Share of top speed the crew can row, when there is nothing left to go by. */
  rowed: 0.15,
  /** So many seconds of fuel left, at full ahead, is worth a warning. */
  low: 60,
} as const;

/** The battery of a solar ship. */
export const BATTERY = {
  /** Seconds it lasts from full, at full ahead with no light at all: about five hours. */
  lasts: 50,
  /** How much faster than that the brightest light fills it. */
  fills: 1.7,
  /** Below this share it can't give all it should, and she slows. Worth a warning, too. */
  weak: 0.2,
  /** The least it gives before it is quite empty, as a share, so that it does get there. */
  dregs: 0.25,
} as const;
