/** Cards with a few lines and a choice: what is said at landmarks now, and events later. Drafts. */
import type { Goods } from "./goods";
import type { PowerId } from "./powers";
import type { TradeId } from "./trades";

/** What a choice does. Everything is optional, and minus is a loss. A loss never costs the last of anything. */
export interface Outcome {
  goods?: Partial<Goods>;
  coin?: number;
  hull?: number;
  rig?: number;
  hands?: number;
  /** What a power thinks of the player, or all of them, in points. */
  view?: Partial<Record<PowerId | "all", number>>;
  /** Every captain's loyalty, in points. */
  loyalty?: number;
  trade?: TradeId;
  /** A piece of recovered machinery the player hasn't got. */
  gadget?: true;
  /** Puts the islands and sites of the region the ship is in on the chart. */
  charts?: true;
}

export interface TaleChoice {
  /** On the button. */
  says: string;
  /** What has to be paid, and the page says so. It can't be chosen without. */
  costs?: { goods?: Partial<Goods>; coin?: number };
  /** Said afterwards. */
  after: string;
  gives?: Outcome;
  /** With a chance, it goes this other way instead. The page says the chance. */
  or?: { chance: number; after: string; gives?: Outcome };
}

export interface Tale {
  title: string;
  text: string;
  /** From two to four. One of them always costs nothing. */
  choices: readonly TaleChoice[];
}

/** Hand-made places. Each planet has some of them, each on an island of its own. */
export interface Landmark extends Tale {
  /** What the island is called, and what the chart says beside it. */
  name: string;
  note: string;
  ring: "inner" | "middle" | "rim";
  /** Distance to the coast at evenly spaced angles, as shares of the farthest. Any number of them. */
  coast?: readonly number[];
  /** A piece of land far bigger than an island. */
  continent?: true;
}

export const LANDMARKS = {
  stairs: {
    name: "The Stairs",
    note: "goes down",
    ring: "middle",
    title: "The Stairs",
    text: "A flight of stairs comes up out of the sea, reaches the top, and goes down again.",
    choices: [
      {
        says: "Go down a little way",
        after: "There is a landing, and on the landing a crate, addressed to whoever comes next.",
        gives: { goods: { salvage: 2 } },
      },
      { says: "Leave them", after: "You leave them. They were there first." },
    ],
  },
} as const satisfies Record<string, Landmark>;
export type LandmarkId = keyof typeof LANDMARKS;
export const LANDMARK_IDS = Object.keys(LANDMARKS) as LandmarkId[];

/** How many landmarks and continents a planet has. */
export const PLACED = { landmarks: 7, continents: 2 } as const;
