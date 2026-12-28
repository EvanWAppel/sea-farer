/**
 * Illustrations on the chart (D-063, T-H10 to T-H13): colours, sizes and the zooms they show at.
 * All *start values*, for Evan's eye. Distances are in world units unless they say otherwise.
 */

export const DRAWING = {
  /** Pixels per world unit. Nothing is drawn below `from`, and all of it is there by `full`. */
  zoom: { from: 0.24, full: 0.42 },
  /** How strong the pen and the wash are, from 0 to 1. */
  ink: 0.86,
  wash: 0.5,
  /** The pen's width in pixels: this much for each pixel per world unit, between these. */
  line: { perZoom: 1.1, min: 0.45, max: 1.1 },
  /** How far the hand strays, as a share of the size of what it is drawing. */
  wobble: 0.03,
} as const;

/** The washes. A region's theme may hand the drawings others (T-H12). */
export const WASH = {
  timber: "#4b7a58",
  reed: "#93a04e",
  water: "#7db4b2",
  rock: "#9c9b8e",
  ore: "#b3653a",
  soil: "#c8a166",
  crop: "#76a04c",
  shoal: "#4f8fa6",
  hulk: "#8c6a45",
  sand: "#e3cf96",
  roof: "#b4603c",
  thatch: "#c7a359",
  stone: "#a09d92",
  wood: "#a67b4b",
} as const;
export type WashId = keyof typeof WASH;
export type Washes = Readonly<Record<WashId, string>>;

/** Drawings of places to work. */
export const SITE_ART = {
  /** Nothing is drawn this near a site's own point, which is where its mark goes. */
  clear: 26,
  /** How far a drawing reaches from its middle: this share of the island's reach, between these. */
  spread: { share: 0.3, min: 30, max: 44 },
  /** Out at sea there is no island to go by. */
  atSea: 40,
  /** How far off the screen a site may be and still have part of its drawing on it. */
  margin: 130,
  /** How much fainter one is while it is shut or worked out. */
  spent: 0.5,
  timber: { trees: 12, tall: [13, 19], apart: 0.42 },
  fibre: { clumps: 7, tall: [9, 13], apart: 0.7 },
  ore: { stones: 10 },
  garden: { rows: 5 },
  fish: { count: 8, long: [11, 15] },
  wreck: { ribs: 7 },
} as const;

/** Buildings on an island that is held. */
export const SETTLEMENT = {
  /** One building's width: this share of the island's reach, between these. */
  size: { share: 0.14, min: 16, max: 26 },
  /** Places round the coast tried for it, starting from the one the island's number gives. */
  tries: 12,
  /** It keeps this many widths from a place to work, where it can, */
  clear: 6,
  /** and this far round, in turns, from due south, where the island's name is written. */
  name: 0.09,
  /** Where each part stands: along the shore, and inland of it, in widths. */
  slots: {
    harbour: [0, 0],
    yard: [2.5, 0],
    storehouse: [-1.5, 0.8],
    workshop: [0.7, 1.05],
    hall: [-0.5, 2.5],
    fort: [-3.7, 1.0],
  },
} as const;
