/** Numbers for fights on hexes. *Start values*, to be tuned by `pnpm fights` (T-309). */

export const FIELD = {
  /** Hexes from the middle of the map to its edge. */
  radius: 6,
  /** World units between the middles of two neighbouring hexes. */
  hex: 75,
  /** Hexes between the two sides at the start. */
  apart: 5,
  /** Current slower than this, in units a second, doesn't move ships about in a fight. */
  slack: 12,
  /** Faster than that, it moves every ship one hex each time this much current has gone by. */
  drift: 60,
};

export const MOVE = {
  turn: 1,
  /** Cost to go one hex ahead, by how many sixths of a circle the bow is off the wind's source. */
  ahead: [null, 2, 1, 1],
} as const;

export const MUSKETS = {
  range: 4,
  /** Chance that one musket hits, at one hex away and up. */
  chance: [0.6, 0.48, 0.34, 0.2],
  /** Added when the smoke blows toward the target, taken away when it blows back. */
  smoke: 0.08,
  /** Share of the hands that can fire past the bow or stern; the whole crew fires to the side. */
  ends: 0.5,
  /** Rig lost by a skiff for each hit on the sails. */
  rig: 7,
  /** Chance that a hit on the crew puts a hand out of the fight for good. */
  fells: 0.4,
};

export const BRACE = {
  /** Share of incoming shots that still hit. */
  shelter: 0.55,
  /** How much stronger a braced crew is against boarders. */
  rail: 1.35,
};

export const BOARD = {
  /** How sharply numbers tell. */
  curve: 2,
  /** Share of hands lost by whoever wins, and by whoever is thrown back. */
  winner: 0.2,
  loser: 0.45,
};

export const MEND = {
  /** Points of rig or hull mended by one hand in one action, for a skiff. */
  perHand: 3,
  /** Mending in a fight can't do better than this. */
  upTo: 70,
};

export const STRIKE = {
  /** A crew this share of the size it began the fight with gives up. The player never has to. */
  hands: 0.34,
};
