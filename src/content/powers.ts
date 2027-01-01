/**
 * The four other powers. Numbers are *start values*, names and words drafted for Evan's edit (T-608).
 * What is said about them, and heard in port, is in the crew's voice (D-066).
 */
import type { BoatClass } from "./boats";
import type { Good } from "./goods";

export type OuterRing = "inner" | "deep" | "rim";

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
  /** The ships it sends out under its flag, and how often one has something odd aboard. */
  patrols: Pick<BoatClass, "hulls" | "outfits"> & { gadgets: number };
}

export const POWERS = {
  bureau: {
    name: "The Bureau of Levels",
    short: "the Bureau",
    about:
      "Pencil-necked officials who measure the sea and insist it isn't going down. They've had to buy a longer ladder.",
    ring: "inner",
    islands: 7,
    coin: 280,
    temper: { settle: 0.9, attack: 0.7, guard: 1.6, trade: 0.8, prey: 0.5 },
    earns: 1,
    hires: 0.95,
    pace: 0.8,
    walls: 1.35,
    // Heavy, and plated.
    patrols: {
      hulls: {
        easy: { skiff: 1, cutter: 3 },
        middling: { cutter: 2, sloop: 0.5, brig: 2, frigate: 0.15 },
        hard: { cutter: 1, brig: 3, frigate: 1.5, leviathan: 0.04 },
      },
      outfits: { muskets: 1, plated: 6, stout: 2 },
      gadgets: 0.05,
    },
  },
  salvage: {
    name: "The Perpetual Salvage Company",
    short: "the Company",
    about:
      "Merchants who figure anything left unattended is abandoned, and therefore theirs. Watch your shit.",
    ring: "inner",
    islands: 7,
    coin: 240,
    temper: { settle: 0.95, attack: 0.8, guard: 0.8, trade: 1.8, prey: 1.6 },
    earns: 1.17,
    hires: 1.22,
    pace: 1,
    walls: 0.9,
    // Whatever the guns were on when they came up for sale.
    patrols: {
      hulls: {
        easy: { skiff: 2, cutter: 2 },
        middling: { cutter: 2, sloop: 1, brig: 0.5, frigate: 0.15 },
        hard: { cutter: 1, sloop: 1, brig: 1, frigate: 2 },
      },
      outfits: { muskets: 1, gunned: 6, guns: 2 },
      gadgets: 0.1,
    },
  },
  unmoored: {
    name: "The Unmoored",
    short: "the Unmoored",
    about:
      "Captains from the rim who don't recognise land. They've been introduced. Several fucking times.",
    ring: "rim",
    islands: 6,
    coin: 150,
    temper: { settle: 0.7, attack: 1.5, guard: 0.7, trade: 0.6, prey: 1.3 },
    earns: 1.13,
    hires: 1.2,
    pace: 1.4,
    walls: 0.8,
    // Fast and light.
    patrols: {
      hulls: {
        easy: { skiff: 3, cutter: 1 },
        middling: { skiff: 1, cutter: 2, sloop: 4 },
        hard: { cutter: 1, sloop: 5 },
      },
      outfits: { muskets: 1, swift: 6, hunter: 2 },
      gadgets: 0.1,
    },
  },
  attendants: {
    name: "The Attendants",
    short: "the Attendants",
    about:
      "A devout order that listens to the machine all day, and takes minutes. The minutes mostly say “hum”.",
    ring: "inner",
    islands: 6,
    coin: 420,
    temper: { settle: 1.1, attack: 0.6, guard: 1.2, trade: 1, prey: 0.4 },
    earns: 0.95,
    hires: 0.92,
    pace: 0.95,
    walls: 1.1,
    // Nearly always with something aboard that nobody else has.
    patrols: {
      hulls: {
        easy: { skiff: 2, cutter: 2 },
        middling: { cutter: 2, sloop: 2, brig: 0.5 },
        hard: { cutter: 1, sloop: 2, brig: 1, frigate: 0.5 },
      },
      outfits: { muskets: 2, guns: 2, stout: 2 },
      gadgets: 0.8,
    },
  },
} as const satisfies Record<string, PowerClass>;

export type PowerId = keyof typeof POWERS;
export const POWER_IDS = Object.keys(POWERS) as PowerId[];

