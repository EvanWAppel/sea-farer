/** Who else is afloat. Words drafted by Claude for Evan's edit (T-311). */
import type { HullId } from "./hulls";

export interface BoatClass {
  name: string;
  about: string;
  /** Chance of each hull, by ring. Only hulls the player could face at their level are used. */
  hulls: Record<"inner" | "middle" | "rim", Partial<Record<HullId, number>>>;
  /** Coin it carries, for a skiff. Bigger hulls carry more. */
  coin: readonly [number, number];
  /** Chance that it is armed. */
  armed: number;
  /** Whether it hails the player to ask for money. */
  tolls: boolean;
}

export const BOATS = {
  trader: {
    name: "Trader",
    about: "Carries things from where they are to where they are not.",
    hulls: {
      inner: { skiff: 3, cutter: 1 },
      middle: { skiff: 1, cutter: 2 },
      rim: { cutter: 1 },
    },
    coin: [15, 40],
    armed: 0.35,
    tolls: false,
  },
  pirate: {
    name: "Pirate",
    about: "Also a trader, in a sense they are happy to explain.",
    hulls: {
      inner: { skiff: 4, cutter: 1 },
      middle: { skiff: 2, cutter: 2 },
      rim: { cutter: 1 },
    },
    coin: [10, 30],
    armed: 1,
    tolls: true,
  },
} as const satisfies Record<string, BoatClass>;

export type BoatKind = keyof typeof BOATS;
export const BOAT_KINDS = Object.keys(BOATS) as BoatKind[];

/** *Start values*, tuned by playtest and the bot. */
export const TRAFFIC = {
  /** Boats kept afloat around the player, by ring. */
  boats: { hub: 6, inner: 7, middle: 9, rim: 8 },
  /** Share of them that are pirates. */
  pirates: { hub: 0, inner: 0.25, middle: 0.4, rim: 0.5 },
  /** They appear this far off, out of sight, and are forgotten past `gone`. */
  appear: [2600, 5200],
  gone: 7500,
  /** How far off a boat can be made out. */
  sight: 2000,
  /** Alongside: close enough to talk. */
  hail: 260,
  /** A pirate that likes its chances gives chase from here, and gives up past `shake`. */
  chase: 1300,
  shake: 2100,
  /** Days a boat leaves the player alone after dealing with them. */
  shy: 1,
  /** How strong they are next to the player, from weakest to strongest, by ring. */
  match: { hub: [0.4, 0.8], inner: [0.45, 1.05], middle: [0.6, 1.4], rim: [0.8, 2] },
  /** Ticks between a boat's thoughts about its course. */
  think: 15,
} as const;

export const HAGGLE = {
  /** Traders at sea charge this much over the ordinary value, and pay this much of it. */
  asks: 1.35,
  gives: 0.7,
  /** A pirate wants this share of the player's coin, but at least `least`. */
  toll: 0.4,
  least: 8,
  /** Demanding: they always give in at this many times their strength, and never below `never`. */
  sure: 2.2,
  never: 0.7,
} as const;

/** How strong they look, by how many times the player's strength they have at least. */
export const LOOKS: readonly (readonly [number, string])[] = [
  [1.8, "Leave them to it"],
  [1.2, "Stronger than you"],
  [0.8, "About your size"],
  [0.45, "Weaker than you"],
  [0, "Held together by optimism"],
];

/** One word from each makes a boat's name. */
export const BOAT_NAMES = {
  first: ["Prudent", "Second", "Reluctant", "Good", "Late", "Patient", "Other", "Sudden", "Civil"],
  last: ["Margaret", "Offer", "Intention", "Heron", "Apology", "Interval", "Ledger", "Tuesday"],
} as const;
