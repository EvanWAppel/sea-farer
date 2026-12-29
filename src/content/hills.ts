import type { ThemeId } from "./themes";

/**
 * The lie of the land (T-L01): how high islands rise, and how the chart draws it. All *start values*,
 * for Evan's eye. Heights are in feet and distances in world units, unless they say otherwise.
 */

/** What a region's theme does to its hills, against an island with nothing special about it. */
export interface Relief {
  /** How many times as high. */
  high: number;
  /** How many times as wide its ridges are: under 1 they are sharp, over 1 round. */
  wide: number;
  /** How far the ground strays from smooth, as a share of the island's reach. */
  rough: number;
  /** How cliffy its steep side is, from 0 to 1. */
  cliff: number;
}

export const RELIEF: Readonly<Record<ThemeId | "none", Relief>> = {
  none: { high: 1, wide: 1, rough: 0.05, cliff: 0.7 },
  pinewood: { high: 1, wide: 0.55, rough: 0.05, cliff: 0.6 },
  marsh: { high: 0.3, wide: 1.5, rough: 0.07, cliff: 0.1 },
  rock: { high: 1.55, wide: 0.8, rough: 0.075, cliff: 1 },
  gardens: { high: 0.75, wide: 1.25, rough: 0.03, cliff: 0.35 },
  shoals: { high: 0.4, wide: 1.1, rough: 0.08, cliff: 0.25 },
  ruins: { high: 0.95, wide: 0.9, rough: 0.055, cliff: 0.8 },
};

/** The shape of an island's hills. A pair is the least and the most of something. */
export const LAND_FORM = {
  /** The summit is this high times the island's reach to this power, before its theme has a say. */
  high: { times: 9, power: 0.55 },
  /** One peak, and another for each so much reach, up to so many. */
  peaks: { each: 260, most: 7 },
  /** How far out the peaks are, as shares of the way to the coast, */
  out: { summit: [0.26, 0.42], other: [0.15, 0.62] },
  /** how high the others are next to the summit, and how low the ground between two falls. */
  lesser: [0.5, 0.85],
  saddle: 0.72,
  /** Ridges running down from each peak to the coast, and how far they bend on the way, in turns. */
  spurs: [2, 4],
  bend: 0.07,
  /** How wide a ridge is, as a share of the reach of an island with one peak. */
  wide: 0.27,
  /** One valley, another for each so much reach, how deep they are cut, and how wide. */
  valleys: { each: 420, most: 6, deep: 0.62, wide: 0.1 },
  /** What there is of the land without its ridges, as a share of the summit. */
  low: 0.13,
  /** How much narrower everything is on the steep side, and wider on the other. */
  lean: 0.42,
  /** Waves that bend it all: how long, as a share of the reach, and how strong beside the others. */
  stray: [
    [0.95, 1.1],
    [0.7, 1],
    [0.42, 0.75],
    [0.24, 0.4],
  ],
  /** How far in from the coast the land has risen as far as it will: gentle side, then steep. */
  shore: [0.55, 0.2],
} as const;

/** How the hills are drawn. */
export const CONTOUR = {
  /** Feet from one line to the next, and how many lines to a heavy one. */
  every: 20,
  heavy: 5,
  /** The squares the height is taken in: this wide on an island of this reach, and wider by a power of it. */
  square: { wide: 9, reach: 130, power: 0.62 },
  /** How far the hand strays, as a share of the way to the next line. */
  hand: 0.2,
  /** The pen is lifted about this often along a line, in squares, for this many units. */
  lift: { every: [14, 40], gap: 4 },
  /** A line shorter than this many squares is left out. */
  least: 5,
  /** Pens: how strong, and how wide in pixels. */
  fine: { ink: 0.36, wide: 0.8 },
  strong: { ink: 0.5, wide: 1.4 },
  /** Close in, they get wider with the zoom, from this many pixels per world unit. */
  widen: 1.1,
  /** An island has none until it reaches this many pixels from its middle. */
  from: 20,
  /** Lines come in as they get this many pixels apart. */
  apart: [3, 6],
} as const;

/**
 * Short strokes down the steepest ground, broad where they start and fine where they end. Distances
 * are for an island whose squares are `CONTOUR.square.wide` across, and grow with the squares.
 */
export const HACHURE = {
  /** Only where it falls more than this, in feet for each unit, */
  slope: 1.7,
  /** pixels per world unit they come in between, */
  zoom: [0.4, 0.6],
  /** units from one to the next, and nearer together the steeper it is, down to this share of them, */
  gap: 3.4,
  closer: 0.6,
  /** with no fewer than this many together, */
  least: 4,
  /** how much of the way to the next line they go, */
  long: [0.45, 1],
  /** how wide they start, */
  wide: 0.55,
  /** and how strong they are. */
  ink: 0.55,
} as const;

/** The number at the summit. */
export const SPOT = {
  /** Pixels per world unit it comes in between. */
  zoom: [0.46, 0.52],
  /** In CSS pixels: the letters, the mark, the bare ground round them, and the room it all needs. */
  size: 11,
  mark: 2.6,
  round: 4,
  room: 16,
  ink: 0.85,
} as const;