/** What a power is doing out there. */
export const ERRANDS = ["attack", "settle", "trade", "patrol"] as const;
export type Errand = (typeof ERRANDS)[number];

export const REALM = {
  /** Nobody starts with an island nearer than this to the player's home. */
  clear: 19500,
  /** Seats are drawn from this many of the places farthest from everybody else. */
  seats: 3,
  /** How strong the defence of an island is to begin with, by band, and at a seat, times that. */
  strength: { easy: 2.5, middling: 4, hard: 5 },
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
  /** How far an ordinary fleet goes in a second, about as fast as a laden sloop, */
  speed: 100,
  /** and how wide a berth all of them give the hub. */
  hub: 1700,
  /** How far from its own islands a power will go to take another. Half as keen at half of this. */
  reach: 25_000,
  /** The first day anybody takes anything in the player's home region, */
  polite: 25,
  /** and how many islands the player holds before anybody minds, not counting home. */
  modest: 3,
} as const;

/** What the powers live on, in coin. */
export const PURSE = {
  /** What an island brings in a day, and what a harbour adds. */
  island: 2.8,
  port: 3,
  /** What holding them costs a day: this, times how many there are to the power of `steep`. */
  upkeep: 0.001,
  steep: 3,
  /** What is left of an island's strength after a day when there is no coin to pay for it. */
  unpaid: 0.9,
  /** What one point of strength costs, whether it sails or stays, */
  strength: 16,
  /** and what it costs to set up on an island with nothing on it, besides whoever goes. */
  settle: 70,
  /** What a cargo fetches where it lands, and what each thousand of the way there adds. */
  cargo: 34,
  distance: 0.7,
} as const;

/** How the powers weigh what they could do. Temper multiplies all of it. */
export const SCHEMES = {
  /** What doing nothing is worth, which is how they come to have savings. */
  idle: 0.5,
  /** How much stronger than the defence they like to be, and the least they go with, next to that. */
  force: 1.5,
  dares: 1,
  /** The least anybody sends to take an island, next to what one like it usually has. */
  least: 0.5,
  /** What sending everything it has would take off the worth of a plan. */
  thrift: 0.35,
  /** What an island is worth for being the enemy's, next to what it earns. */
  spite: 0.4,
  /**
   * What a free port is worth, next to that, by band. It would have traded with them anyway. Low where
   * the player starts, or there would be nobody left to talk round.
   */
  free: { easy: 0.12, middling: 0.3, hard: 0.4 },
  /** What a wall is worth where nobody is near, near somebody, and near an enemy. */
  threat: { none: 0.2, near: 0.5, war: 1.6 },
  /** The most added to an island's strength at once, next to the usual. */
  wall: 0.75,
  trade: 0.5,
  patrol: 0.25,
  war: 1,
  /** A power that likes preying this much will do it to the player without a war. */
  preys: 1.2,
  /** unless it thinks this well of them. */
  spares: 25,
  /** What each kind of trouble on an island of the player's adds to its charms. */
  unhappy: { calm: 0, grumbling: 0.3, raids: 0.6, unrest: 1 },
} as const;

/** What a trader has aboard to fight with, and what a patrol has, next to the usual, and its days out. */
export const ESCORT = { trade: 2, patrol: 0.6, days: 2 } as const;

/** How much of a fleet or a garrison is left after winning a fight it could easily have lost. */
export const LEFT = 0.35;

