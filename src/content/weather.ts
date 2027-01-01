import type { DriveId } from "./drives";

/**
 * The weather that crosses the planet (D-138). Run scripts/views.mjs weather
 * to measure the time under cloud and in storms on the frozen disc.
 */

/** Cloud dims the light under it. A storm is cloud that means it. */
export const WEATHER_KINDS = ["cloud", "storm"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];

export const SKY = {
  /** The most systems there can be at once, */
  most: 340,
  /** how far one can reach from its middle, */
  widest: 4000,
  /** and how strong a storm can be, from 1. Cloud is always 1. */
  strengths: 3,
  /** The longest one lasts, in days. */
  lasts: 12,
} as const;

/** How one moves and wears, whatever kind it is. */
export const SYSTEM = {
  /** Units a second it goes on the strongest wind. Slower than a skiff that is trying. */
  pace: 45,
  /** Days it takes to gather to its full reach, and to come apart again at the end. */
  gathers: 0.25,
  /** How far in from its edge it is before all of it is felt, as a share of its reach. */
  edge: 0.3,
} as const;

/** Sunlight, from 0 to 1. */
export const SUN = {
  /** Below 1, more of the day is as bright as noon. */
  curve: 0.6,
  /** Share of it that cloud takes at its thickest, and a storm. */
  dims: { cloud: 0.6, storm: 0.85 },
} as const;

/** How it is made. */
export const BREWS = {
  /** Half-width of a shared search area for ships nearby. */
  near: 8000,
  /** Seconds between wind samples, interpolated every frame. */
  move: 2.5,
  /** How many of each the planet keeps going, */
  most: { cloud: 70, storm: 265 },
  /** and days from one to the next, for as long as there are fewer. */
  every: [0.001, 0.002],
  /**
   * How far out they are made: at 0.5 one is as likely in one place as in another, and below that
   * there are more toward the rim. They drift in from there, so the middle has its share.
   */
  out: 0.49,
  /** How far each gets from its middle at its height, */
  reach: { cloud: [700, 1800], storm: [700, 1600] },
  /** and how many days it lasts. Storms are soon over, so those made far out don't get in to home. */
  lasts: { cloud: [1.5, 4], storm: [0.6, 1.4] },
  /** How likely a storm is to be of each strength, by where it is made. */
  strengths: {
    hub: { 1: 80, 2: 20 },
    easy: { 1: 80, 2: 20 },
    middling: { 1: 60, 2: 32, 3: 8 },
    hard: { 1: 32, 2: 40, 3: 28 },
  },
  /** For the first days of a game, only the weakest come within this far of home's coast. */
  gentle: { days: 2, clear: 300 },
} as const;

/** What a storm does to a ship that drives itself in one of these ways, weakest storm first. */
export interface Exposed {
  /** Share of its speed that is left. With none it can't move, and nobody rows in that either. */
  speed: readonly [number, number, number];
  /** Points a second off its sails, all set. */
  rips: readonly [number, number, number];
  /** How many times the usual fuel it burns. */
  burns: number;
}
const engine: Exposed = { speed: [0.75, 0.55, 0.45], rips: [0, 0, 0], burns: 1.5 };

/** A ship at anchor feels none of it. */
export const STORM = {
  drives: {
    sail: { speed: [1, 1, 1], rips: [0.5, 1.2, 2.5], burns: 1 },
    solar: { speed: [0, 0, 0], rips: [0, 0, 0], burns: 1 },
    horse: { speed: [0, 0, 0], rips: [0, 0, 0], burns: 1 },
    steam: engine,
    diesel: engine,
    nuclear: engine,
  } satisfies Record<DriveId, Exposed>,
  /** Sails that are taken in lose this share of it. */
  furled: 1 / 3,
  /** Points a second off the hull of anything that isn't anchored, */
  batters: [0, 0, 0.7],
  /** until this much is left. That is low enough to leak, and the sea can have the rest. */
  spares: 25,
  /** Seconds of warning before one reaches the ship, if both go on as they are, */
  warning: 25,
  /** and within how many it goes on being on its way. */
  forgets: 50,
  /** The same for a ship that stops where it is: storms are slow. */
  drifts: 110,
  /** How far off its edge has to be, and not on its way, before there can be another warning of it. */
  leaves: 3000,
  /** How far its edge has to be from the ship before it is over. */
  clears: 100,
  /** Seconds under way in one before there is anything to be learnt from it. */
  teaches: 10,
} as const;

