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
  /** Turns of work beside the machine that settle it, by how many ships are on the player's side. */
  needs: [5, 7, 9],
  /** Every so many rounds it moves everybody one hex away from it. */
  pushes: 2,
} as const;

/** What the machine can be told, once it asks. Each is an ending, and a planet to go on living on. */
export const ANSWERS = {
  keep: {
    name: "Carry on",
    about: "It goes on doing whatever it does. You are paid for the supervision.",
    /** Coin a day, for ever. */
    coin: 25,
  },
  slow: {
    name: "Slow down",
    about: "The sea runs out at half the speed. So does everything it was holding up.",
    /** Share of the current that is left, everywhere. */
    current: 0.5,
  },
  share: {
    name: "Ask the others",
    about: "Everybody gets a vote. The wars are over until somebody counts them.",
    /** What it does for every power's opinion of the player, in points. */
    view: 60,
  },
} as const;
export type AnswerId = keyof typeof ANSWERS;
export const ANSWER_IDS = Object.keys(ANSWERS) as AnswerId[];
