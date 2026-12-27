/** Every number a playtest might change. Distances are world units, times are game seconds. */

export const TICKS_PER_SECOND = 30;
export const DAY_SECONDS = 240;

/** Longest planet name; anything past it is ignored. */
export const SEED_LENGTH = 40;

export const DISC = {
  radius: 16_800,
  /** No land beyond this share of the radius: past it is only current and edge. */
  landLimit: 0.88,
};

export const REGIONS = {
  rings: [
    { ring: "inner", count: 5, at: 0.27 },
    { ring: "middle", count: 8, at: 0.52 },
    { ring: "rim", count: 10, at: 0.77 },
  ],
  minIslands: 8,
  maxIslands: 11,
  /** Open water guaranteed between any two coasts. */
  minChannel: 320,
} as const;

export const ISLANDS = {
  hubSize: 870,
  mainSize: [300, 420],
  size: [95, 240],
  /** How far from a region's centre its main island and the others may be. */
  mainSpread: 1100,
  spread: 3400,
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

export const WIND = { min: 0.6, max: 1 };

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

export const SKIFF = {
  /** Units a second with full sail, best angle, strongest wind. */
  speed: 126,
  /** Share of speed at furled, half and full sail. */
  sails: [0, 0.55, 1],
  /** Radians a second at full speed. */
  turn: 1.35,
  /** Share of the turn rate left at a standstill, when the crew rows the bow around. */
  oars: 0.17,
  /** Seconds to close most of the gap to a new speed or turn. */
  gather: 2.4,
  coast: 3.6,
  helm: 0.25,
  radius: 12,
  /** Weight it can carry. */
  hold: 40,
  hands: 3,
  maxHands: 5,
};

/** What fitted gear does. */
export const GEAR = { holdRoom: 20, sailSpeed: 1.15 };

/** Share of speed and turning lost with a full hold. */
export const FULL_HOLD = 0.25;

export const HULL = {
  max: 100,
  /** Hitting land slower than this does nothing. */
  gentle: 18,
  /** Damage from hitting land head on at a skiff's top speed. */
  worst: 55,
  /** Below this it lets in water, */
  holed: 35,
  /** losing this much a minute, */
  leak: 9,
  /** and sails at this share of its speed. */
  drag: 0.8,
  patch: { timber: 2, mends: 15, upTo: 50 },
  /** Hull mended in port by one timber. */
  perTimber: 8,
};

export const CREW = {
  /** Provisions one hand eats in a day at sea. */
  eats: 0.7,
  /** Share of speed and work left when hungry. */
  hungry: 0.7,
  /** Provisions it takes to sign on one more hand. */
  signOn: 5,
};

export const START = { provisions: 8, washedUp: 5 };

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
  /** Share of islands with one. */
  share: 0.8,
  /** How many each region has out at sea. */
  atSea: [2, 4],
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
  /** Always found near home. */
  starters: ["timber", "fibre", "ore", "garden"],
  /** How much a full site holds. */
  stock: { inner: [14, 22], middle: [20, 32], rim: [30, 44] },
  /** Days to fill up again from nothing. */
  recovers: 8,
} as const;

export const WORK = {
  /** Seconds for one hand to gather one of anything. */
  seconds: 9,
};

/** How a site takes to being worked. Its unease runs from 0 to 1. */
export const UNEASE = {
  /** How much you can take in one visit before it reaches 1. */
  patience: { inner: 10, middle: 9, rim: 8 },
  noticed: 0.4,
  uneasy: 0.75,
  /** Chance of a rare find with each load, when quiet, noticed and uneasy. */
  finds: [0, 0.2, 0.45],
  /** What turns up. */
  rare: { inner: ["salvage"], middle: ["salvage", "glow"], rim: ["glow"] },
  /** Chance of a strange trade with each load once it is uneasy. Certain at 1. */
  strikes: 0.12,
  /** Days left alone to go from 1 back to 0. */
  calms: 2,
  /** Days it stays shut after a strange trade. */
  shut: 3,
  /** Most strange trades you can have on your hands at once. */
  most: 3,
} as const;

/** Share of the day that is light. */
export const DAYLIGHT = 0.6;
