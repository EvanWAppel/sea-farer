import type { ThemeId } from "./themes";

/**
 * Illustrations on the chart (D-063, T-H10 to T-H13): colours, sizes and the zooms they show at.
 * All *start values*, for Evan's eye. Distances are in world units unless they say otherwise.
 */

/** Cut at a fixed scale, then fitted inside the island's southern slope. */
export const VILLAGE = {
  width: 144,
  oakWidth: 92,
  uphill: 0.32,
  maxScale: 1.65,
  drift: 0.86,
  smoke: 0.68,
} as const;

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
  /** What a drawing is painted out with before anything else: the bare land's own colour. */
  paper: "#f6ebcf",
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
  coal: { lumps: 9 },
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
    office: [1.7, 2.4],
  },
} as const;

/**
 * The land's own colour in each theme (T-H12): the paper under a thin wash. The hub's stays bare.
 * Light enough, all of them, that ink on them reads as it does on the paper.
 */
export const THEME_LAND: Readonly<Record<ThemeId, string>> = {
  pinewood: "#d9dfbd",
  marsh: "#dcdcae",
  rock: "#e0ddd3",
  gardens: "#e5eec6",
  shoals: "#f6e3ac",
  ruins: "#d9e7df",
};

/** The washes of each theme, for everything drawn in a region of it. */
export const THEME_WASH: Readonly<Record<ThemeId, Washes>> = {
  pinewood: {
    ...WASH,
    paper: THEME_LAND.pinewood,
    timber: "#2f6349",
    reed: "#7f9448",
    crop: "#5d8f4a",
    rock: "#8f958a",
  },
  marsh: {
    ...WASH,
    paper: THEME_LAND.marsh,
    timber: "#5f7d4c",
    reed: "#a1a53f",
    water: "#6ba598",
    soil: "#a99562",
    crop: "#8a9a45",
    sand: "#d6c88e",
  },
  rock: {
    ...WASH,
    paper: THEME_LAND.rock,
    timber: "#5a7a66",
    rock: "#8b8f95",
    stone: "#96989a",
    soil: "#b9a27a",
    water: "#8fb0b4",
    reed: "#9a9c66",
  },
  gardens: {
    ...WASH,
    paper: THEME_LAND.gardens,
    timber: "#4f8f58",
    reed: "#a2b455",
    crop: "#6db048",
    soil: "#cfa56a",
    water: "#7fc0b8",
  },
  shoals: {
    ...WASH,
    paper: THEME_LAND.shoals,
    timber: "#6f8a55",
    sand: "#e6c877",
    hulk: "#94683f",
    rock: "#b3aa92",
    water: "#74b7b9",
    shoal: "#3f93aa",
  },
  ruins: {
    ...WASH,
    paper: THEME_LAND.ruins,
    timber: "#3e7a70",
    reed: "#86a37a",
    water: "#5fb3ad",
    rock: "#8a99a0",
    stone: "#8f9fa3",
    soil: "#b5a584",
    crop: "#6aa37c",
  },
};

/**
 * What a theme scatters over its islands. A pair of numbers that isn't a range of sizes is how many
 * of a thing there are: so many for each `lot` of land, and no more than the second however much
 * land there is. Sizes are for a small island; a big one has everything bigger and less of it.
 */
export const THEME_ART = {
  /** Square world units. A small island is three or four of these, and a region's biggest thirty. */
  lot: 10_000,
  /** Things are this many times the size on an island of `grow.lots` lots as on one of `grow.from`. */
  grow: { from: 4, lots: 24, by: 1.6 },
  /** How far past an island's reach its drawing may go. */
  margin: 60,
  /** An island's drawing is kept in squares this far across, and only those on the screen are drawn. */
  square: 180,
  /**
   * The widest its lines go, in pixels: finer than `DRAWING.line.max`, as it sits behind everything
   * else on the land, and under a pixel, past which a line costs several times as much to draw.
   */
  pen: 0.9,
  /** Places tried for each thing wanted. */
  tries: 6,
  /**
   * The washes and the biggest things come in over this share of the way from `DRAWING.zoom.from`
   * to `full`, and everything else over the rest of it.
   */
  first: 0.5,
  /** The small things come in last, between `DRAWING.zoom.full` and this zoom. */
  fine: 0.6,
  clear: {
    /** Round the island's middle, where a flag may fly. */
    middle: 24,
    /** Past the edge of a site's drawing. */
    site: 4,
    /** Round a site out at sea. */
    atSea: 100,
    /** Round each place a building may stand, in the widths of one. */
    town: 1.5,
    /** Either side of due south, in turns, where the island's name is written just off the coast. */
    name: 0.07,
  },
  pinewood: { trees: [16, 110], tall: [11, 17], edge: 2 },
  marsh: {
    pools: [2.6, 18],
    wide: [9, 18],
    tufts: [6, 60],
    tall: [6, 9],
    sedge: [3, 36],
    long: [7, 11],
  },
  rock: {
    outcrops: [1.6, 14],
    long: [22, 40],
    boulders: [4.5, 40],
    size: [4.5, 9],
    scree: [3.4, 30],
    spill: [7, 11],
  },
  gardens: {
    terraces: [1.1, 9],
    wide: [26, 40],
    hedges: [2.2, 18],
    long: [20, 40],
    trees: [3.2, 28],
    tall: [12, 17],
  },
  shoals: {
    /** One bar of sand for about this much coast, */
    every: 95,
    most: 20,
    long: [32, 56],
    /** this far off it, */
    off: [9, 20],
    /** and this share of them with a hull's ribs on. */
    ribbed: 0.5,
    hull: [20, 28],
    dunes: [3.4, 30],
    wide: [14, 22],
    /** A grain of sand along the beach for about this much coast, and no more than this many. */
    grain: 8,
    grains: 260,
  },
  ruins: {
    wheels: [1, 8],
    across: [13, 21],
    pylons: [2, 16],
    tall: [14, 21],
    plates: [1.4, 12],
    wide: [10, 15],
    /** The light still on in them, and what it throws on the ground. */
    lit: "#27b3a8",
    glow: "#8fd6cc",
  },
} as const;

/** Mine drains around the shore, measured in world units from the waterline. */
export const RUNOFF = {
  reach: 465,
  drains: [
    [-2.86, 275, 41, -38],
    [-1.9, 175, 34, 28],
    [-0.69, 390, 65, 70],
    [-0.19, 287, 37, -40],
    [0.62, 214, 42, 36],
    [2.17, 338, 57, -58],
  ],
  silt: "#8b7439",
  sludge: "#51452e",
  coal: "#272d2a",
  sulphur: "#d4a141",
} as const;

/** Two river mouths. Lengths and current speeds are in world units and seconds. */
export const LOG_DRIFT = {
  mouths: [-0.48, 2.95],
  reach: 230,
  passage: 39,
  logs: 5,
  river: "#618d90",
  bark: "#935630",
  grain: "#e6b672",
  shadow: "#553927",
} as const;
