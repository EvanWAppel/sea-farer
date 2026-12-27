/** The four other powers. Numbers are *start values*, names and words drafted for Evan's edit (T-608). */
import type { Good } from "./goods";

type OuterRing = "inner" | "middle" | "rim";

export interface PowerClass {
  name: string;
  short: string;
  about: string;
  /** Where its seat is. */
  ring: OuterRing;
  /** Islands it starts with, and coin. */
  islands: number;
  coin: number;
  /** How much it cares for each kind of thing it could be doing. 1 is ordinary. */
  temper: { settle: number; attack: number; guard: number; trade: number; prey: number };
  /** What an island of its earns, and what a fleet costs, next to the ordinary. */
  earns: number;
  hires: number;
  /** How fast its fleets are, and how strong its islands get, next to the ordinary. */
  pace: number;
  walls: number;
}

export const POWERS = {
  bureau: {
    name: "The Bureau of Levels",
    short: "the Bureau",
    about: "Officials who measure the sea, and insist that it is not going down.",
    ring: "inner",
    islands: 7,
    coin: 200,
    temper: { settle: 0.9, attack: 0.7, guard: 1.6, trade: 0.8, prey: 0.5 },
    earns: 1,
    hires: 1.1,
    pace: 0.8,
    walls: 1.35,
  },
  salvage: {
    name: "The Perpetual Salvage Company",
    short: "the Company",
    about: "Merchants who believe that anything unattended is abandoned.",
    ring: "middle",
    islands: 7,
    coin: 400,
    temper: { settle: 1.1, attack: 0.8, guard: 0.8, trade: 1.8, prey: 1.6 },
    earns: 1.25,
    hires: 1.2,
    pace: 1,
    walls: 0.9,
  },
  unmoored: {
    name: "The Unmoored",
    short: "the Unmoored",
    about:
      "Captains from the rim, who do not recognise land. They have been introduced several times.",
    ring: "rim",
    islands: 6,
    coin: 150,
    temper: { settle: 0.7, attack: 1.5, guard: 0.5, trade: 0.6, prey: 1.3 },
    earns: 0.85,
    hires: 0.7,
    pace: 1.4,
    walls: 0.8,
  },
  attendants: {
    name: "The Attendants",
    short: "the Attendants",
    about: "A devout order that listens to the machine, and takes minutes.",
    ring: "middle",
    islands: 6,
    coin: 250,
    temper: { settle: 1.2, attack: 0.6, guard: 1.2, trade: 1, prey: 0.4 },
    earns: 1,
    hires: 0.95,
    pace: 0.95,
    walls: 1.1,
  },
} as const satisfies Record<string, PowerClass>;

export type PowerId = keyof typeof POWERS;
export const POWER_IDS = Object.keys(POWERS) as PowerId[];

/** What a power is doing out there. */
export const ERRANDS = ["attack", "settle", "trade", "patrol"] as const;
export type Errand = (typeof ERRANDS)[number];

export const REALM = {
  /** Nobody starts with an island nearer than this to the player's home. */
  clear: 6500,
  /** Seats are drawn from this many of the places farthest from everybody else. */
  seats: 3,
  /** How strong the defence of an island is to begin with, by ring, and at a seat, times that. */
  strength: { inner: 2.5, middle: 4, rim: 5 },
  seat: 2.5,
  /** The strongest an island gets, next to those. */
  most: 3,
  /** Days between one decision and the next. */
  thinks: 0.5,
  /** The most fleets one power has out at once. */
  fleets: 6,
  /** The longest a fleet is ever at sea, in days, and the least warning an attack on the player gives. */
  voyage: 12,
  warning: 1,
} as const;

/** What a power thinks of somebody runs from minus this to this. */
export const VIEW = {
  most: 100,
  /** How each starts out toward the player, */
  starts: { bureau: 5, salvage: 10, unmoored: -10, attendants: 0 } satisfies Record<
    PowerId,
    number
  >,
  /** and how far apart they start from each other. */
  others: [-25, 15],
} as const;

/** How things stand between a power and the player, on paper. */
export const TERMS = ["peace", "truce", "pact", "war"] as const;
export type TermsKind = (typeof TERMS)[number];

export const TREATY = {
  /** Days a truce lasts, and tribute, once agreed. */
  truce: 6,
  tribute: 10,
  /** The most coin a day anybody pays anybody. */
  most: 200,
  /** Days until a power that has just answered you will hear the next thing you have to say. */
  patience: 1,
  /** Days an envoy waits for an answer. */
  waits: 1.5,
} as const;

/** What moves a power's opinion of the player, in points. */
export const OPINION = {
  /** Share of the way back to where it started, in a day. */
  fades: 0.05,
  /** How much of any change its enemies feel, the other way. */
  enemies: 0.3,
  /** For each coin of a trade that a port of theirs is glad of, and as much off for one it isn't. */
  trade: 0.01,
  /** What it costs to rob a boat under their flag, or attack one, */
  robbed: 8,
  attacked: 12,
  /** to attack an island of theirs, to go on and take it, */
  assaulted: 12,
  taken: 20,
  /** and to attack a free port in a region they control. */
  meddled: 6,
  /** Going back on a truce or a pact, with all four of them, and declaring war, with the one. */
  breach: 20,
  declared: 15,
  /** Being made to pay. */
  squeezed: 25,
  /** Not paying: what was agreed, what was asked for, and without even saying so. */
  unpaid: 15,
  refused: 8,
  ignored: 11,
  /** A day, with all of them, for each region the player controls past the first `free`. */
  crowd: { free: 2, each: 0.2 },
} as const;

