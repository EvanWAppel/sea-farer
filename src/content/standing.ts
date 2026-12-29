import type { Effects } from "./trades";

/**
 * What a ship's crew has been through together (M12, T-1203). It belongs to the ship, and goes down
 * with it. Numbers are *start values*, words drafted by Claude for Evan's edit. The names are labels,
 * so plain; what is said of each is the crew's (D-066).
 */

export interface Standing {
  name: string;
  about: string;
  /** The experience it begins at. */
  from: number;
  effects: Partial<Effects>;
}

/** From the first, where every crew starts, and everybody else's stays. */
export const STANDINGS: readonly [Standing, ...Standing[]] = [
  {
    name: "Green",
    about: "Half of them are facing the wrong way.",
    from: 0,
    effects: {},
  },
  {
    name: "Able",
    about: "They know the ropes. One of them has named the ropes.",
    from: 100,
    effects: { speed: 1.02, turn: 1.02, aim: 1.03, fells: 0.95, rail: 1.03 },
  },
  {
    name: "Seasoned",
    about: "They do it before you say it, and look at you like shit for saying it.",
    from: 300,
    effects: { speed: 1.04, turn: 1.04, aim: 1.06, fells: 0.9, rail: 1.06 },
  },
  {
    name: "Old hands",
    about: "They've seen everything, and they were rude to most of it.",
    from: 800,
    effects: { speed: 1.06, turn: 1.06, aim: 1.1, fells: 0.82, rail: 1.1 },
  },
];

export const CREWED = {
  /** What a crew learns from, and how much. */
  earns: {
    /** For every mile sailed, as `LEVELS.mile` has it, */
    sailed: 0.5,
    /** a fight that nobody aboard ran from, and more if it was won, */
    fought: 5,
    won: 15,
    /** and a storm sat through under way, times its strength. */
    weathered: 8,
  },
  /** Share of it that is lost with all hands. With half of them, half of this. */
  thins: 0.5,
} as const;

/** Words for a screen: what a crew is, and how far it is from being something better. */
export const STANDING_WORDS = {
  title: "The crew is",
  /** After the state of a ship. */
  brief: (name: string) => `Crew: ${name.toLowerCase()}.`,
  /** What a green crew does for a ship. */
  nothing: "No help to anybody yet",
  /** The log, when it has got better at it: the fact, and then what `about` has to say. */
  reached: (name: string, about: string) =>
    `The crew counts as ${name.toLowerCase()} now. ${about}`,
  /** The same, when it has lost too many of those who knew how: the fact first. */
  fell: (name: string) =>
    `The crew counts as ${name.toLowerCase()} again. Everybody who knew what the hell they were doing is gone, and the rest are pointing at each other.`,
  toNext: (percent: number, next: string) => `${percent}% of the way to ${next.toLowerCase()}`,
  top: "There is nothing left to teach them",
} as const;
