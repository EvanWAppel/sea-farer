/** Numbers for fights on hexes, tuned with `pnpm fights` (T-309). */
import type { BoatKind } from "./boats";
import type { Good } from "./goods";
import type { HullId } from "./hulls";

/** Convert the battle SVG's hexes to the coordinate system used by its type. */
export const TYPE_PER_HEX = 40;

export const FIELD = {
  /** Hexes from the middle of the map to its edge. */
  radius: 8,
  /** World units between the middles of two neighbouring hexes. */
  hex: 75,
  /** Hexes between the two sides at the start. */
  apart: 4,
  /** Current slower than this, in units a second, doesn't move ships about in a fight. */
  slack: 12,
  /** Faster than that, it moves every ship one hex each time this much current has gone by. */
  drift: 60,
  /** With more of the map than this on land, look for somewhere wetter nearby, */
  mostLand: 0.4,
  /** up to this many hexes off. */
  look: 14,
  /** Open hexes there must be around a ship at the start. */
  room: 3,
  /** Afterwards the ships are at least this far apart, in world units. */
  part: 900,
};

export const MOVE = {
  turn: 1,
  /** Cost to go one hex ahead, by how many sixths of a circle the bow is off the wind's source. */
  ahead: [null, 2, 1, 1],
  /**
   * The same for an engine, on any heading. That is worth a good deal: at 1, a steamer would win three
   * fights in four against the same ship under sail.
   */
  engine: 2,
  /** How strong a wind an engine is as good as, all the time. */
  steady: 1,
} as const;

/** What every weapon has. Damage is to a skiff; a bigger hull divides it by how tough it is. */
interface WeaponClass {
  /** Hexes it reaches. */
  range: number;
  /** Chance that one shot hits, at one hex away and up. */
  chance: readonly number[];
  /** What it can be pointed at, what it is best at first. */
  aims: readonly ("hull" | "rig" | "crew")[];
  /** Points one hit takes off the hull, or off the rig. */
  hull: number;
  rig: number;
  /** Chance that a hit on the crew, or on the hull, puts a hand out of the fight for good. */
  fells: number;
}

export const MUSKETS = {
  range: 5,
  /** Chance that one musket hits, at one hex away and up. */
  chance: [0.65, 0.56, 0.47, 0.38, 0.29],
  aims: ["crew", "rig"],
  hull: 0,
  /** Added when the smoke blows toward the target, taken away when it blows back. The same for all. */
  smoke: 0.08,
  /** Share of the hands that can fire past the bow or stern; the whole crew fires to the side. */
  ends: 0.5,
  /** Rig lost by a skiff for each hit on the sails. */
  rig: 35,
  /** Chance that a hit on the crew puts a hand out of the fight for good. */
  fells: 0.18,
} satisfies WeaponClass & Record<string, unknown>;

/** They bear to the sides only. */
export const GUNS = {
  range: 6,
  /** Guns to a side in one fitting, */
  side: 2,
  /** and the hands it takes to serve each. */
  serve: 2,
  chance: [0.8, 0.74, 0.67, 0.6, 0.52, 0.44],
  aims: ["hull", "rig"],
  hull: 18,
  rig: 18,
  fells: 0.15,
} satisfies WeaponClass & Record<string, unknown>;

/** One gun, which bears ahead only. It is served like the others. */
export const CHASER = {
  range: 8,
  chance: [0.8, 0.76, 0.72, 0.68, 0.63, 0.58, 0.53, 0.48],
  aims: ["rig", "hull"],
  hull: 22,
  rig: 50,
  fells: 0.15,
} satisfies WeaponClass;

export const WEAPONS = { muskets: MUSKETS, guns: GUNS, chaser: CHASER };

/** Hexes off that a ship with grapnels can board from. Without, it has to be alongside. */
export const GRAPNELS = { reach: 2 };

export const BRACE = {
  /** Share of incoming shots that still hit. */
  shelter: 0.55,
  /** How much stronger a braced crew is against boarders. */
  rail: 1.35,
};

export const BOARD = {
  /** How sharply numbers tell. */
  curve: 2,
  /** How much a crew without muskets counts for, next to one with them. */
  unarmed: 0.5,
  /** How much harder it is to come over a rail than to stand behind one. */
  climb: 1.55,
  /** Share of hands lost by whoever wins, and by whoever is thrown back. */
  winner: 0.2,
  loser: 0.45,
};

