/** What is wrong with the water near the edge, what lives in it, and what was left there. Drafts. */
import type { Good } from "./goods";

type OuterRing = "inner" | "middle" | "rim";

/** Places in the sea that do something to a ship. They are on the chart from further off than they reach. */
export const HAZARDS = {
  wave: {
    name: "A standing wave",
    about: "It has been about to break for some time. Cross it slowly.",
    reach: [260, 420],
  },
  light: {
    name: "Old light",
    about: "A beam goes round. It was for finding ships, and is hard on sails.",
    reach: [520, 760],
  },
  engine: {
    name: "A tide engine",
    about: "Pulls the water in, and some time later puts it back.",
    reach: [600, 900],
  },
} as const;
export type HazardKind = keyof typeof HAZARDS;
export const HAZARD_KINDS = Object.keys(HAZARDS) as HazardKind[];

/** Things that live out there. Each is a rule more than a monster. */
export const BEASTS = {
  follower: {
    name: "The follower",
    about: "Something large that has noticed you have food. It is very polite about the distance.",
  },
  hush: {
    name: "The hush",
    about: "The wind stops where it is. It isn't clear which of them started it.",
  },
  visitor: {
    name: "The island that isn't",
    about: "Some days it is an island. It is rich, and it leaves at dusk.",
  },
} as const;
export type BeastKind = keyof typeof BEASTS;
export const BEAST_KINDS = Object.keys(BEASTS) as BeastKind[];

/** Machinery nobody switched off. It works for whoever feeds it. */
export const RELICS = {
  stiller: {
    name: "The stiller",
    about: "Holds the current in its region still, for as long as it is fed.",
    eats: "metal",
    amount: 4,
    days: 4,
  },
  bellows: {
    name: "The bellows",
    about: "Turns the wind in its region to blow the way you are going.",
    eats: "glow",
    amount: 2,
    days: 3,
  },
  ear: {
    name: "The ear",
    about: "Listens to its region, and puts on your chart whatever it hears.",
    eats: "salvage",
    amount: 2,
    days: 3,
  },
} as const satisfies Record<
  string,
  { name: string; about: string; eats: Good; amount: number; days: number }
>;
export type RelicKind = keyof typeof RELICS;
export const RELIC_KINDS = Object.keys(RELICS) as RelicKind[];

export const RIM_SEA = {
  /** How many of each there are in a region, from least to most, by ring. */
  hazards: { inner: [0, 0], middle: [0, 1], rim: [1, 3] },
  relics: { inner: 0, middle: 2, rim: 3 },
  /** Beasts on the planet at once. */
  beasts: 3,
} as const satisfies {
  hazards: Record<OuterRing, readonly [number, number]>;
  relics: Record<OuterRing, number>;
  beasts: number;
};