/** What the powers think of each other, in points a day, and what comes of it. */
export const RIVALRY = {
  /** Share of any opinion that wears off, */
  fades: 0.03,
  /** what it costs to be close by, if every island is, and how close that is, */
  borders: 4,
  close: 9600,
  /** what being the largest costs, for each time the average it is above it, */
  envy: 16,
  /** and what an enemy in common is worth. */
  shared: 1,
  /** For taking an island: from whoever had it, and from everybody else. */
  robbed: 7,
  seen: 0.6,
  /** War is declared below this, or above it by up to `prey` against somebody weak. */
  war: -50,
  prey: 15,
  /** War tires, this much a day, and for each fleet lost. Both must be back above `peace` to end it. */
  tires: 2.5,
  cost: 5,
  peace: -15,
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
export const TERMS = ["unaware", "neutral", "peace", "truce", "pact", "war"] as const;
export type TermsKind = (typeof TERMS)[number];

export const TREATY = {
  /** Days a truce lasts, and tribute, once agreed. */
  truce: 6,
  tribute: 10,
  /** The most coin a day anybody pays anybody. */
  most: 200,
  /** Days until a power that has just answered you will hear the next thing you have to say. */
  patience: 1,
  /** The same after the player has attacked an island of theirs. */
  sore: 5,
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
  /** Going back on a truce, a pact or tribute, with all four of them, and declaring war, with the one. */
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
  /**
   * Coin a day they want from somebody as mighty as they are, how sharply might tells, and how many
   * times that it takes to buy an end to a war.
   */
  pay: { coin: 5, curve: 0.5, view: 0.5, war: 3 },
  /** They pay somebody this many times as mighty as they are, this near, */
  bePaid: {
    fear: 2.5,
    near: 16500,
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
  unaware: () => "They haven’t heard of you. Write and introduce yourself.",
  gone: () => "There is nobody left to ask.",
  settled: () => "That is how things stand already.",
  peace: () => "There is no war to stop. Now they want to know what the hell you've heard.",
  war: () => "Not while you are at war. Agree a truce first.",
  sore: () => "You have just attacked them. They'd like a few days to be pissed off in.",
  waiting: () => "They have only just answered your last letter. Give it a day.",
  cool: () => "They don't think well enough of you. Gifts help.",
  winning: () =>
    "They're winning the war, and they've already picked a frame for the painting of it.",
  dear: ({ coin }: Dealing) =>
    `They want ${coin} coin a day, the first of it now, and you haven't got it.`,
  unafraid: () =>
    "They aren't nearly afraid enough of you. You'd have to be far mightier than they are.",
  far: () => "Your islands are too far from theirs to frighten anybody.",
  friends: () => "One of the other powers is a friend of theirs, and would mind.",
  others: () => "Another power pays you already, and the cheap bastards have been comparing notes.",
  bitter: () => "They'd rather fight you than pay you a damn thing.",
  poor: () => "They haven't got the coin. They've offered to show you the empty box.",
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
      "A freighter came apart in the harbour mouth. Everybody's real fucking sorry, and everybody's got a shed full of it.",
    goods: ["timber", "planks", "metal", "salvage"],
    times: [0.45, 0.65],
    days: [2, 4],
  },
  blight: {
    about:
      "The gardens have failed. The whole island's living off one marrow, and it was meant for a prize.",
    goods: ["provisions", "fibre"],
    times: [1.6, 2.2],
    days: [3, 5],
  },
  festival: {
    about:
      "It's the festival. Nobody can remember what it's for, but everything has to be lit and everybody has to be fed.",
    goods: ["glow", "canvas", "provisions"],
    times: [1.5, 2],
    days: [1.5, 3],
  },
  building: {
    about: "They're building something big. Nobody will say what, and it's already over budget.",
    goods: ["planks", "metal", "timber", "ore"],
    times: [1.5, 2],
    days: [3, 6],
  },
  fashion: {
    about: "Salvage is in fashion. People are wearing it. They look like shit.",
    goods: ["salvage"],
    times: [1.6, 2.1],
    days: [2, 4],
  },
  thrift: {
    about:
      "Some preacher spoke out against comfort, and now nobody will be seen buying any. Joyless prick.",
    goods: ["glow", "canvas", "salvage"],
    times: [0.5, 0.7],
    days: [2, 4],
  },
  war: {
    about:
      "There's a war on. It's happening somewhere else and getting paid for here, same as always.",
    goods: ["metal", "provisions", "planks", "canvas"],
    times: [1.5, 2.1],
    days: [3, 6],
  },
} as const satisfies Record<string, NewsClass>;

export type NewsId = keyof typeof NEWS;
export const NEWS_IDS = Object.keys(NEWS) as NewsId[];

/** How often there is any. */
export const TIDINGS = {
  /** Days between one round of news and the next, */
  every: 0.25,
  /** and the chance in a day that there is some in a port without any. */
  usual: 0.05,
  /** The same for news of a war, in ports this near to an island of somebody who is in one. */
  war: 0.12,
  near: 5400,
} as const;
