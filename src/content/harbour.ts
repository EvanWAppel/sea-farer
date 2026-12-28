/**
 * The home harbour, which climbs five levels (PRD §8, D-064, D-065). Numbers are *start values*.
 * Names are plain labels; the rest is drafted by Claude for Evan's edit (T-H18), in the crew's voice
 * (D-066).
 */
import type { Goods } from "./goods";

export interface HarbourLevel {
  id: string;
  name: string;
  /** What the crew makes of it. */
  about: string;
  /** What the step up to it takes, in goods and game days. Nothing for the first: home starts there. */
  needs: Partial<Goods>;
  days: number;
  /**
   * How many times richer home's own sites are than at the first level: what they hold, and so
   * what grows back in a day.
   */
  sites: number;
  /** Whether goods are bought and sold at home, by a free port's rules. */
  market: boolean;
  /** Jobs the workshop does at once. Nothing reads this yet (T-H22). */
  benches: number;
  /** Whether the hulls too big for home are built here all the same. */
  yard: boolean;
}

/** In order. Home begins at the first, and climbs one at a time. */
export const HARBOUR_LEVELS = [
  {
    id: "landing",
    name: "Landing",
    about: "A beach, a post to tie up to and a shed with a bench in it. It isn't much. It's yours.",
    needs: {},
    days: 0,
    sites: 1,
    market: false,
    benches: 1,
    yard: false,
  },
  {
    id: "jetty",
    name: "Jetty",
    about:
      "Planks out over the water, so nobody wades ashore with a crate on their head. " +
      "Everything around home gets tended now, and gives more for it.",
    needs: { planks: 12, canvas: 4 },
    days: 1.5,
    sites: 1.5,
    market: false,
    benches: 1,
    yard: false,
  },
  {
    id: "harbour",
    name: "Harbour",
    about:
      "A wall, a crane and a market. Traders call now, and every one of them acts like " +
      "he's doing you a goddamn kindness.",
    needs: { planks: 20, metal: 6, canvas: 6 },
    days: 2.5,
    sites: 1.8,
    market: true,
    benches: 1,
    yard: false,
  },
  {
    id: "port",
    name: "Port",
    about:
      "A second bench in the workshop, and somebody to stand at it. Two jobs at once. " +
      "The two of them haven't spoken since.",
    needs: { planks: 30, metal: 14, canvas: 10, salvage: 4 },
    days: 4,
    sites: 2.1,
    market: true,
    benches: 2,
    yard: false,
  },
  {
    id: "great",
    name: "Great Port",
    about:
      "A slip for the big hulls, and a third bench. Somebody put up a statue. " +
      "Nobody will say who it's of, and it sure as shit isn't you.",
    needs: { planks: 50, metal: 24, canvas: 16, salvage: 8, glow: 4 },
    days: 6,
    sites: 2.5,
    market: true,
    benches: 3,
    yard: true,
  },
] as const satisfies readonly HarbourLevel[];

export type HarbourLevelId = (typeof HARBOUR_LEVELS)[number]["id"];

export const HARBOUR_WORDS = {
  /** A level is finished. Given its name. */
  improved: (name: string) =>
    `Home is a ${name.toLowerCase()} now. Every hand is taking the credit, ` +
    "and not one of the lazy bastards lifted a plank.",
} as const;

/** Why home can't be improved, by the order refused and then the reason, as `BARS` has the others. */
export const HARBOUR_BARS = {
  improve: {
    "not-home": "That's done at home. Anchor there first.",
    improving:
      "They're building at home already. One job at a time, or the whole thing comes out crooked.",
    "top-level": "Home is as big as it gets. Any bigger and it'd need its own fucking tide.",
    short:
      "There isn't enough here to build that with. The crew looked at the pile a while. It didn't grow.",
  },
} as const;
