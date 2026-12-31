import type { SiteKind } from "./sites";
import type { Band } from "./tuning";

/**
 * What a region is like (PRD §3 and §12, D-062). Every region outside the hub has one, by the seed.
 * It decides which sites are common there, and later the wash and the drawings.
 * Working names, drafted by Claude for Evan's edit (T-H18). Every number is a start value.
 */
export interface Theme {
  name: string;
  /** What it makes common: each kind's chance for the band is multiplied by this, on land and at sea. */
  common: Partial<Record<SiteKind, number>>;
  /** How likely a region in each band is to have it, against the other themes. */
  odds: Record<Band, number>;
}

export const THEMES = {
  pinewood: {
    name: "Pinewood",
    common: { timber: 4 },
    odds: { easy: 5, middling: 2, hard: 0 },
  },
  marsh: {
    name: "Reed marsh",
    common: { fibre: 4, fish: 3 },
    odds: { easy: 2, middling: 3, hard: 2 },
  },
  rock: {
    name: "Bare rock",
    common: { ore: 4 },
    odds: { easy: 2, middling: 3, hard: 2 },
  },
  gardens: {
    name: "Kept gardens",
    common: { garden: 4 },
    odds: { easy: 5, middling: 2, hard: 0 },
  },
  shoals: {
    name: "Wreck shoals",
    common: { wreck: 3, fish: 2 },
    odds: { easy: 1, middling: 3, hard: 3 },
  },
  ruins: {
    name: "Lit ruins",
    common: { glow: 4 },
    odds: { easy: 0, middling: 0, hard: 5 },
  },
} as const satisfies Record<string, Theme>;

export type ThemeId = keyof typeof THEMES;
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

/** The most regions of one band that can share a theme, so no band is all one thing. */
export const THEME_MOST = { easy: 2, middling: 3, hard: 6 } as const;
