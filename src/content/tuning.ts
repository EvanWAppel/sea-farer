/** Every number a playtest might change. Distances are world units, times are game seconds. */

export const TICKS_PER_SECOND = 30;
/** Slow things, like eating and regrowing, are worked out this often. */
export const SLOW_TICKS = TICKS_PER_SECOND / 2;
export const DAY_SECONDS = 240;

/** Longest planet name; anything past it is ignored. */
export const SEED_LENGTH = 40;
export const PLAYER_NAME_LENGTH = 40;

/** How many games the browser keeps. With fewer, whatever is in the last ones would be out of reach. */
export const PLACES = 5;

export const RADIUS = { rim: 46_500, deep: 28_750, inner: 12_450 };
/** Fair-weather survey of the approaches between shelves. */
export const CROSSING = {
  days: 23,
  departures: 41,
  steerEvery: 6,
  refreshSeconds: 5,
  nearby: 4000,
  timeoutSeconds: 1800,
} as const;

export const DISC = {
  radius: RADIUS.rim + 5000,
  /** Water left between land and the edge. */
  landLimit: 2016,
  /** Clearances from the edge for the pilot and for choosing a destination. */
  brink: 2688,
  /** Close enough to see the fall, with time to turn before the pull begins. */
  edge: 3360,
  cautious: 3696,
  swift: 3024,
  lull: 336,
  duel: 2520,
  survey: 3360,
};

export type Band = "easy" | "middling" | "hard";

export const DIFFICULTY = {
  easyThrough: 2,
  middlingThrough: 4,
  hub: 9,
  home: 0,
  deep: 7,
  inner: 8,
} as const;

export const REGIONS = {
  rings: [
    { ring: "inner", count: 4, turn: 1 / 6 },
    { ring: "deep", count: 8, turn: -1 / 6 },
    { ring: "rim", count: 12, turn: 0 },
  ],
  /** Counted turnwise from home, so this is three seas widdershins (P6). */
  audible: 9,
  /** Bring the long diagonal from this rim sea to its deep neighbour into sailing range. */
  inset: { step: 8, by: 3400 },
  minIslands: 8,
  maxIslands: 10,
  deep: [1, 2],
  /** Open water guaranteed between any two coasts, */
  minChannel: 320,
  /** and between two in different regions, which is what makes each region's islands a cluster. */
  strait: 2300,
  /** How far from the middle of a region its hazards and relics may be. */
  waters: 2700,
} as const;

/** Pairs of frozen sea ids, easier first on the rim, turnwise in the inner circle. */
export const STOPOVERS = {
  gaps: [
    [14, 15],
    [16, 17],
    [17, 18],
    [18, 19],
    [24, 23],
    [22, 21],
    [21, 20],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 1],
  ],
  islands: [3, 4],
  spread: 675,
  seed: "Brim Proper:stopovers",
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
  base: 14,
  rim: 175,
  high: 145,
  width: 16800,
  fade: [1600, 2600],
  /** Higher keeps the inner sea calm and the edge abrupt. */
  steepness: 12,
  /** An anchor drags in anything faster. */
  anchorLimit: 63,
} as const;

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
  bare: 18000,
  /** How many points its outline has, and how many to either side each is smoothed over. */
  points: 72,
  smooth: 4,
  /** How far its edge wanders, on top of that. */
  wobble: 60,
  ocean: {
    short: 1500,
    inner: (RADIUS.inner + RADIUS.deep) / 2,
    outer: (RADIUS.deep + RADIUS.rim) / 2,
  },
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
  /** Seconds of warning at the current sailing speed, */
  warning: 1,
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
  swing: { wide: [2.6, 0.55, 17300], quick: [0.7, 2.9, 5500] },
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

