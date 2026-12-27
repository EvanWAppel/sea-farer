/** Hull classes, smallest first. Names chosen by Evan's interview (PRD §6); notes drafted by Claude. */
export interface HullClass {
  name: string;
  about: string;
  /** Units a second with full sail, best angle, strongest wind. */
  speed: number;
  /** Radians a second at full speed. */
  turn: number;
  /** Size in the water. */
  radius: number;
  /** Weight it can carry. */
  hold: number;
  /** Fewer hands than this and it can't be sailed properly. */
  minHands: number;
  maxHands: number;
  /** Damage to hull and sails is divided by this. A skiff is 1. */
  tough: number;
  /** Hexes it can cover in a turn of battle, with the wind behind it. */
  moves: number;
}

export const HULLS = {
  skiff: {
    name: "Skiff",
    about: "The smallest thing that is still a ship. It has been told it has potential.",
    speed: 126,
    turn: 1.35,
    radius: 12,
    hold: 40,
    minHands: 1,
    maxHands: 5,
    tough: 1,
    moves: 4,
  },
  cutter: {
    name: "Cutter",
    about: "Two rooms and a door between them. The door is considered a great luxury.",
    speed: 132,
    turn: 1.1,
    radius: 16,
    hold: 75,
    minHands: 4,
    maxHands: 10,
    tough: 1.6,
    moves: 4,
  },
} as const satisfies Record<string, HullClass>;

export type HullId = keyof typeof HULLS;
export const HULL_IDS = Object.keys(HULLS) as HullId[];