/** What a coin is worth in opinion to somebody who thinks nothing of you either way. */
export const GIFT = {
  worth: 0.1,
  /** It is worth half as much for every so many points better they already think of you. */
  halves: 60,
} as const;

/** What a power will agree to, and when it asks. Might is everything it has, next to the player's. */
export const DEALS = {
  /** Whether they are ready to stop a war: the sum of these has to be 0 or more. */
  truce: {
    base: 15,
    /** For each time the player is twice as mighty as they are, and off for the other way round, */
    going: 20,
    /** up to this many times. */
    most: 2,
    /** For each other war they are in, and for each point of opinion. */
    wars: 15,
    view: 0.5,
  },
  /** The opinion a pact takes, and the one below which they end it. */
  pact: { view: 40, ends: 15 },
  /** Coin a day they want from somebody as mighty as they are, and how sharply might tells. */
  pay: { coin: 5, curve: 0.5, view: 0.5 },
  /** They pay somebody this many times as mighty as they are, this near, */
  bePaid: {
    fear: 2.5,
    near: 5500,
    /** unless one of the others thinks this well of them, */
    friend: 20,
    /** or they have come to think less of the player than this. */
    bitter: -40,
    /** Coin a day for each island they have. */
    coin: 1,
  },
  /** An envoy can come once in this many days, and does this often when somebody has a reason to. */
  envoys: { every: 4, comes: 0.5, islands: 3 },
  /** What they have to think of the player to come for tribute, and how much mightier they must be. */
  wants: { view: -8, might: 1.3 },
  /** At most one of them declares war in this many days, on nobody with fewer islands than this, */
  war: {
    every: 10,
    islands: 3,
    view: -50,
    /** and attacks no sooner than this many days after. */ notice: 2,
  },
} as const;

/** What a reason can be made out of. */
export interface Dealing {
  /** Coin a day, for tribute of either kind. */
  coin: number;
}

/** Why a power would say no, if it was asked now. */
export const REASONS = {
  gone: () => "There is nobody left to ask.",
  settled: () => "That is how things stand already.",
  peace: () => "There is no war to stop. They would like to know what you have heard.",
  war: () => "Not while you are at war. Agree a truce first.",
  waiting: () => "They have only just answered your last letter. Give it a day.",
  cool: () => "They think too little of you.",
  winning: () => "They are winning, and have started choosing the frames for it.",
  dear: ({ coin }: Dealing) => `They want ${coin} coin a day, and the first of it now.`,
  unafraid: () => "They aren't nearly afraid enough of you.",
  far: () => "You are too far away to be frightening.",
  friends: () => "They have a friend who would mind.",
  others: () => "Somebody pays you already, and they have been comparing notes.",
  bitter: () => "They would rather fight you than pay you.",
  poor: () => "They haven't the coin. You may look in the box.",
} as const satisfies Record<string, (dealing: Dealing) => string>;
export type ReasonId = keyof typeof REASONS;

export interface NewsClass {
  /** What people are saying about it. */
  about: string;
  goods: readonly Good[];
  /** What it does to the price. */
  times: readonly [number, number];
  days: readonly [number, number];
}

/** What moves a port's prices for a while (T-604). One at a time in any port. */
export const NEWS = {
  wreck: {
    about:
      "A freighter came apart in the harbour mouth. Everybody is very sorry, and has a shed full.",
    goods: ["timber", "planks", "metal", "salvage"],
    times: [0.45, 0.65],
    days: [2, 4],
  },
  blight: {
    about: "The gardens have failed. The gardens say it was mutual.",
    goods: ["provisions", "fibre"],
    times: [1.6, 2.2],
    days: [3, 5],
  },
  festival: {
    about: "It is the festival. Nobody will say of what, but everything must be lit.",
    goods: ["glow", "canvas", "provisions"],
    times: [1.5, 2],
    days: [1.5, 3],
  },
  building: {
    about: "They are building something. It is already over budget.",
    goods: ["planks", "metal", "timber", "ore"],
    times: [1.5, 2],
    days: [3, 6],
  },
  fashion: {
    about: "Salvage is in fashion. People are wearing it.",
    goods: ["salvage"],
    times: [1.6, 2.1],
    days: [2, 4],
  },
  thrift: {
    about: "A preacher has spoken against comfort, and sales are down.",
    goods: ["glow", "canvas", "salvage"],
    times: [0.5, 0.7],
    days: [2, 4],
  },
  war: {
    about: "There is a war on. It is happening elsewhere, and it is being paid for here.",
    goods: ["metal", "provisions", "planks", "canvas"],
    times: [1.5, 2.1],
    days: [3, 6],
  },
} as const satisfies Record<string, NewsClass>;

export type NewsId = keyof typeof NEWS;
export const NEWS_IDS = Object.keys(NEWS) as NewsId[];
