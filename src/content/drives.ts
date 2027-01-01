import type { Gear, Good, Goods } from "./goods";

/**
 * What drives a ship (PRD §6, D-072, D-073). Any hull takes any of them, one at a time. "Power" is
 * already a word for a faction here, so these are drives. Numbers are *start values*.
 */
export const REFIT_IDS = ["sail", "steam", "solar", "diesel", "nuclear"] as const;
export const DRIVE_IDS = [...REFIT_IDS, "horse"] as const;
export type DriveId = (typeof DRIVE_IDS)[number];

export const DRIVE_DISTANCE = {
  sail: 0,
  horse: 1,
  steam: 1,
  solar: 2,
  diesel: 1,
  nuclear: 1,
} as const;
/** Starting drives in older games and simulations. */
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
  /** What it is to have one. Said on the title page and wherever one can be put in, so plain first. */
  about: string;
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
  sail: {
    name: "Sail",
    about:
      "Costs nothing to run. The wind’s always behind you in the Reasonable Sea. Elsewhere you’re slow across it and useless straight into it.",
    pace: null,
    burns: null,
    mends: "canvas",
  },
  horse: {
    name: "Horse paddles",
    about:
      "Horses on a treadmill turn the paddles. They eat provisions and stop in a storm. When the food's gone, the crew gets on the treadmill instead.",
    pace: 0.7,
    burns: { lasts: 60, fuels: [{ good: "provisions", worth: 1 }] },
    mends: "metal",
  },
  steam: {
    name: "Steam",
    about:
      "The same speed whichever way the wind blows. Burns coal, bitumen or timber, which goes half as far.",
    pace: 0.72,
    burns: {
      lasts: 40,
      fuels: [
        { good: "coal", worth: 1 },
        { good: "bitumen", worth: 1 },
        { good: "timber", worth: 0.5 },
      ],
    },
    mends: "metal",
  },
  solar: {
    name: "Solar",
    about:
      "Burns nothing, and runs all day whichever way the wind blows. After dark the battery lasts about five hours.",
    pace: 0.6,
    burns: null,
    mends: "metal",
  },
  diesel: {
    name: "Diesel",
    about:
      "Faster than steam, by day and by night. Burns oil, which only ports in harder waters sell.",
    pace: 0.88,
    burns: { lasts: 70, fuels: [{ good: "oil", worth: 1 }] },
    mends: "metal",
  },
  nuclear: {
    name: "Nuclear",
    about: "Full speed, always, and nothing to feed it. Nobody aboard will say what is in the box.",
    pace: 1,
    burns: null,
    mends: "metal",
  },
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

/** Putting one in a ship that has another, in a harbour of the player's. It goes on the queue. */
export interface Refit {
  needs: Partial<Goods>;
  days: number;
  level: number;
  spaces: number;
  /** Whether it takes a shipyard. */
  yard: boolean;
  /** Something that has to be in the locker first, and comes back if this is ever taken out. */
  part: Gear | null;
}

/** *Start values.* What it was driven by before is worth nothing to anybody. */
export const REFITS = {
  // Sold ready to fit only at Boroo. No harbour job.
  horse: { needs: {}, days: 0, level: 1, spaces: 0, yard: false, part: null },
  sail: { needs: { canvas: 6, planks: 4 }, days: 1, level: 1, spaces: 2, yard: false, part: null },
  steam: {
    needs: { metal: 6, planks: 4 },
    days: 1.5,
    level: 2,
    spaces: 3,
    yard: false,
    part: null,
  },
  solar: {
    needs: { metal: 5, salvage: 2, glow: 2 },
    days: 1.5,
    level: 3,
    spaces: 3,
    yard: false,
    part: null,
  },
  diesel: {
    needs: { metal: 16, salvage: 4 },
    days: 2.5,
    level: 5,
    spaces: 4,
    yard: true,
    part: null,
  },
  nuclear: {
    needs: { metal: 24, salvage: 8, glow: 6 },
    days: 4,
    level: 8,
    spaces: 6,
    yard: true,
    part: "core",
  },
} as const satisfies Record<DriveId, Refit>;
