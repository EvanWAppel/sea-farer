/** The hub, how it opens, and how the planet is won. Numbers are *start values*, words are drafts. */

export const WIN = {
  /** Regions to control before the hub opens, of the 23 there are to hold. Most of them. */
  regions: 12,
} as const;

export const CONTEST = {
  /** Days before anybody can go down again, after losing or running. */
  reseals: 6,
  /** What every power still standing thinks of it when the hub opens, in points. */
  alarm: -15,
  /** How strong each ship a power sends is, next to the one of the player's it is meant for, */
  rivals: [0.8, 0.95],
  /**
   * and by how many ships are on the player's side, how many wardens there are and how strong each is,
   * next to all of those together. They look weak, but nobody aboard can be hit, little gets through the
   * plate, and whoever is at work on the machine isn't shooting back.
   */
  wardens: [
    { many: 1, each: [0.5, 0.6] },
    { many: 1, each: [0.28, 0.34] },
    { many: 2, each: [0.14, 0.18] },
  ],
  /**
   * They are built for the ship as well as for whoever is in it: it counts as having at least this share
   * of the hands it has room for,
   */
  crewed: 0.75,
  /** and this is how sharply its plate tells, over and above what plate is worth in any fight. */
  plate: 0.6,
  /** Hexes the machine reaches from its middle. */
  size: 1,
  /** Hexes from the middle of it that the wardens wait at. */
  start: 3,
  /** Turns of work beside the machine that settle it, by how many ships are on the player's side. */
  needs: [6, 7, 10],
  /** Every so many rounds it moves everybody one hex away from it. */
  pushes: 2,
} as const;

/** What the machine can be told, once it asks. Each is an ending, and a planet to go on living on. */
export const ANSWERS = {
  keep: {
    name: "Carry on",
    about: "It goes on running the sea off the edge, as it always has. You are paid to supervise.",
    /** Coin a day, for ever. */
    coin: 25,
  },
  slow: {
    name: "Slow down",
    about: "The sea runs off the edge at half the speed. The edge will have to make do.",
    /** Share of the current that is left, everywhere. */
    current: 0.5,
  },
  share: {
    name: "Ask the others",
    about: "Everybody gets a vote on what it does. The wars are over until the votes are counted.",
    /** What it does for every power's opinion of the player, in points. */
    view: 60,
  },
} as const;
export type AnswerId = keyof typeof ANSWERS;
export const ANSWER_IDS = Object.keys(ANSWERS) as AnswerId[];
