/**
 * The weather as it is drawn (T-1106). All *start values*, for Evan's eye. Sizes are in world units
 * unless they say pixels. Anything there are three of is for storms, weakest first.
 */

type ByStrength = readonly [number, number, number];

/** What goes for every pen in it when the player asks for stronger patterns. */
export const STRONG = { pen: 1.7, alpha: 1.6 } as const;

/** The bank of cloud round a storm, and the loose ones of a patch of cloud. */
export const PUFFS = {
  /** How wide one is, and how much more or less than that it can be. */
  wide: 300,
  varies: 0.3,
  /** From one to the next along the edge of a storm, in widths: side by side, and one below another, */
  apart: { x: 0.58, y: 0.3 },
  /** and how far in from the edge its middle is. */
  inset: 0.32,
  /** The worst have a second row behind the first. This much further in, in widths. */
  rows: [1, 1, 2],
  behind: 0.55,
  /** Loose ones are this much larger, */
  larger: 1.25,
  /** and a patch of cloud has one for about this much of it each way. */
  loose: 560,
  /** What is in them: paper, and greyer the worse it is. Loose ones first. */
  wash: ["#efe4c9", "#e9dfc6", "#cbc8b6", "#a3a89f"],
  /** How solid the paper in them is: loose, and round a storm. */
  pale: 0.5,
  solid: 0.66,
  /** How strongly the coasts under a storm are drawn again, over it. */
  coast: 0.6,
  /** The pen, in pixels, and for the shading this share of it. Then how strong the ink is: loose, and round a storm. */
  pen: 1.1,
  fine: 0.8,
  faint: 0.5,
  ink: 0.85,
} as const;

/** What is under a storm. */
export const UNDER = {
  /** How much of the ink the sea there is washed with. */
  dark: [0.06, 0.13, 0.21],
  rain: {
    /** Pixels from one lot of strokes to the next, near enough, and the share of them that are there. */
    gap: 78,
    share: [0.8, 0.7, 1],
    /** How many strokes there are to each, and how far each is beside and below the last. */
    together: [1, 2, 3],
    beside: 11,
    below: 13,
    long: [17, 25, 34],
    pen: [1, 1.2, 1.5],
    ink: [0.42, 0.55, 0.65],
    /** One in this many is a light one. */
    light: 4,
    /** How many times a second one falls, and how many pixels. */
    rate: 0.45,
    falls: 46,
    /** How far it leans the way the storm is going, next to how far it falls. */
    leans: 0.75,
  },
  /** Lines that wind round the middle of the worst. */
  whirl: { from: 3, arms: 4, lines: 3, ink: 0.34, pen: 1.3 },
  /** Lightning, in the worst: one bolt every so many seconds of the game, and for how many it is there. */
  bolts: { from: 3, every: 7, lasts: 0.5, tall: 210 },
} as const;

/** The arrows for where it is going, in pixels. A storm's have a feather for each strength. */
export const HEADING = {
  long: 58,
  head: 11,
  feather: 11,
  pen: 2,
  ink: 0.85,
  /** How many stand round a storm besides the one in its middle, and at what share of its reach. */
  round: 6,
  at: 0.52,
} as const;

/** On the whole chart, in pixels. */
export const MAPPED = {
  /** From the first island names to this zoom, fade from storm marks to the full drawing. */
  full: 0.07,
  /** One small patch of hatching. Limit its radius both in pixels and as a share of the storm. */
  mark: { radius: 5, share: 0.4, pen: 1.3, ink: [0.3, 0.4, 0.5] },
  /** Reuse the distant sky until it could have moved this many pixels. */
  drift: 0.45,
  /** Fewer than this many stamps are cheap to draw individually. */
  cacheAbove: 40,
  /** One bulge in the edge for so many units of it. */
  bulge: 520,
  cloud: { ink: 0.42, pen: 0.9, pale: 0.28 },
  storm: { ink: 0.85, pen: [1, 1.3, 1.7], pale: 0.36, dark: [0, 0.12, 0.24] },
  /** Lines of rain across one. */
  rain: [3, 6, 9],
  arrow: { gap: 2, long: 13, head: 5, pen: 1.4 },
} as const satisfies { rain: ByStrength; [part: string]: unknown };
