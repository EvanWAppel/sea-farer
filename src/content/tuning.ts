/** Every number a playtest might change. Distances are world units, times are game seconds. */

export const TICKS_PER_SECOND = 30;
export const DAY_SECONDS = 240;

/** Longest planet name; anything past it is ignored. */
export const SEED_LENGTH = 40;

export const DISC = {
  radius: 12_000,
  /** No land beyond this share of the radius: past it is only current and edge. */
  landLimit: 0.88,
};

export const REGIONS = {
  rings: [
    { ring: "inner", count: 5, at: 0.27 },
    { ring: "middle", count: 8, at: 0.52 },
    { ring: "rim", count: 10, at: 0.77 },
  ],
  minIslands: 4,
  maxIslands: 6,
  /** Open water guaranteed between any two coasts. */
  minChannel: 320,
} as const;

export const ISLANDS = {
  hubSize: 620,
  mainSize: [260, 340],
  size: [90, 210],
  /** How far from a region's centre its main island and the others may be. */
  mainSpread: 800,
  spread: 2400,
  coastPoints: 40,
} as const;

export const CURRENT = {
  base: 3,
  rim: 125,
  /** Higher keeps the inner sea calm and the edge abrupt. */
  steepness: 12,
  /** Sideways share, so the sea spirals out instead of running straight. */
  swirl: 0.35,
  /** An anchor drags in anything faster. */
  anchorLimit: 45,
};

export const WIND = { min: 0.6, max: 1 };

/** Share of full speed by angle off the wind, in degrees. 0 is straight into it. */
export const SAIL_POWER: readonly (readonly [number, number])[] = [
  [0, 0.2],
  [35, 0.32],
  [60, 0.74],
  [90, 0.95],
  [115, 1],
  [150, 0.88],
  [180, 0.74],
];

export const SAILBOAT = {
  /** Units a second with full sail, best angle, strongest wind. */
  speed: 90,
  /** Share of speed at furled, half and full sail. */
  sails: [0, 0.55, 1],
  /** Radians a second at full speed. */
  turn: 1.15,
  /** Share of the turn rate left at a standstill: someone gets the oars out. */
  oars: 0.35,
  /** Seconds to close most of the gap to a new speed or turn. */
  gather: 2.4,
  coast: 3.6,
  helm: 0.25,
  radius: 12,
};
