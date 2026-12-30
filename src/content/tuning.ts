/** Every number a playtest might change. Distances are world units, times are game seconds. */

export const TICKS_PER_SECOND = 30;
export const DAY_SECONDS = 240;

/** Longest planet name; anything past it is ignored. */
export const SEED_LENGTH = 40;
export const PLAYER_NAME_LENGTH = 40;

/** How many games the browser keeps. With fewer, whatever is in the last ones would be out of reach. */
export const PLACES = 5;

export const DISC = {
  radius: 16_800,
  /** No land beyond this share of the radius: past it is only current and edge. */
  landLimit: 0.88,
};

export const REGIONS = {
  rings: [
    { ring: "inner", count: 5, at: 0.28 },
    { ring: "middle", count: 8, at: 0.54 },
    { ring: "rim", count: 10, at: 0.78 },
  ],
  /** How far in or out of its ring a region can be pushed to make room, as a share of the disc's radius. */
  give: 0.05,
  /** How far apart the middles of two regions would like to be: half of it each, and more for a continent's. */
  room: { usual: 2750, continent: 3300, hub: 1900 },
  /** Rounds of pushing them apart. */
  rounds: 80,
  minIslands: 8,
  maxIslands: 11,
  /** Open water guaranteed between any two coasts, */
  minChannel: 320,
  /** and between two in different regions, which is what makes each region's islands a cluster. */
  strait: 2300,
  /** How far from the middle of a region its hazards and relics may be. */
  waters: 2700,
} as const;

export const ISLANDS = {
  hubSize: 870,
  mainSize: [300, 420],
  size: [95, 240],
  /** How far from a region's centre its main island and the others may be. */
  mainSpread: 700,
  spread: 1800,
  coastPoints: 40,
} as const;

export const CURRENT = {
  base: 4.2,
  rim: 175,
  /** Higher keeps the inner sea calm and the edge abrupt. */
  steepness: 12,
  /** Sideways share, so the sea spirals out instead of running straight. */
  swirl: 0.35,
  /** An anchor drags in anything faster. */
  anchorLimit: 63,
};

/** The sea by how deep it is, shallowest first. What each hull can sail is its `draft` in `hulls.ts`. */
export const DEPTHS = ["shallow", "deep", "ocean"] as const;
export type Depth = (typeof DEPTHS)[number];

/** Where it is how deep. All of it follows from where the land is, and none of it is saved. */
export const SHELF = {
  /** Shallow for this far off any coast, and round any place to work out at sea. */
  coast: 300,
  site: 260,
  /** A shelf comes in between its islands no closer than this share of the farthest it gets anywhere. */
  least: 0.6,
  /** A region with next to nothing in it, which only an edited save has, is shallow this far out. */
  bare: 6000,
  /** How many points its outline has, and how many to either side each is smoothed over. */
  points: 72,
  smooth: 4,
  /** How far its edge wanders, on top of that. */
  wobble: 60,
  /**
   * The ocean begins this far short of the shelves at the rim, but never nearer the hub or farther
   * from it than these shares of the disc's radius.
   */
  ocean: { short: 1500, between: [0.55, 0.68] },
} as const;

/**
 * What water too deep for a ship does to it, by how many bands too deep it is. *Start values*: 1200
 * units across is a fright on a good wind, and 2600 is the end of anything.
 */
export const TOO_DEEP = {
  /** Share of its speed left, */
  speed: [1, 0.5, 0.35],
  /**
   * and points of hull lost a second by a skiff. A faster ship loses more, as it is out there for
   * less time: what counts is how far it is across, and no hull is tough enough to help.
   */
  wears: [0, 2.5, 4.5],
  /** Share of that at anchor. */
  anchored: 0.4,
  /** Seconds of warning, at top speed, before a heading leads into it, */
  warning: 6,
  /** looking at this many places on the way there, evenly spaced, */
  looks: 3,
  /** once the ship is going at least this fast. */
  going: 8,
} as const;

export const RIM = {
  /** Seconds of warning before a course leads somewhere there is no way back from, */
  warning: 14,
  /** and before it leads somewhere an anchor won't hold. */
  last: 6,
};

export const WIND = {
  min: 0.6,
  max: 1,
  /** Two slow waves turn it: how far in radians, how fast by the day, and over what distance. */
  swing: { wide: [1.1, 1.3, 7300], quick: [0.7, 2.9, 5500] },
  /** Two more change its strength, by this share of the way from min to max. */
  gust: { wide: [0.3, 2.1, 6400], quick: [0.2, 5.3, 3800] },
} as const;

/** Degrees either side of straight into the wind where the sails go slack. */
export const NO_SAIL = 45;

