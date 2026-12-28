import type { SiteKind } from "./sites";

/**
 * What a region is like (PRD §3 and §12, D-062). Every region outside the hub has one, by the seed.
 * It decides which sites are common there, and later the wash and the drawings.
 * Working names, drafted by Claude for Evan's edit (T-H18). Every number is a start value.
 */
export interface Theme {
  name: string;
  /** What it makes common: each kind's chance for the ring is multiplied by this, on land and at sea. */
  common: Partial<Record<SiteKind, number>>;
  /** How likely a region in each ring is to have it, against the other themes. */
  odds: { inner: number; middle: number; rim: number };
}

export const THEMES = {
  pinewood: {
    name: "Pinewood",
    common: { timber: 4 },
    odds: { inner: 4, middle: 2, rim: 1 },
  },
  marsh: {
    name: "Reed marsh",
    common: { fibre: 4, fish: 3 },
    odds: { inner: 2, middle: 3, rim: 2 },
  },
  rock: {
    name: "Bare rock",
    common: { ore: 4 },
    odds: { inner: 2, middle: 3, rim: 2 },
  },
  gardens: {
    name: "Kept gardens",
    common: { garden: 4 },
    odds: { inner: 4, middle: 2, rim: 1 },
  },
  shoals: {
    name: "Wreck shoals",
    common: { wreck: 3, fish: 2 },
    odds: { inner: 1, middle: 3, rim: 3 },
  },
  // Nothing is lit in the inner sea, on land or in the water, so there are no ruins there either.
  ruins: {
    name: "Lit ruins",
    common: { glow: 4 },
    odds: { inner: 0, middle: 1, rim: 5 },
  },
} as const satisfies Record<string, Theme>;

export type ThemeId = keyof typeof THEMES;
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

/** The most regions of one ring that can share a theme, so no ring is all one thing. */
export const THEME_MOST = { inner: 2, middle: 3, rim: 4 } as const;
