/**
 * The player's experience and level (PRD §6, D-079), and the workshop's queue, whose room goes by
 * that level (D-078). Everything here is a *start value*. What level each recipe, hull and step of
 * home's needs, and how much of the queue each takes, is with the thing itself: `RECIPES`, `HULLS`
 * and `HARBOUR_LEVELS`.
 */
/** Seller-only fittings on the rim, indexed by seas out. */
export const SEA_LEVELS = [1, 2, 3, 5, 5, 6, 7] as const;
export const needsLevel = (level: number) => `${QUEUE_WORDS.locked(level)}.`;
export const LEVELS = {
  /**
   * The experience each level begins at, from the first, where everybody starts. Each step is
   * about half as much again as the one before.
   */
  from: [0, 60, 150, 290, 500, 810, 1280, 1980, 3030, 4600, 6950, 10500],
  /** A mile, in units: the distance that `earns.sailed` is for. */
  mile: 1000,
  /** What earns experience, and how much. */
  earns: {
    /** For every mile sailed. A skiff with a fair wind does that in eight seconds. */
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
    /** A storm come out of, having been under way in it for long enough: this, times its strength. */
    weathered: 6,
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
  /** What the bar beside it on the HUD shows, for whoever can't see it. */
  toNext: (percent: number, next: number) => `${percent}% of the way to level ${next}`,
  top: "The highest level there is",
} as const;

/** The card that tells of a new level (T-W06). Labels and facts, so plain (D-066). */
export const LEVEL_CARD = {
  title: (level: number) => `Level ${level}`,
  text: "You have been at this long enough to be trusted with more.",
  /** The room on every queue from now on, and how much of it is new. */
  room: (spaces: number, more: number) =>
    `Every queue has room for ${spaces} spaces now, ${more} more than before.`,
  opens: "It opens",
  kinds: { recipes: "In the workshop", hulls: "Boats", drives: "Engines", home: "At home" },
  /** A level that brings nothing new to make. */
  nothing: "Nothing new to make this time. The extra room on the queue is the prize.",
  close: "Carry on",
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
  level:
    "You need a higher level to make that. Nobody wants to be standing next to it while you learn.",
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
  /** The same on the queue. Given the name of the ship it is for, too. */
  refitFor: (drive: string, called: string) => `Refit: ${drive.toLowerCase()} “${called}”`,
  /** Beside something the player's level doesn't allow yet. */
  locked: (level: number) => `Needs level ${level}`,
  /** The workshop's page (T-W06): what can be made here, under the tabs above. */
  recipes: "What can be made here",
  /** How much of the queue one of something takes. */
  spaces: (n: number) => `${n} ${n === 1 ? "space" : "spaces"}`,
  /** The button that puts one more on the queue, and its name for whoever can't see the line. */
  add: "Queue",
  addOne: (name: string) => `Queue ${name}`,
  /** Under a tab with nothing in it at the player's level or the next. */
  nothing: "Nothing here at your level yet, or at the next.",
  empty: "Nothing on the queue.",
  /** Made, and still on the queue. */
  madeTitle: "Made",
  /**
   * The buttons beside something that waits: what is on each, and its name in full. That begins
   * with its place in the queue, counted from the first thing on it, since two of one thing are
   * called the same.
   */
  up: { on: "↑", label: (place: number, name: string) => `Move item ${place}, ${name}, up` },
  down: { on: "↓", label: (place: number, name: string) => `Move item ${place}, ${name}, down` },
  takeOff: {
    on: "×",
    label: (place: number, name: string) => `Take item ${place}, ${name}, off`,
    /** What is made has no place in it any more. */
    made: (name: string) => `Take ${name} off`,
  },
  /** Giving up something in hand, which is asked twice. */
  abandon: {
    on: "Abandon",
    label: (place: number, name: string) => `Abandon item ${place}, ${name}`,
    ask: "You won't get back anything it cost.",
    keep: "Keep at it",
  },
  drag: {
    distance: 6,
    scrollEdge: 40,
    scrollStep: 7,
    remove: "Release to take off",
  },
  /** Under the queue, once there is anything on it. */
  rules:
    "Drag waiting items to change their order. Drag one out of the queue to take it off and get everything back. " +
    "Once something is in hand you can only abandon it, and you get nothing back.",
  /** Said in the page's own line when the queue changes. */
  queued: (name: string, room: string) => `${name} is on the queue. ${room}.`,
  moved: (name: string, place: number, of: number) =>
    `${name} is number ${place} of ${of} waiting.`,
  takenOff: (name: string, room: string) =>
    `${name} is off the queue, and what it cost is back. ${room}.`,
  abandoned: (name: string, room: string) =>
    `${name} is abandoned, and nothing came back. ${room}.`,
} as const satisfies { categories: Record<Category, string> } & Record<string, unknown>;

/** Later ranks are reserved for when the level table grows. Conquest stands outside it. */
export const TITLES = {
  levels: 5,
  ranks: [
    "the wanderer",
    "peregrine",
    "boss",
    { man: "Baron", woman: "Baroness", neither: "Holder" },
    { man: "Count", woman: "Countess", neither: "Reckoner" },
    { man: "Duke", woman: "Duchess", neither: "Grace" },
    { man: "Prince", woman: "Princess", neither: "Heir" },
    { man: "King", woman: "Queen", neither: "Crown" },
    { man: "Emperor", woman: "Empress", neither: "Throne" },
  ],
  conquest: { man: "God Emperor", woman: "God Empress", neither: "God Throne" },
  signed: (player: string, title: string) => `${player} ${title}`,
} as const;
