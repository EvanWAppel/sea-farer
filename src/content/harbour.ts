/**
 * The home harbour, which climbs five levels (PRD §8, D-064, D-065). Numbers are *start values*.
 * Names are plain labels; the rest is drafted by Claude for Evan's edit (T-H18), in the crew's voice
 * (D-066).
 */
import { days } from "./empire-words";
import type { Good, Goods } from "./goods";
import { QUEUE_BARS } from "./levels";

export interface HarbourLevel {
  id: string;
  name: string;
  /** What the crew makes of it. */
  about: string;
  /** What the step up to it takes, in goods and game days. Nothing for the first: home starts there. */
  needs: Partial<Goods>;
  days: number;
  /**
   * The level the player must have reached to begin the step up to it, and the spaces that step
   * takes on home's queue.
   */
  level: number;
  spaces: number;
  /**
   * How many times richer home's own sites are than at the first level: what they hold, and so
   * what grows back in a day.
   */
  sites: number;
  /** Whether goods are bought and sold at home, by a free port's rules. */
  market: boolean;
  /** Items on home's queue that are worked on at once (T-H22). */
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
    level: 1,
    spaces: 0,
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
    level: 2,
    spaces: 3,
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
    level: 4,
    spaces: 5,
    sites: 1.8,
    market: true,
    benches: 1,
    yard: false,
  },
  {
    id: "port",
    name: "Port",
    about:
      "A second bench in the workshop, and somebody to stand at it. Two things made at once. " +
      "The two of them haven't spoken since.",
    needs: { planks: 30, metal: 14, canvas: 10, salvage: 4 },
    days: 4,
    level: 6,
    spaces: 7,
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
    level: 8,
    spaces: 9,
    sites: 2.5,
    market: true,
    benches: 3,
    yard: true,
  },
] as const satisfies readonly HarbourLevel[];

export type HarbourLevelId = (typeof HARBOUR_LEVELS)[number]["id"];

/**
 * Home's market, from the level that brings one. It is a free port's in every way but this: it
 * neither sells nor buys these. Salvage and glow are found further out, and the last levels need them,
 * so home can't be built to the top without leaving it (PRD §5). Oil is for whoever goes out there.
 */
export const HARBOUR_MARKET: { without: readonly Good[] } = {
  without: ["salvage", "glow", "oil"],
};

export const HARBOUR_WORDS = {
  /** A level is finished. Given its name. */
  improved: (name: string) =>
    `Home is a ${name.toLowerCase()} now. Every hand is taking the credit, ` +
    "and not one of the lazy bastards lifted a plank.",
} as const;

