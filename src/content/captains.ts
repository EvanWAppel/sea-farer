/**
 * Captains (M7): people who sail the player's other ships, each to a standing order.
 * Every word here is a draft, for Evan to change. What a habit is said to be is in the crew's voice
 * (D-066); the name of one is a label, and stays plain.
 */

/** What a captain is known for. Each helps with something, and costs something. */
export interface Habit {
  name: string;
  about: string;
  /** Times the usual, where they aren't 1. Strength is for raids and patrols: in a fight you see, a ship is a ship. */
  pace?: number;
  hold?: number;
  strength?: number;
  wage?: number;
  /** Times how fast loyalty is lost. */
  sulks?: number;
}

export const HABITS = {
  early: {
    name: "Leaves early",
    about: "Sails before anybody's done loading.",
    pace: 1.25,
    hold: 0.8,
  },
  packs: {
    name: "Packs well",
    about: "Crams in more than there's room for, then crawls so as not to piss any of it off.",
    pace: 0.85,
    hold: 1.25,
  },
  duels: {
    name: "Takes things personally",
    about: "Better at holding off a raid, or making one. Is also hurt by letters.",
    strength: 1.25,
    sulks: 1.5,
  },
  thrifty: {
    name: "Lives on very little",
    about: "Costs less than the others, and so does every damn thing aboard.",
    wage: 0.7,
    strength: 0.85,
  },
  loyal: {
    name: "Never forgets a kindness",
    about: "Hard to buy. Has a lot of kindnesses to get through before sailing.",
    pace: 0.9,
    sulks: 0.5,
  },
  grand: {
    name: "Has a uniform",
    about: "Raiders think twice. So will you, on payday.",
    strength: 1.2,
    wage: 1.35,
  },
  lamps: {
    name: "Sails by night",
    about: "Gets there sooner, having met nobody, and is an asshole to everybody the next day.",
    pace: 1.15,
    sulks: 1.3,
  },
  peace: {
    name: "Would rather not fight",
    about: "Stows something useful where the powder ought to go.",
    hold: 1.2,
    strength: 0.75,
  },
} as const satisfies Record<string, Habit>;

export type HabitId = keyof typeof HABITS;
export const HABIT_IDS = Object.keys(HABITS) as HabitId[];

/** What a captain can be told to do until told otherwise. */
export const ORDER_KINDS = ["supply", "patrol", "escort", "raid"] as const;
export type OrderKind = (typeof ORDER_KINDS)[number];

export const islandPay = (rate: string) => `Island pays while idle. On duty, ${rate}`;

export const CAPTAINS = {
  /** Nobody looks for a ship to command until the player holds this many islands, */
  islands: 3,
  /** and there are never more captains than this. */
  most: 8,
  /** How many the player can write to by their level, from the first. The last is for every level after. */
  byLevel: [2, 2, 3, 4, 5, 5, 6, 7, 8],
  /** Share of ports with one looking, the days until that changes, give or take this share. */
  share: 0.3,
  stays: 8,
  give: 0.5,
  /** Nobody is looked for in ports farther off than this. */
  near: 28_000,
  /** Coin a day by the hull they command, before habits, and to sign on, as days of that. */
  wage: { skiff: 2, cutter: 3, sloop: 4, brig: 6, frigate: 10, leviathan: 15 },
  signOn: 8,
  /** The most they can be owed, in days of pay. */
  owed: 10,
  /** How fast they sail, as a share of what their hull can do: somebody has to find the way. */
  pace: 0.6,
  /** A saved passage can differ from today's route by this factor either way. */
  routeTolerance: 2,
  /** Days in port at each end of a leg. */
  turnround: 0.25,
} as const;

/** Supply runs. */
export const SUPPLY = {
  /** What is always left where they load, in days of what that place eats, */
  keeps: 6,
  /** and what they try to bring the other end up to. */
  fills: 8,
  /** Food for the crew, as a share of what the crossing should take. */
  spare: 1.25,
  /** Rounds of work a workshop is kept in goods for, */
  batches: 3,
  /** and how much of what one makes is brought back to a place that has less. Home likes this much of everything. */
  stocks: 24,
  /** A captain calling counts as this much of a visit from the player. */
  visit: 0.5,
} as const;

/** Patrols. A ship under RAIDING.mend doesn't go on one. */
export const PATROL = {
  /** Hull lost to a raid as strong as everything there to meet it. A weaker one costs less. */
  hurt: 30,
} as const;

/** Raids on somebody the player is at war with. */
export const RAIDING = {
  /** Coin for each point of strength they beat, and the share of theirs a win costs in hull. */
  coin: 6,
  hurt: 0.35,
  /** Nobody goes raiding for less coin than this. */
  least: 10,
  /** Share of its strength that an island loses by being robbed. */
  wears: 0.25,
  /** Hull, from 0 to 100, below which a captain goes home to mend rather than fight, */
  mend: 45,
  /** and how much is mended a day in a harbour of the player's. */
  mends: 12,
} as const;

/** From 0 to 100. */
export const LOYALTY = {
  most: 100,
  starts: 60,
  /** Points a day: paid and busy, idle, and for each day of pay they are owed. */
  content: 0.5,
  idle: -1,
  unpaid: -4,
  /**
   * Points for a fight won, a fight lost, a bigger ship, and a smaller one, which has to cost more or
   * a captain could be cheered up by going back and forth.
   */
  won: 6,
  lost: -12,
  promoted: 20,
  demoted: -25,
  /** Below this they say they are unhappy, and below that somebody can make them an offer. */
  sour: 35,
  forSale: 20,
  /** Powers that think less of the player than this are the ones who do. */
  view: 0,
  /** Chance a day of an offer, days there are to match it, and what it comes to, in days of pay. */
  offer: 0.25,
  notice: 1.5,
  price: 20,
  /** What matching it does for them. */
  matched: 25,
} as const;