/** Waiting for one to pass (T-1107). */
export const WAIT = {
  /** How many times as fast the clock goes. */
  speed: 16,
  /** Days of food at which somebody mentions it. */
  food: 1,
} as const;

/** What is said of it, whatever drives the ship: only sails are ever ripped. Drafted by Claude for Evan's edit. */
const HOW = ["weak", "middling", "fierce"] as const;
const how = (strength: number): string => HOW[strength - 1] ?? HOW[0];

/** What else can be taking the hull apart at anchor, while the storm isn't. */
const UNSAFE = {
  leaking: "The hull is letting in water, anchor or no anchor. Patch it (P).",
  "too-deep": "This water wears the hull at anchor too. Leave.",
} as const;
export type Unsafe = keyof typeof UNSAFE;
const atAnchor = (unsafe: Unsafe | null): string =>
  unsafe ? UNSAFE[unsafe] : "It can't hurt you at anchor.";

/** A line that stays up for as long as it is so. */
export const SKY_LINE = {
  coming: (strength: number, from: string) =>
    `A ${how(strength)} storm is coming from the ${from}. Anchor (E), or get out of its way.`,
  comingAnchored: (strength: number, from: string, unsafe: Unsafe | null) =>
    `A ${how(strength)} storm is coming from the ${from}. ${atAnchor(unsafe)}`,
  /** Under way in one, with what it is doing to a ship that goes by that. */
  over: (strength: number, does: string) =>
    `You're in a ${how(strength)} storm, and it's ${does}. Anchor (E).`,
  /** The same in the strongest, which is hard on any hull. */
  overWorst: (strength: number, does: string) =>
    `You're in a ${how(strength)} storm. It's ${does} and beating on the hull. Anchor (E).`,
  does: {
    sail: "ripping the sails",
    solar: "keeping the boat where it is",
    horse: "stopping the horses",
    steam: "slowing the ship and eating fuel",
    diesel: "slowing the ship and eating fuel",
    nuclear: "slowing the ship",
  } satisfies Record<DriveId, string>,
  overAnchored: (strength: number, unsafe: Unsafe | null) =>
    `There's a ${how(strength)} storm overhead. ${atAnchor(unsafe)}`,
  /** One that there was a warning of, and that will miss. */
  by: (strength: number, from: string) =>
    `There's a ${how(strength)} storm to the ${from}, going by.`,
  waiting: "Waiting for the storm to pass. Press anything to stop.",
} as const;

export const SKY_WORDS = {
  rips:
    "The storm is tearing the sails. Anchor (E), or take them in and lose less of them. It's laughing. " +
    "That's just what wind sounds like, but still.",
  hurts:
    "The storm is breaking up the hull. Anchor (E). There's a plank floating past, and the cook " +
    "swears it's one of yours.",
  /** Instead of those two, for one that is on both. */
  both:
    "The storm is tearing the sails and breaking up the hull. Anchor (E), or take the sails in and lose " +
    "less of them. There's a plank floating past, and the cook swears it's one of yours.",
  /** Once it has gone, by the least it can have taken off the boat to earn these words. */
  over: [
    [
      40,
      "The storm's gone, and it took half the fucking boat with it. The sky looks very innocent.",
    ],
    [8, "The storm's gone. It kept some of the boat, to remember you by."],
    [1, "The storm's gone. It had a nibble of the boat and lost interest."],
    [0, "The storm's gone. It never laid a finger on you. Don't say that out loud."],
  ],
  wait: "Wait it out",
  stop: "Stop waiting",
  /** Why the wait is over early, or can't begin. */
  notAnchored: "Anchor first (E). Waiting out a storm any other way is called sinking.",
  unsafe: {
    leaking:
      "The hull is letting in water, and wouldn't last the wait. Patch it first (P). Nobody wants to " +
      "drown in their fucking sleep.",
    "too-deep": "This water wears the hull even at anchor. Wait it out somewhere shallower.",
  } satisfies Record<Unsafe, string>,
  noStorm: "There's no storm to wait out. Enjoy it, for fuck's sake.",
  goingBy:
    "That storm's going by without you, so there's nothing to wait out. Try not to take it personally.",
  lowFood:
    "There's less than a day of food left, so you've stopped waiting. The cook thought you'd want to know.",
  alongside: (boat: string) =>
    `The ${boat} has come alongside, so you've stopped waiting. It'd be rude not to look up.`,
} as const;
