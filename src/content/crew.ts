/**
 * People with names. Numbers are *start values*, words drafted by Claude for Evan's edit (T-507), in
 * the crew's voice (D-066).
 */
import type { Effects } from "./trades";

export interface Role {
  name: string;
  about: string;
  /** Coin a day. */
  wage: number;
  effects: Partial<Effects>;
}

/** What somebody signs on to do. One of each at most. */
export const ROLES = {
  gunner: {
    name: "Gunner",
    about: "More of your shots go where they were sent.",
    wage: 4,
    effects: { aim: 1.15 },
  },
  carpenter: {
    name: "Carpenter",
    about: "Mends half as much again in a fight, and a little every day.",
    wage: 3,
    effects: { repair: 1.5, mends: 6 },
  },
  pilot: {
    name: "Pilot",
    about: "Sails closer to the wind, and turns sooner.",
    wage: 4,
    effects: { noSail: -5, turn: 1.12 },
  },
  cook: {
    name: "Cook's mate",
    about: "Makes the provisions last longer, mostly by cooking them.",
    wage: 2,
    effects: { appetite: 0.75 },
  },
  surgeon: {
    name: "Surgeon",
    about: "A third of the hands you'd lose in a fight live to bitch about it.",
    wage: 4,
    effects: { fells: 0.67 },
  },
  bosun: {
    name: "Bosun",
    about: "The ship sails properly with a quarter fewer hands, and more yelling.",
    wage: 3,
    effects: { needs: 0.75 },
  },
  forager: {
    name: "Forager",
    about:
      "The crew gathers a fifth faster, and thanks the trees, so the place takes longer to notice you.",
    wage: 5,
    effects: { gather: 1.2, unease: 0.9 },
  },
} as const satisfies Record<string, Role>;
export type RoleId = keyof typeof ROLES;
export const ROLE_IDS = Object.keys(ROLES) as RoleId[];

export interface Trait {
  /** Follows a name: "Mabel Knuckles, who hums". */
  about: string;
  effects: Partial<Effects>;
  /** Multiplies the wage. */
  wage?: number;
}

/** What else is true of them. Small, and not always welcome. */
export const TRAITS = {
  hums: { about: "who hums, and something hums back", effects: { unease: 1.05 } },
  hungry: { about: "who eats like it's a dare", effects: { appetite: 1.08 } },
  frugal: { about: "who has never been seen to eat", effects: { appetite: 0.95 } },
  sharp: { about: "who sees it first and won't shut up", effects: { sight: 1.08 } },
  heavy: { about: "who travels with an anvil", effects: { hold: -4 } },
  tidy: { about: "who folds everything, including rope", effects: { hold: 5 } },
  brave: { about: "who goes first over the rail, yelling", effects: { rail: 1.06 } },
  noble: { about: "who once worked for a king, and charges like it", effects: {}, wage: 1.4 },
  cheap: { about: "who's hiding from somebody, and works cheap", effects: {}, wage: 0.6 },
  swift: { about: "who's in a damn hurry to be elsewhere", effects: { speed: 1.02 } },
  dreams: { about: "who dreams tomorrow's weather, a day late", effects: { noSail: -1 } },
  leans: { about: "who leans to one side, so the ship does", effects: { turn: 0.97 } },
} as const satisfies Record<string, Trait>;
export type TraitId = keyof typeof TRAITS;
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];

export const PEOPLE = {
  /** Coin to sign somebody on, as days of their wage. */
  signOn: 8,
  /**
   * Share of ports with somebody looking for a berth, and the days until somebody else is, give or
   * take this share of them.
   */
  share: 0.6,
  stays: 6,
  give: 0.5,
  /** Nobody is looked for in ports farther off than this, about one crossing. */
  near: 28_000,
  /** Days behind with somebody's pay before it is said, */
  late: 1,
  /** and before they leave at the next port. */
  patience: 3,
  /** Days of pay owed at most, so that a long voyage home isn't ruin. */
  owed: 10,
} as const;

/** A given name and what the crew calls them makes a person: hands and captains both (D-066). */
export const PEOPLE_NAMES = {
  first: [
    "Ada",
    "Bram",
    "Cass",
    "Dov",
    "Esme",
    "Finch",
    "Grub",
    "Hob",
    "Ines",
    "Jory",
    "Kit",
    "Lumpy",
    "Mabel",
    "Mutt",
    "Odile",
    "Perrin",
    "Spit",
    "Rook",
    "Sorrel",
    "Tamsin",
    "Toad",
    "Vesper",
    "Wren",
    "Yusra",
    "Zeb",
  ],
  last: [
    "Shortchange",
    "Lastcall",
    "Knuckles",
    "Pissant",
    "Shitheel",
    "Fuckup",
    "Dumbass",
    "Bilgewater",
    "Wrongway",
    "Leftovers",
    "Hardluck",
    "Loudmouth",
    "Deadweight",
    "Tightwad",
    "Ratbait",
    "Bedwetter",
    "Notwithstanding",
    "Parsnip",
    "Twice-Fired",
    "Asshat",
  ],
} as const;
