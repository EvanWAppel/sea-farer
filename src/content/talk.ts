/** What a card with a few lines and a choice is made of, whatever it is about. */
import type { Goods } from "./goods";
import type { PowerId } from "./powers";
import type { TradeId } from "./trades";

/** What a choice does. Everything is optional, and minus is a loss. TALE_LEAVES says how far one can go. */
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
  /** What the port the ship is in thinks of the player, and how steady the island of theirs it is at. */
  goodwill?: number;
  stability?: number;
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
  /** Whether the page says beforehand what it gives. Otherwise that is a surprise. */
  promised?: true;
  /** Said afterwards. */
  after: string;
  gives?: Outcome;
  /** What the game remembers it by, if something else follows from it. Only for events. */
  as?: string;
  /** With a chance, it goes this other way instead. The page says the chance. */
  or?: { chance: number; after: string; gives?: Outcome; as?: string };
}

export interface Tale {
  title: string;
  text: string;
  /**
   * From two to four. One of them does nothing at all: no cost, no chance, nothing given and nothing
   * to follow. It is what Escape does.
   */
  choices: readonly TaleChoice[];
}

/** A card about a place on the chart. */
export interface Mark extends Tale {
  /** What the island is called, and what the chart says beside it. */
  name: string;
  note: string;
  /** A piece of land far bigger than an island. */
  continent?: true;
}

/** What a loss always leaves, where there was that much. No card sinks a ship or empties it. */
export const TALE_LEAVES = { hull: 35, rig: 10, hands: 1, loyalty: 1, stability: 40 } as const;