/** "A jetty", "an anchorage": a level or a building by name, in the middle of a sentence. */
export const a = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name.toLowerCase()}`;

/** The harbour's page ashore, and its line on the card at sea. Labels, so plain (D-066). */
export const HARBOUR_SCREEN = {
  title: "Home",
  levelOf: (level: number, of: number) => `Level ${level} of ${of}`,
  next: "The next level",
  improve: "Improve",
  underWay: (n: number) => `Ready in ${days(n)}`,
  top: "This is the last level. There is nothing more to build at home.",
  /** What a level adds, given a list made of the pieces below. */
  brings: (what: string) => `It brings ${what}.`,
  /** How much more home's own sites hold, and grow back, than at the level before. */
  sites: (percent: number) => `richer sites at home (${percent}% more)`,
  market: "a market at home",
  /** One more bench, given how many that makes: the queue works on that many things at once. */
  bench: (benches: number) =>
    `a ${benches === 2 ? "second" : "third"} workshop bench, so ${benches === 2 ? "two" : "three"} things are made at once`,
  yard: "a shipyard for the bigger hulls",
  /** Beside the page's name. */
  note: {
    can: "could be improved",
    ready: (name: string, n: number) => `${name.toLowerCase()} in ${days(n)}`,
  },
} as const;

/** What the picture at the top of a harbour's screen is of, for whoever can't see it. */
export const PICTURE_WORDS = {
  home: (level: string, going: string | null) =>
    `Home, ${a(level)}${going ? `, with ${a(going)} going up` : ""}`,
  /** An island of the player's: what is built there, and what is going up, each as a list. */
  held: (island: string, built: string, going: string) =>
    [
      island,
      built ? `with ${built}` : "with nothing built",
      ...(going ? [`${going} going up`] : []),
    ].join(", "),
  port: (island: string) => `${island}, a harbour`,
} as const;

/** Why home can't be improved, by the order refused and then the reason, as `BARS` has the others. */
export const HARBOUR_BARS = {
  improve: {
    "not-home": "That's done at home. Anchor there first.",
    improving:
      "They're building at home already. One level at a time, or the whole thing comes out crooked.",
    level: "You haven't been at this long enough to build that. The crew took a vote on it.",
    "queue-full": QUEUE_BARS["queue-full"],
    "top-level": "Home is as big as it gets. Any bigger and it'd need its own fucking tide.",
    short:
      "There isn't enough here to build that with. The crew looked at the pile a while. It didn't grow.",
  },
} as const;

/**
 * How home is drawn (T-H16): what each level puts up, and where each part stands. Places are along
 * the shore and inland of it, in widths of one building, as `SETTLEMENT.slots` has the others.
 * *Start values*, for Evan's eye.
 */
export const HARBOUR_ART = {
  parts: {
    landing: ["beach", "post", "shed"],
    jetty: ["jetty"],
    harbour: ["wall", "crane", "stalls"],
    port: ["works", "roofs"],
    great: ["slip", "statue"],
  },
  slots: {
    beach: [-1.0, 0],
    post: [-2.0, -0.45],
    shed: [-0.9, 1.0],
    jetty: [0, 0],
    wall: [2.0, 0],
    crane: [2.8, 0.16],
    stalls: [2.1, 1.05],
    works: [-2.4, 1.0],
    roofs: [0.7, 2.1],
    slip: [5.0, 0],
    statue: [0.85, 0.8],
  },
  /**
   * The room each part takes up, built or half built, as rounds about the place it stands: how far
   * along the shore the middle of each is, how far out to sea, how far up the paper, and how far it
   * reaches, in widths. Whatever else is drawn on the island keeps out of all of them from the
   * start, so that a new level moves nothing. A part drawn bigger needs more room here.
   */
  room: {
    beach: [
      [-0.9, 0, 0, 0.7],
      [0, 0, 0, 0.7],
      [0.9, 0, 0, 0.7],
    ],
    post: [[0, -0.1, 0.2, 0.9]],
    shed: [[0, 0, 0.3, 1.2]],
    jetty: [
      [0, -0.45, 0.1, 0.9],
      [0, 0.45, 0, 0.6],
      [0, 1.3, 0, 1.0],
      [0.15, 2.1, 0.35, 1.1],
    ],
    wall: [
      [-0.6, 0.1, 0, 0.7],
      [0.6, 0.1, 0, 0.9],
    ],
    crane: [[0, 0, 0.6, 1.05]],
    stalls: [
      [-0.55, 0, 0.2, 0.7],
      [0.55, 0, 0.2, 0.7],
    ],
    works: [[0, 0, 0.6, 1.55]],
    roofs: [
      [-0.86, 0, 0.25, 0.9],
      [0, 0, 0.25, 0.9],
      [0.86, 0, 0.25, 0.9],
    ],
    slip: [
      [0, 0.65, 0, 0.75],
      [0, -0.1, 0, 1.3],
      [0, -1.1, 0.45, 1.3],
    ],
    statue: [[0, 0, 0.6, 1.1]],
  },
  /** How much wider than a part's room the ground kept bare round it is, in widths. */
  clear: 0.15,
  /**
   * Places round the coast tried for home, starting from where a settlement would stand. It takes
   * the first that keeps all its rooms this many widths from the drawing of every place to work.
   */
  tries: 36,
  apart: 0.5,
  /** How far from its spot on the coast any of it can be, in widths. */
  reach: 8,
} as const satisfies {
  parts: Record<HarbourLevelId, readonly string[]>;
  slots: Record<string, readonly [number, number]>;
  room: Record<string, readonly (readonly [number, number, number, number])[]>;
  clear: number;
  tries: number;
  apart: number;
  reach: number;
};

/**
 * The picture at the top of a harbour's screen (T-H17): the place drawn larger, on a straight piece
 * of shore, seen from a little above and to one side. *Start values*, for Evan's eye.
 */
export const PLACE_ART = {
  /** The height these sizes are for, in pixels. A shorter picture is smaller by as much. */
  tall: 150,
  /** One step out to sea, and one along the shore, as they lie on the paper: across, then down. */
  sea: [-0.6, 0.45],
  shore: [-1, 0],
  /** One building's width in pixels, and where the middle of the place is, as shares of the picture. */
  home: { width: 40, at: [0.55, 0.6] },
  held: { width: 36, at: [0.5, 0.66] },
  port: { width: 36, at: [0.5, 0.6] },
  /** How much heavier the pen is than on the chart, where everything is smaller. */
  pen: 1.3,
  /** How far inside the coast the parts stand, as they do on the chart, in widths. */
  inset: 0.12,
  /** How heavy the line of the coast is, and the finer lines of depth and height, in pixels. */
  lines: { coast: 2.2, fine: 1 },
  /**
   * The coast: how far it strays up and down, in pixels, how many widths from the middle it starts
   * to, and how long its two swells are, in pixels, at their shortest and at most that much longer.
   */
  coast: {
    strays: 9,
    from: 5.5,
    swells: [
      [38, 30],
      [17, 9],
    ],
  },
  /** How strong the wash of water along the shore is, and how far out it goes, in pixels. */
  shallows: { wash: 0.3, wide: 9 },
  /** Lines of depth off the shore: how far out each is, in pixels, and how strong, as on the chart. */
  depths: [
    [12, 0.3],
    [29, 0.21],
  ],
  /**
   * The rise of the land behind: how far up from the shore each line is and how high it swells, as
   * shares of the picture's height; how long the swells are, in pixels; and how strong the lines.
   */
  hills: {
    lines: [
      [0.3, 0.14],
      [0.44, 0.1],
    ],
    long: 130,
    ink: 0.32,
  },
  /** The anchor that marks a harbour with nothing of the player's on it: its size, and how far up the shore. */
  mark: { size: 1.8, up: 14 },
} as const;
