/**
 * The player's experience and level (PRD §6, D-079), and the workshop's queue, whose room goes by
 * that level (D-078). Everything here is a *start value*. What level each recipe, hull and step of
 * home's needs, and how much of the queue each takes, is with the thing itself: `RECIPES`, `HULLS`
 * and `HARBOUR_LEVELS`.
 */
export const LEVELS = {
  /**
   * The experience each level begins at, from the first, where everybody starts. Each step is
   * about half as much again as the one before.
   */
  from: [0, 60, 150, 290, 500, 810, 1280, 1980, 3030, 4600, 6950, 10500],
  /** What earns experience, and how much. */
  earns: {
    /** For every thousand units sailed. A skiff with a fair wind does that in eight seconds. */
    sailed: 1,
    /** An island seen for the first time, */
    sighted: 3,
    /** and a place to work, or a landmark, found for the first time. */
    found: 4,
    /** For each of a good gathered, */
    gathered: 0.5,
    /** and for each coin something was sold for. */
    sold: 0.1,
    /** For each space on the queue that a finished item took. */
    made: 3,
    /** A fight won: this much, and more by the strength of whoever was beaten. */
    won: 10,
    wonBy: 1.5,
    /** An island taken, however it was, and a region held for the first time or again. */
    claimed: 25,
    region: 80,
  },
} as const;

export const LEVEL_WORDS = {
  /** The log, when a level is reached. Given the level. */
  reached: (level: number) =>
    `Level ${level}. The crew says you've learned a thing or two, ` +
    "which is big talk from people who still can't coil a fucking rope.",
  /** A label, so plain: beside the player's level wherever it is shown. */
  level: (level: number) => `Level ${level}`,
} as const;

export const QUEUE = {
  /** Spaces on a queue, by the player's level. Each place has a queue of its own, this long. */
  room: (level: number) => 4 + 2 * level,
  /** Items worked on at once anywhere but home. Home's benches come with its level. */
  benches: 1,
} as const;

/** The kinds of thing a queue makes, as the workshop's tabs have them, in that order. */
export const CATEGORIES = ["refined", "fittings", "weapons", "gadgets", "boats", "home"] as const;
export type Category = (typeof CATEGORIES)[number];

/** Why something can't be put on a queue, or changed once it is there. The crew's words. */
export const QUEUE_BARS = {
  "queue-full":
    "The queue is full. Wait for something to come off it, or take something off yourself.",
  level: "You haven't been at this long enough to make that. The crew took a vote on it.",
  started: "They've started on that one. It can be abandoned, and you'd get fuck all back.",
} as const;

/** The workshop's own words. Labels, so plain (D-066). */
export const QUEUE_WORDS = {
  categories: {
    refined: "Refined goods",
    fittings: "Fittings",
    weapons: "Weapons",
    gadgets: "Gadgets",
    boats: "Boats",
    home: "Home",
  },
  title: "The queue",
  inHand: "In hand",
  waiting: "Waiting",
  /** One that is waiting: its name, and how much work it is. */
  waits: (name: string, days: string) => `${name} (${days})`,
  /** Something made that there is no room to put down. */
  made: (name: string) => `${name}: made`,
  /** After the first thing on a queue, when that is all there is room to say. */
  behind: (n: number) => `${n} more behind it.`,
  /** How much of the queue is taken. */
  room: (used: number, of: number) => `${used} of ${of} spaces`,
  /** What the next step of home's is called on the queue. Given the level's name. */
  level: (name: string) => `Home: ${name}`,
  /** A hull on the queue. Given the hull's name and the ship's. */
  hull: (hull: string, called: string) => `${hull} “${called}”`,
  /** Something to go by, for a ship that has something else. Given what it is called. */
  refit: (drive: string) => `Refit: ${drive.toLowerCase()}`,
  /** Beside something the player's level doesn't allow yet. */
  locked: (level: number) => `Needs level ${level}`,
} as const satisfies { categories: Record<Category, string> } & Record<string, unknown>;
