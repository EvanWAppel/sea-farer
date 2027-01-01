/** What is wrong with the water near the edge, what lives in it, and what was left there. Drafts. */
import type { Good } from "./goods";
import type { Band } from "./tuning";

/** Places in the sea that do something to a ship. They are on the chart from further off than they reach. */
export const HAZARDS = {
  wave: {
    name: "A standing wave",
    about:
      "Cross it slowly, or it breaks on you. It's been waiting years for somebody to break on.",
    reach: [260, 420],
  },
  light: {
    name: "Old light",
    about:
      "A beam that sweeps around and burns your sails, or your engine. Take the sails in, or shut the engine down, and it burns less. It was built to find ships, and it still does, the bastard.",
    reach: [520, 760],
  },
  engine: {
    name: "A tide engine",
    about: "It drags the water in, and you with it, and a while later it shoves it all back out.",
    reach: [600, 900],
  },
} as const;
export type HazardKind = keyof typeof HAZARDS;
export const HAZARD_KINDS = Object.keys(HAZARDS) as HazardKind[];

/** What the hazards do. *Start values*. The clock they go by is the game's, so all of it can be foreseen. */
export const WAVE = {
  /** How thick it is. Its crest is as long as it reaches, both ways. */
  wide: 110,
  /** Slower than this, it lets a ship through. Half sail does it, or near enough to do little harm. */
  slow: 82,
  /** Damage to a skiff from crossing it straight at the skiff's top speed, */
  worst: 26,
  /** and the most one crossing does to any ship. */
  most: 38,
} as const;

export const LIGHT = {
  /** Seconds it takes to go round, and half the width of the beam in radians. */
  round: 48,
  half: 0.2,
  /** Damage a second to a skiff's sails, and the most one pass does to any. */
  burns: 5,
  most: 18,
  /** Share of that with the sails furled, as they are at anchor. */
  furled: 0.35,
} as const;

export const ENGINE = {
  /** Seconds from one pull to the next. Half of it is the push. */
  round: 64,
  /** How fast the water goes at its fastest. A cutter with way on always goes faster. */
  flow: 26,
} as const;

/** Things that live out there. Each is a rule more than a monster. */
export const BEASTS = {
  follower: {
    name: "The follower",
    about:
      "Something big has noticed you've got food, and it's following you. It's very polite about the distance.",
  },
  hush: {
    name: "The hush",
    about:
      "A patch of sea with no wind in it. It wanders around. Sail in, and you'll be rowing out.",
  },
  visitor: {
    name: "The island that isn't",
    about:
      "Some days it's an island. There's good stuff on it, but it leaves at dusk, and it won't wait for you to get off.",
  },
} as const;
export type BeastKind = keyof typeof BEASTS;
export const BEAST_KINDS = Object.keys(BEASTS) as BeastKind[];

/** What they do. *Start values*, distances in world units, times in days unless they say otherwise. */
export const FOLLOWER = {
  /** Provisions aboard that it can smell, and as few as it stays for. */
  likes: 18,
  stays: 6,
  /** Units a second. A skiff in a good wind is faster. */
  speed: 92,
  /** How far behind it keeps, how near it has to be to eat, and how far off it loses a ship. */
  keeps: 230,
  near: 420,
  loses: 1300,
  /** Days between helpings, and provisions in each. */
  eats: [0.14, 0.3],
  helping: [1, 2],
  /** Provisions thrown to it that make a friend of it, for so many days, */
  fill: 4,
  fond: 1,
  /** and what it brings up from below meanwhile, this often. */
  brings: ["salvage", "glow"],
  every: 0.28,
  days: [0.8, 1.6],
} as const;

export const HUSH = {
  reach: 650,
  /** Share of the wind left inside. It comes back over the last `rim` of the way out. */
  wind: 0.08,
  rim: 0.2,
  /** Share of top speed the crew can row at, whatever the wind does. Only here do they have to. */
  oars: 0.15,
  /** Units a second. */
  pace: 16,
  days: [1, 2.5],
  /** It wanders at least these distances from hub and edge: near neither home nor the edge. */
  between: [7392, 4368],
} as const;

export const VISITOR = {
  /** How big it is to look at. It can be worked from as far off as any other site. */
  size: 120,
  /** What there is on it, and how likely each is. */
  has: { glow: 2, ore: 2, garden: 1 },
  /** Days before dusk that it says so. */
  warns: 0.1,
  /** It only comes in the first part of a day, or there would be no time to work it. */
  comes: 0.3,
  /** How far it takes anybody who is still there. */
  carries: [1700, 2600],
} as const;

/** Machinery nobody switched off. It works for whoever feeds it. */
export const RELICS = {
  stiller: {
    name: "The stiller",
    about: "An old machine. While it's fed, the current in this region barely moves.",
    eats: "metal",
    amount: 4,
    days: 4,
  },
  bellows: {
    name: "The bellows",
    about:
      "An old machine. While it's fed, the wind in this region blows the way you're going. Turn, and it comes around after you.",
    eats: "glow",
    amount: 2,
    days: 3,
  },
  ear: {
    name: "The ear",
    about:
      "An old machine. While it's fed, it listens to this region, and puts whatever it hears on your chart.",
    eats: "salvage",
    amount: 2,
    days: 3,
  },
} as const satisfies Record<
  string,
  { name: string; about: string; eats: Good; amount: number; days: number }
>;
export type RelicKind = keyof typeof RELICS;
export const RELIC_KINDS = Object.keys(RELICS) as RelicKind[];

export const MACHINERY = {
  /** How likely a meal is to make one cough up the part a nuclear engine takes, for whoever has none. */
  part: 0.3,
  /** Anchor within this distance to feed one. */
  reach: 190,
  /** As many meals as one can have in it at once. */
  meals: 3,
  /** Share of the current the stiller leaves, */
  still: 0.2,
  /** and the days over which it all comes back, so that nobody is caught out by it. */
  fades: 0.2,
  /** How fast the wind from the bellows comes round, in radians a second, and the least it blows. */
  comesRound: 0.5,
  blows: 0.9,
} as const;

export const RIM_SEA = {
  /** How many of each there are in a region, from least to most, by band. */
  hazards: { easy: [0, 0], middling: [0, 1], hard: [1, 3] },
  relics: { easy: [0, 0], middling: [0, 1], hard: [1, 1] },
  /** Beasts on the planet at once. */
  beasts: 3,
  /** Another one turns up this many times a day, while there is room for it. */
  comings: 1.5,
  /** How far beyond its reach a hazard is seen, and how far off a relic is. */
  sight: { hazard: 1000, relic: 900 },
  /** How far off each beast is seen, */
  seen: { follower: 700, hush: 1100, visitor: 1900 },
  /** how far off it turns up, and how far off it is forgotten. */
  appears: [2150, 3000],
  forgotten: 6500,
  /** Clear water between the reach of a hazard and any coast, any harbour and any other hazard, */
  clear: { coast: 60, port: 250, other: 120 },
  /** and around a relic, to a coast, a site or another relic. */
  apart: { coast: 260, site: 450, relic: 900 },
  /** All of it keeps at least these distances from hub and edge. */
  between: [6888, 2016],
} as const satisfies {
  hazards: Record<Band, readonly [number, number]>;
  relics: Record<Band, readonly [number, number]>;
  beasts: number;
  seen: Record<BeastKind, number>;
  [more: string]: unknown;
};
