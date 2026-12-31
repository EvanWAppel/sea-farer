import type { Depth } from "./tuning";

/**
 * How the edges between shallow, deep and ocean are drawn (T-1004). All *start values*. Sizes are in
 * pixels unless they say otherwise.
 */

export const EDGE_ART = {
  /**
   * An edge by how deep it is on the far side of it: how wide the line is and how strong, about how far
   * apart the strokes down its deep side are, how long, and how wide and strong.
   */
  deep: {
    wide: 1,
    ink: 0.7,
    apart: 6,
    long: [2, 8],
    stroke: 0.8,
    strokeInk: 0.5,
  },
  ocean: {
    wide: 1,
    ink: 0.7,
    apart: 6,
    long: [4, 13],
    stroke: 0.8,
    strokeInk: 0.5,
  },
  /** One that the ship can't cross is this much heavier. */
  heavy: { wide: 2.6, ink: 1, stroke: 1.1, strokeInk: 0.8, long: 1.4 },
  /** And with stronger patterns, everything is. */
  strong: 1.5,
  /**
   * Sand, as dots on the shallow side of an edge, thicker toward it. No coast has any, so no shelf is
   * taken for land. This many to each stroke, as far in as this.
   */
  sand: { each: 2, deep: 30, wide: 1.3, ink: 0.55 },
  /** On the whole chart everything is this much smaller. */
  whole: 0.6,
  /** Strokes stray this far from being evenly apart, as a share of that. */
  stray: 0.3,
  /** The line round a shelf that the ship can't get to, on the whole chart. */
  faint: { ink: 0.7, dash: [3, 4] },
  /** No sounding is written this near to one. */
  clear: 26,
  /** How many points each line is drawn by, between two that the rules have. */
  points: 6,
  /** Radius covered by each set of points, in world units. */
  radius: 9000,
  words: {
    size: 14,
    ink: 0.95,
    /** Room between letters, as a share of their size. */
    spaced: 0.14,
    /** How far from the line its middle runs, */
    off: 17,
    /** and about how far it is from one to the next. */
    apart: 620,
    /** Clear of strokes on either side of it. */
    clear: 8,
  },
} as const;

/**
 * The numbers on the sea, in fathoms, from where it is shallowest to where it is deepest, and how
 * strong they are: stronger where the water is darker, so that all can be read as well.
 */
export const SOUNDINGS: Record<Depth, { from: number; to: number; ink: number }> = {
  shallow: { from: 2, to: 12, ink: 0.4 },
  deep: { from: 24, to: 90, ink: 0.44 },
  ocean: { from: 110, to: 480, ink: 0.52 },
};
/** This share of those in the ocean aren't a number, as the line ran out first. */
export const NO_BOTTOM = { share: 0.3, text: "no bottom" } as const;
