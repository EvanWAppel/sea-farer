/** Boats as they are drawn (T-L02): colours, and when each thing shows. All *start values*, for Evan's eye. */

/** What pushes a boat along. Only sail is in the game yet; the others are drawn ahead of M11. */
export const DRIVES = ["sail", "steam", "solar", "diesel", "nuclear"] as const;
export type Drive = (typeof DRIVES)[number];

/** Colours that mean nothing. Those that say whose a boat is are in `ink.ts`. */
export const BOAT_WASH = {
  /** Boards laid across the deck, benches and boxes. */
  wood: "#b98f5c",
  /** Roofs, and anything scrubbed. */
  pale: "#f0e2bd",
  /** Way down into the hold. */
  dark: "#4a4033",
  /** New boards over old holes. */
  patch: "#f3dfae",
  metal: "#a3adad",
  sack: "#d8c79a",
  bone: "#f3ead2",
  panel: "#3f6b80",
  /** Water where there should be none. */
  wet: "#8fbcb6",
  steam: "#f1ece0",
  soot: "#8d8a83",
} as const;

export const BOAT_ART = {
  /**
   * How close in each thing shows, in pixels for one unit of the drawing, of which a skiff is 33 long.
   * First there is an outline, a deck and a sail; then holes and guns; then whatever is on deck, and
   * the smallest things last. Those two go by the size of things on that hull, which on a big one are small.
   */
  from: { hurt: 0.68, deck: 0.72, fine: 1.05 },
  /** What a unit is on the battle map, near enough, where every hull is about as long as its hex. */
  battle: 0.95,
  /** The pen in pixels: this and so much for each pixel a unit, up to a most. */
  pen: { least: 0.66, perUnit: 0.32, most: 1.6 },
  /** Hulls kept as pictures: how many, and how much larger than life, unless there are `plenty` of pixels a unit. */
  sprites: { most: 40, sharp: 2, plenty: 8 },
  /** Points of hull below which each thing goes wrong, in order: patches and holes, turn about. */
  hurt: [92, 76, 58, 38, 18],
  /** How many sizes the pile on deck comes in, from a hold with anything in it to a full one. */
  loads: 4,
  /** Puffs in the air at once, seconds each lasts, how far it goes and how wide it gets, in units. */
  smoke: {
    steam: { puffs: 8, lasts: 4.5, far: 32, wide: [1.7, 4.6], thick: 1 },
    diesel: { puffs: 5, lasts: 2.6, far: 15, wide: [0.9, 2.2], thick: 0.9 },
  },
} as const;