/**
 * Share of full speed by degrees outside the no-sail zone, as a fraction of the way from its edge
 * (0) to dead astern (1). Best with the wind right behind.
 */
export const SAIL_POWER: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.06, 0.42],
  [0.33, 0.78],
  [0.66, 0.93],
  [1, 1],
];

/** How every ship handles. What differs between hulls is in `hulls.ts`. */
export const HELM = {
  /** Share of speed at furled, half and full sail. */
  sails: [0, 0.55, 1],
  /** Share of the turn rate left at a standstill, when the crew rows the bow around. */
  oars: 0.17,
  /** Seconds to close most of the gap to a new speed or turn. */
  gather: 2.4,
  coast: 3.6,
  helm: 0.25,
  /** Share of full speed at which it answers the helm completely, */
  grip: 0.6,
  /** and the most it keeps after hitting land. */
  scrape: 0.25,
};

/** Sails and rigging, from 100 down to 0, which is ribbons. */
export const RIG = {
  max: 100,
  /** Share of speed left with none. */
  bare: 0.35,
  /** How much of it one of what it is mended with makes good, in port. */
  per: { canvas: 12, metal: 15 },
};

export const FLEET = {
  /** The most ships kept at home, and at any other island with a harbour. */
  home: 4,
  away: 2,
  /** Share of a ship's worth paid for it, sound. Fittings aboard add this share of their goods. */
  sells: 0.5,
  /** Hands who go with a prize, as a share of the least it needs. They sail it home slowly. */
  prize: 0.5,
  pace: 0.5,
};

/** Share of speed and turning lost with a full hold. */
export const FULL_HOLD = 0.25;

export const HULL = {
  max: 100,
  /** Hitting land slower than this does nothing. */
  gentle: 18,
  /** Damage from hitting land head on at a skiff's top speed. */
  worst: 55,
  /** How sharply damage grows with speed. */
  curve: 1.3,
  /** The most one hit can do, whatever is aboard: a sound ship always gets a second chance. */
  mostAtOnce: 80,
  /** Below this it lets in water, */
  holed: 35,
  /** losing this much a minute, */
  leak: 9,
  /** and sails at this share of its speed. */
  drag: 0.8,
  /** Below this it is about to go down, which is worth one more warning. */
  sinking: 10,
  /** A patch needs the boat going no faster than `still`. */
  patch: { timber: 2, mends: 15, upTo: 50, still: 10 },
  /** Hull mended in port by one timber. */
  perTimber: 8,
};

export const CREW = {
  /** Provisions one hand eats in a day at sea. */
  eats: 0.7,
  /** Days of food the best load leaves room for, when cargo changes ships. */
  packs: 3,
  /** Days of food kept aboard when everything is put ashore on an island. */
  keeps: 1.5,
  /** Share of speed and work left when hungry. */
  hungry: 0.7,
  /** Share of speed left with nobody to spare: it falls to this as hands run short of the least. */
  short: 0.2,
  /** Provisions it takes to sign on one more hand. */
  signOn: 5,
};

export const START = {
  provisions: 8,
  washedUp: 5,
  hands: 3,
  coin: 10,
  /**
   * Coal aboard a steamer to begin with, and in the one you wash up in. With more, it is armed long
   * before anybody who sails: a unit is most of a minute at full ahead.
   */
  coal: 4,
  coalWashedUp: 3,
};

/** Where a new boat waits off its island. */
export const BERTH = {
  /** Clear of the coast by this much. */
  off: 50,
  /** Up to this far in radians either side of downwind, */
  lean: 1.2,
  /** wherever there is most open water, looking this far, */
  look: 3000,
  /** if it is worth this much for each of four steps away from downwind. */
  step: 100,
  /**
   * There has to be this much of it, or it looks farther round than that, though no farther than a
   * side the wind will still take it away from.
   */
  room: 750,
  far: 1.9,
  /** Never beside a place to work, if the coast allows: this much past a site's reach. */
  clear: 30,
  /**
   * When every side that leans downwind is beside one, it looks all the way round, this far apart
   * in radians: under two degrees, so that a gap a few degrees wide between two sites is found.
   */
  fine: 0.03,
};

/** How near an island's coast counts as being at it, when anchored. */
export const LANDING = 190;

export const SIGHT = {
  /** How far off an island's coast can be seen, */
  island: 1500,
  /** and a place to work. */
  site: 750,
};