export const PILOT = {
  /** Seconds ahead to allow for a loaded ship to turn away from the fall. */
  turnAway: 6,
  /** Room for the helm to answer on the hubward side of a rim passage. */
  oceanRoom: 600,
  /** Share of the best speed to count on when beating back from the rim. */
  windward: 0.2,
  /** A quarter turn round the island calls for a fresh choice of side. */
  newBearing: Math.PI / 2,
  /** Change sides only for a saving of at least this share of the time left. */
  saving: 0.7,
  /** Allow for turns and lost speed on each stretch along the coast. */
  arcTime: 1.5,
  headStart: 0.3,
  /** Range and precision of the search for a pair of balanced tacks. */
  driftWeight: 4,
  refinements: 6,
  /** Leave room for the slower helms when beating along a coast. */
  closeLook: 300,
  slowLook: 350,
  slowTurn: 1,
  /** At low speed a sluggish helm needs extra warning to get the bow round. */
  slowSpeed: 20,
  slowStartLook: 400,
  crawl: 4,
  minDrive: 0.3,
  /** Near the wind, favour a course that can also make good the return tack. */
  beating: 1,
  aim: 0.3,
  /** Units per second lost for each radian of turn. */
  turnCost: 7,
  closeTurnCost: 12,
  tolerance: 0.08,
  closeTolerance: 0.04,
};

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
  fine: 0.009,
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
   * how far from its middle they may be, and how far off any coast they are. In tougher waters that
   * leaves room for a hazard beside them.
   */
  spread: { easy: 1800, middling: 2600, hard: 2600 },
  clear: { easy: 260, middling: 520, hard: 520 },
  /** Clear water between a site at sea and any coast. */
  offshore: 260,
  /** How likely each kind is, by band. */
  onLand: {
    easy: { timber: 3, fibre: 3, ore: 3, garden: 2 },
    middling: { timber: 2, fibre: 2, ore: 3, garden: 2, glow: 1 },
    hard: { timber: 1, fibre: 1, ore: 2, garden: 1, glow: 3 },
  },
  inWater: {
    easy: { fish: 3, wreck: 2 },
    middling: { fish: 2, wreck: 2, glow: 1 },
    hard: { fish: 1, wreck: 2, glow: 2 },
  },
  /**
   * Which of those on land give fuel instead, settled once all the rest is: this share of the ore,
   * by whether it is bare rock there, and this share of everything, by band. Home's own never do.
   */
  fuel: {
    coal: { rock: 0.36, elsewhere: 0.15 },
    oil: { easy: 0, middling: 0.04, hard: 0.16 },
  },
  /** What the home island always has on its coast, whatever its region is like, */
  homeLand: ["timber", "fibre", "ore", "garden"],
  /** and what lies this far off it. */
  homeSea: "fish",
  homeOff: 260,
  /** What is always somewhere out at sea in its region: muskets take salvage, and a skiff can't leave. */
  homeWaters: "wreck",
  /** How much a full site holds, */
  stock: { easy: [14, 22], middling: [20, 32], hard: [30, 44] },
  /** and one of home's, which are safe and so hold less. */
  homeStock: [10, 12],
  /**
   * The ones beside a hazard, on planets made since there were hazards: four to six times what an
   * easy one holds, and that many loads before one minds.
   */
  rich: { stock: { middling: [72, 90], hard: [90, 108] }, patience: 40 },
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

export const WORK = {
  /** Seconds for one hand to gather one of anything. */
  seconds: 9,
};

/** How a site takes to being worked. Its unease runs from 0 to 1. */
export const UNEASE = {
  /** How much you can take in one visit before it reaches 1. */
  patience: { easy: 12, middling: 11, hard: 10 },
  noticed: 0.35,
  uneasy: 0.6,
  /** Chance of a rare find with each load, when quiet, noticed and uneasy. */
  finds: [0, 0.2, 0.45],
  /** What turns up. */
  rare: { easy: ["salvage"], middling: ["salvage", "glow"], hard: ["glow"] },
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

/** O2b. Hull lost over a shelf-to-shelf passage at the usual pace. */
export const ROUGH = {
  turnDays: 0.5,
  inset: 100,
  spared: 1,
  hull: { skiff: 0, cutter: 1, sloop: 2, brig: 3, frigate: 6, leviathan: 6 },
  drive: { horse: 1, sail: 0, steam: 1, solar: 1, diesel: 2, nuclear: 2 },
  strakes: 1,
  speed: [1, 0.8, 0.65, 0.5, 0.35, 0.35, 0.35],
  loss: [0, 55, 110, 200, 320, 480, 640],
  usual: 73,
  /** Share charged for time in the crossing even without making headway. */
  time: 0.03,
} as const;

/** The following wind reaches full strength at the border. */
export const FOLLOWING = { fade: 600, strength: 0.8 } as const;
