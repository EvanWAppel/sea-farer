import type { Good } from "./goods";

/**
 * Places to work, and what they say as you outstay your welcome.
 * Drafted by Claude for Evan's edit (T-208).
 */
export interface SiteWords {
  good: Good;
  name: string;
  /** Shown while nothing is wrong yet. */
  quiet: string;
  /** It has noticed you: better finds from here on. */
  noticed: string;
  /** Last warning: anything after this may cost you. */
  uneasy: string;
  /** Shut, after a strange trade. */
  closed: string;
}

export const SITE_KINDS = {
  timber: {
    good: "timber",
    name: "Stand of timber",
    quiet: "Ordinary trees, as far as anyone has asked.",
    noticed: "The trees have stopped moving. There is still wind.",
    uneasy: "The stumps are warm. One of them has your initials.",
    closed: "The wood is closed. Somebody has taken in the path.",
  },
  fibre: {
    good: "fibre",
    name: "Reed beds",
    quiet: "Reeds, standing about.",
    noticed: "The reeds are leaning toward the boat.",
    uneasy: "The reeds are humming something the crew half remembers.",
    closed: "The reeds have gone back under. They will be up when they are ready.",
  },
  ore: {
    good: "ore",
    name: "Ore face",
    quiet: "A hill with some of its inside showing.",
    noticed: "The hill has noticed.",
    uneasy: "The hill has begun counting. It is counting down.",
    closed: "The hill is resting. Residents ask that you not help it.",
  },
  garden: {
    good: "provisions",
    name: "Kept garden",
    quiet: "Rows of vegetables, all recently watered by nobody.",
    noticed: "Somebody has laid a table.",
    uneasy: "There is a place set for each of you, and one more.",
    closed: "The gate is shut and there was no gate.",
  },
  fish: {
    good: "provisions",
    name: "Shoal",
    quiet: "Fish, going about it.",
    noticed: "The fish have begun taking turns.",
    uneasy: "The fish have formed a queue. You appear to be in it.",
    closed: "The shoal has adjourned.",
  },
  wreck: {
    good: "salvage",
    name: "Wreck",
    quiet: "A ship that has finished.",
    noticed: "There is a light on below decks.",
    uneasy: "The wreck would like to know which of you is the replacement.",
    closed: "The wreck has sailed. It left a note about when it will be back.",
  },
  glow: {
    good: "glow",
    name: "Lit water",
    quiet: "Something underneath is switched on.",
    noticed: "The light has started following the boat.",
    uneasy: "The light is now the shape of the boat.",
    closed: "It is dark here now, in a deliberate way.",
  },
} as const satisfies Record<string, SiteWords>;

export type SiteKind = keyof typeof SITE_KINDS;
export const SITE_KIND_IDS = Object.keys(SITE_KINDS) as SiteKind[];