export const SITES = {
  /** Anchor within this distance to work a site. */
  reach: 190,
  /**
   * No two are put closer than this. More than twice the reach, so a ship is never beside two.
   * Home's own five are the exception: home always has them all, so on a small home island they
   * are as far apart as they will go, which is still more than twice the reach.
   */
  apart: 400,
  /**
   * An island's sites are spread evenly round its coast, each up to this share of the gap between
   * two of them to either side of its place.
   */
  jitter: 0.2,
  /**
   * How many arrangements are tried before settling for the roomiest: of an island's sites, of
   * home's four on its coast, and of the shoal off it. Each try draws from the planet's generator,
   * so change one and the sites of every planet move.
   */
  tries: { island: 12, home: 40, shoal: 120 },
  /** An island reaching this far from its middle has two, three and four. A smaller one has one. */
  sizes: [240, 290, 335],
  /** How much less likely a kind is for each of it the island already has. */
  again: 0.2,
  /** How many each region has out at sea. */
  atSea: [2, 4],
  /**
   * how far from its middle they may be, and how far off any coast they are. In the outer rings that
   * leaves room for a hazard beside them.
   */
  spread: { inner: 1800, middle: 2600, rim: 2600 },
  clear: { inner: 260, middle: 520, rim: 520 },
  /** Clear water between a site at sea and any coast. */
  offshore: 260,
  /** How likely each kind is, by ring. */
  onLand: {
    inner: { timber: 3, fibre: 3, ore: 3, garden: 2 },
    middle: { timber: 2, fibre: 2, ore: 3, garden: 2, glow: 1 },
    rim: { timber: 1, fibre: 1, ore: 2, garden: 1, glow: 3 },
  },
  inWater: {
    inner: { fish: 3, wreck: 2 },
    middle: { fish: 2, wreck: 2, glow: 1 },
    rim: { fish: 1, wreck: 2, glow: 2 },
  },
  /**
   * Which of those on land give fuel instead, settled once all the rest is: this share of the ore,
   * by whether it is bare rock there, and this share of everything, by ring. Home's own never do.
   */
  fuel: {
    coal: { rock: 0.36, elsewhere: 0.15 },
    oil: { inner: 0, middle: 0.04, rim: 0.16 },
  },
  /** What the home island always has on its coast, whatever its region is like, */
  homeLand: ["timber", "fibre", "ore", "garden"],
  /** and what lies this far off it. */
  homeSea: "fish",
  homeOff: 260,
  /** What is always somewhere out at sea in its region: muskets take salvage, and a skiff can't leave. */
  homeWaters: "wreck",
  /** How much a full site holds, */
  stock: { inner: [14, 22], middle: [20, 32], rim: [30, 44] },
  /** and one of home's, which are safe and so hold less. */
  homeStock: [10, 12],
  /**
   * The ones beside a hazard, on planets made since there were hazards: four to six times what an
   * inner one holds, and that many loads before one minds.
   */
  rich: { stock: { middle: [72, 90], rim: [90, 108] }, patience: 40 },
  /** Days to fill up again from nothing. */
  recovers: 8,
} as const;

/** What the crew calls places (`nicknames.ts`). */
export const NICKNAMES = {
  /**
   * How often a name is made again because it was taken, or said one word twice, before giving up.
   * There are several names for every place a save can hold, so it never gets near this.
   */
  tries: 1000,
};

/**
 * How sites were scattered before version 10: one on this share of islands, the basics on the four
 * nearest home. Not for tuning: a version 1 save still gets its sites this way. Regions were wider
 * then, and `spread` is how far their islands lay from the middle, for whatever an old planet is given.
 */
export const OLD_SITES = {
  spread: 3400,
  share: 0.8,
  starters: ["timber", "fibre", "ore", "garden"],
  atSea: [2, 4],
  offshore: 260,
} as const;

export const WORK = {
  /** Seconds for one hand to gather one of anything. */
  seconds: 9,
};

/** How a site takes to being worked. Its unease runs from 0 to 1. */
export const UNEASE = {
  /** How much you can take in one visit before it reaches 1. */
  patience: { inner: 12, middle: 11, rim: 10 },
  noticed: 0.35,
  uneasy: 0.6,
  /** Chance of a rare find with each load, when quiet, noticed and uneasy. */
  finds: [0, 0.2, 0.45],
  /** What turns up. */
  rare: { inner: ["salvage"], middle: ["salvage", "glow"], rim: ["glow"] },
  /** Chance of a strange trade with each load once it is uneasy. Certain at 1. */
  strikes: 0.2,
  /** Days with nobody anchored beside it to go from 1 back to 0. */
  calms: 2,
  /** Days it stays shut after a strange trade. */
  shut: 3,
  /** Most strange trades you can have on your hands at once. */
  most: 3,
} as const;

/** Share of the day that is light. */
export const DAYLIGHT = 0.6;