export const MEND = {
  /** Points mended by one hand in one action, for a skiff. A hull is mended from the wet side. */
  perHand: { rig: 5, hull: 1.2 },
  /** Mending in a fight can't do better than this. */
  upTo: 50,
};

export const STRIKE = {
  /** A crew this share of the size it began the fight with gives up. The player never has to. */
  hands: 0.2,
};

/**
 * What makes a ship strong, fitted to thousands of fights between computers (`pnpm fights`). A sound
 * ship with muskets is as strong as it has hands, whatever its size: a bigger hull is stronger for
 * having room for more of them, and more on it.
 */
export const STRENGTH = {
  /** What a hand without muskets counts for, */
  unarmed: 0.5,
  /** Full crews gain most from firing both weapons. Below half a crew the bonus runs out. */
  guns: { withMuskets: 0.05, full: 0.1, short: 0.5, without: 0.3 },
  /** A chaser is one gun of this many. */
  chaser: 0.5,
  /** Share of its strength left to a ship that is barely afloat. */
  wreck: 0.75,
  /** How sharply each effect tells. Those that make a number smaller are below 0. */
  effects: { hurt: -0.09, rail: 0.15, aim: 0.25, dodge: -0.3, fells: -0.3 },
};

/** The latest things that happened, kept for the screen. */
export const LOG = 40;

/** Share of this that is left when a ship goes down in the fight, with nobody ready to catch it. */
export const LOST_WRECKAGE = 0.5;

/** What floats up when a ship is sunk, best first: there may not be room for all of it. */
export const WRECKAGE: Record<HullId, readonly (readonly [Good, number])[]> = {
  skiff: [
    ["salvage", 2],
    ["planks", 3],
    ["canvas", 2],
  ],
  cutter: [
    ["salvage", 4],
    ["metal", 2],
    ["planks", 5],
    ["canvas", 4],
  ],
  sloop: [
    ["salvage", 6],
    ["metal", 5],
    ["planks", 8],
    ["canvas", 8],
  ],
  brig: [
    ["salvage", 9],
    ["metal", 9],
    ["planks", 16],
    ["canvas", 10],
  ],
  frigate: [
    ["salvage", 16],
    ["metal", 20],
    ["planks", 24],
    ["canvas", 14],
  ],
  leviathan: [
    ["glow", 10],
    ["salvage", 30],
    ["metal", 34],
    ["planks", 40],
    ["canvas", 24],
  ],
};

/** How the computer fights. */
export const FOE = {
  /** Most acts in one turn. */
  acts: 12,
  /** Runs when its side has less than this share of the other's strength. */
  runs: {
    trader: 1.5,
    pirate: 0.4,
    gatherer: 0.4,
    raider: 0.4,
    militia: 0.3,
    patrol: 0.4,
    warden: 0,
  } satisfies Record<BoatKind, number>,
  /** Share of a ship's fight that is in its sails, */
  rig: 0.08,
  /** or if it is trying to get away, */
  chase: 0.9,
  /** and how much its size counts: 0 is not at all, 1 is as much as its crew. */
  tough: 0.3,
  /** Share of an enemy's best shot it expects to get in reply: they seldom manage the best. */
  fear: 0.7,
  /** Off its chances of winning for each move it would take to get alongside an enemy, */
  far: 0.01,
  /** more each round by this share of it, so that nobody waits for ever for the other to come. */
  restless: 0.3,
  /** Taken off for bracing, mending or doing nothing, each round, for the same reason. */
  idle: 0.008,
  /** With guns the quicker way, it wants its side to them and to be no farther off than this. */
  broadside: 3,
  /** A ship that is running and not yet taken may never be: count on it by this much. */
  away: 0.5,
  /** Added for being upwind of them and for having them abeam, taken off for a bow in the wind. */
  upwind: 0.02,
  abeam: 0.01,
  irons: 0.06,
  /** When running: for each hex, more or less, still to go. */
  hurry: 0.3,
  /** How fast a ship with nothing to hurt a warden with is thought to be beating it. Not 0, to divide by. */
  hopeless: 1e-6,
  /** Hexes off the machine's side that a warden thinks of as beside it. */
  leash: 1,
  /** Reckoning the way out, or in, what rowing a hex straight into the wind counts for. */
  oars: 4,
};
