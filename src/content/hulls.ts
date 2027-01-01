/**
 * Hull classes, smallest first. Names chosen by Evan's interview (PRD §6); notes drafted by Claude,
 * in the crew's voice (D-066).
 */
import type { Goods } from "./goods";
import type { Depth } from "./tuning";

/** Where things are fitted. */
export const SLOTS = ["arms", "sails", "plate", "hold", "gadget"] as const;
export type Slot = (typeof SLOTS)[number];

export interface HullClass {
  name: string;
  about: string;
  /** Units a second with full sail, best angle, strongest wind. */
  speed: number;
  /** Radians a second at full speed. */
  turn: number;
  /** Size in the water. */
  radius: number;
  /** The deepest water it can sail without coming to harm. */
  draft: Depth;
  /** Weight it can carry. */
  hold: number;
  /** Fewer hands than this and it can't be sailed properly. */
  minHands: number;
  maxHands: number;
  /** Damage to hull and sails is divided by this. A skiff is 1. */
  tough: number;
  /** Hexes it can cover in a turn of battle, with the wind behind it. */
  moves: number;
  /** How many things of each kind it has room to fit. */
  slots: Record<Slot, number>;
  /** What building one takes, in goods and days. A bigger one than `home` needs a shipyard. */
  needs: Partial<Goods>;
  days: number;
  /**
   * The level the player must have reached to build one, and the spaces it takes on a queue. One
   * that is captured asks for no level.
   */
  level: number;
  spaces: number;
  /** Whether it can be built at home. */
  home: boolean;
  /** Coin a sound one fetches. */
  worth: number;
}

/** *Start values*, for the bot and the playtests to correct. */
export const HULLS = {
  skiff: {
    name: "Skiff",
    about: "The smallest thing that still counts as a ship. Some liar told it it has potential.",
    speed: 126,
    turn: 1.35,
    radius: 12,
    draft: "shallow",
    hold: 40,
    minHands: 1,
    maxHands: 5,
    tough: 1,
    moves: 4,
    slots: { arms: 1, sails: 1, plate: 0, hold: 1, gadget: 1 },
    needs: { planks: 6, canvas: 3 },
    days: 1,
    level: 1,
    spaces: 2,
    home: true,
    worth: 25,
  },
  cutter: {
    name: "Cutter",
    about: "Two rooms and a door between them. Sailors have killed for less than a door.",
    speed: 132,
    turn: 1.1,
    radius: 16,
    draft: "shallow",
    hold: 75,
    minHands: 4,
    maxHands: 10,
    tough: 1.6,
    moves: 4,
    slots: { arms: 2, sails: 1, plate: 1, hold: 1, gadget: 1 },
    needs: { planks: 16, canvas: 8, metal: 3 },
    days: 2,
    level: 2,
    spaces: 3,
    home: true,
    worth: 90,
  },
  sloop: {
    name: "Sloop",
    about:
      "The quickest hull there is, and it'll take deep water. Tie it up in harbour and it leans on the rope, like a dog that's seen its lead.",
    speed: 146,
    turn: 1.05,
    radius: 20,
    draft: "deep",
    hold: 95,
    minHands: 6,
    maxHands: 16,
    tough: 2.2,
    moves: 5,
    slots: { arms: 2, sails: 2, plate: 1, hold: 1, gadget: 2 },
    needs: { planks: 28, canvas: 18, metal: 8 },
    days: 3,
    level: 3,
    spaces: 5,
    home: true,
    worth: 220,
  },
  brig: {
    name: "Brig",
    about: "Mostly hold. The rest is there to drag its fat ass to the next port.",
    speed: 126,
    turn: 0.8,
    radius: 25,
    draft: "deep",
    hold: 220,
    minHands: 9,
    maxHands: 26,
    tough: 3.2,
    moves: 4,
    slots: { arms: 3, sails: 1, plate: 1, hold: 3, gadget: 1 },
    needs: { planks: 55, canvas: 24, metal: 18 },
    days: 4,
    level: 5,
    spaces: 7,
    home: false,
    worth: 450,
  },
  frigate: {
    name: "Frigate",
    about: "Draycott-Mull called it an argument with sails on. Nobody asks it to repeat itself.",
    speed: 134,
    turn: 0.75,
    radius: 31,
    draft: "ocean",
    hold: 170,
    minHands: 16,
    maxHands: 45,
    tough: 4.6,
    moves: 4,
    slots: { arms: 4, sails: 2, plate: 2, hold: 1, gadget: 2 },
    needs: { planks: 80, canvas: 40, metal: 45, salvage: 6 },
    days: 6,
    level: 7,
    spaces: 9,
    home: false,
    worth: 950,
  },
  leviathan: {
    name: "Leviathan",
    about:
      "Grown rather than built, from about the third deck down. It's on your side. Be fucking grateful.",
    speed: 110,
    turn: 0.48,
    radius: 42,
    draft: "ocean",
    hold: 420,
    minHands: 28,
    maxHands: 80,
    tough: 7.5,
    moves: 3,
    slots: { arms: 6, sails: 2, plate: 3, hold: 4, gadget: 3 },
    needs: { planks: 140, canvas: 70, metal: 80, salvage: 20, glow: 12 },
    days: 9,
    level: 9,
    spaces: 12,
    home: false,
    worth: 2200,
  },
} as const satisfies Record<string, HullClass>;

export type HullId = keyof typeof HULLS;
export const HULL_IDS = Object.keys(HULLS) as HullId[];
