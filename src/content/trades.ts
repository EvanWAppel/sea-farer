import type { Goods } from "./goods";
import type { Band } from "./tuning";

/**
 * Strange trades: what a site gives you for staying too long. Each one helps and hinders, and lasts
 * until it is dealt with. Drafted by Claude for Evan's edit (T-208). The trade itself stays strange and
 * straight-faced; what the crew makes of it is in their voice (D-066).
 */

/** Multipliers are 1 when nothing is going on; additions are 0. */
export const NO_EFFECTS = {
  /** Multiplies speed under sail. */
  speed: 1,
  /** Multiplies how fast the boat turns. */
  turn: 1,
  /** Multiplies how fast the crew works a site. */
  gather: 1,
  /** Multiplies what the crew eats. */
  appetite: 1,
  /** Multiplies how far off islands are spotted. */
  sight: 1,
  /** Multiplies the weight of cargo by day. */
  dayWeight: 1,
  /** Multiplies the weight of cargo by night. */
  nightWeight: 1,
  /** Multiplies damage to the hull. */
  hurt: 1,
  /** Multiplies how hard the current pushes the boat. */
  current: 1,
  /** Multiplies what the hazards near the edge do to the ship. */
  hazards: 1,
  /** Adds room in the hold. */
  hold: 0,
  /** Adds degrees to the no-sail zone. */
  noSail: 0,
  /** Adds a push that needs no wind, as a share of the hull's top speed. */
  thrust: 0,
  /** Adds hull points mended in a day at sea, up to what a patch can do. */
  mends: 0,
  /** Multiplies the current an anchor will hold in. */
  anchor: 1,
  /** Multiplies how fast sites take notice. */
  unease: 1,
  /** Multiplies how far off pirates give chase. */
  pirates: 1,
  /** Multiplies the hands it takes to sail properly. */
  needs: 1,
  /** Multiplies damage to the sails. */
  rigHurt: 1,
  /** Multiplies the chance that a shot of ours hits, and that one of theirs does. */
  aim: 1,
  dodge: 1,
  /** Multiplies how hard we are to board. */
  rail: 1,
  /** Multiplies what mending does in a fight. */
  repair: 1,
  /** Multiplies the share of our hands lost in a fight. */
  fells: 1,
  /** Multiplies what mending in port takes, in goods or in coin. */
  mending: 1,
};

export type Effects = typeof NO_EFFECTS;

export type Ending =
  /** Take it to an island this far away. */
  | { how: "deliver"; near: number; far: number }
  /** Hand these over in port. */
  | { how: "pay"; goods: Partial<Goods> }
  /** Wait this many days. */
  | { how: "wait"; days: number };

export interface Trade {
  name: string;
  /** Said when it happens. */
  story: string;
  gift: string;
  cost: string;
  effects: Partial<Effects>;
  ending: Ending;
  /** Said when it is over. */
  farewell: string;
  /** Which waters it happens in. */
  band: Band;
}

export const TRADES = {
  passenger: {
    name: "A passenger",
    story:
      "Somebody in a good coat is sitting on the cargo. They say they were always coming. Sure, pal.",
    gift: "The wind favours you: a tenth faster",
    cost: "Eats as much as the rest of you together",
    effects: { speed: 1.1, appetite: 2 },
    ending: { how: "deliver", near: 9000, far: 28_000 },
    farewell: "The passenger steps off, thanks the boat by name, and doesn't thank you. Asshole.",
    band: "easy",
  },
  gull: {
    name: "An assigned gull",
    story: "A gull has been assigned to you. It has the paperwork, and has shit on it.",
    gift: "Sees islands half as far again",
    cost: "Sits on the tiller: turning is a fifth slower",
    effects: { sight: 1.5, turn: 0.8 },
    ending: { how: "wait", days: 4 },
    farewell: "The gull has been reassigned.",
    band: "easy",
  },
  debt: {
    name: "A debt to a hill",
    story:
      "A hill has lent you some room in the hold. You didn't ask it to. Now you owe a goddamn hill.",
    gift: "Room for ten more in the hold",
    cost: "The crew works a quarter slower, out of guilt",
    effects: { hold: 10, gather: 0.75 },
    ending: { how: "pay", goods: { ore: 6 } },
    farewell: "The debt is settled. The hill has sent a receipt, by landslide.",
    band: "easy",
  },
  ballast: {
    name: "Night ballast",
    story:
      "The cargo works days now. When the sun goes down it lies there like a drunk, and weighs like one.",
    gift: "Cargo weighs half as much by day",
    cost: "Cargo weighs double by night",
    effects: { dayWeight: 0.5, nightWeight: 2 },
    ending: { how: "wait", days: 6 },
    farewell: "The cargo weighs what it weighs again. It looks embarrassed. Good.",
    band: "middling",
  },
  extra: {
    name: "One more than you left with",
    story:
      "You count the crew, and there's one too many. Everybody remembers everybody. Nobody says shit.",
    gift: "The crew works a third faster",
    cost: "Eats half as much again",
    effects: { gather: 1.35, appetite: 1.5 },
    ending: { how: "pay", goods: { provisions: 5 } },
    farewell: "You count the crew. The number is right. Nobody will say who it was.",
    band: "middling",
  },
  engine: {
    name: "Something under the deck",
    story:
      "Something under the deck has started to hum. It's in tune with the wind, and nobody's going down to look.",
    gift: "Sails ten degrees closer to the wind",
    cost: "Turns a quarter slower",
    effects: { noSail: -10, turn: 0.75 },
    ending: { how: "deliver", near: 12000, far: 30_000 },
    farewell: "The hum goes ashore without using the gangplank.",
    band: "middling",
  },
  log: {
    name: "Tomorrow's log",
    story:
      "Somebody's filled in tomorrow in the ship's log, in your handwriting. It's not flattering.",
    gift: "Sees islands twice as far off",
    cost: "The hull takes half as much damage again. It was already written down",
    effects: { sight: 2, hurt: 1.5 },
    ending: { how: "wait", days: 6 },
    farewell: "The log has run out of things it's sure of. Join the club.",
    band: "hard",
  },
  opinion: {
    name: "The sea's good opinion",
    story: "The sea likes you, and has decided to keep you. It is being very gentle about it.",
    gift: "The current pulls half as hard",
    cost: "A tenth slower: it would like you to stay",
    effects: { current: 0.5, speed: 0.9 },
    ending: { how: "pay", goods: { glow: 3 } },
    farewell: "The sea has reconsidered. It says this isn't about you. That's what they all say.",
    band: "hard",
  },
} as const satisfies Record<string, Trade>;

export type TradeId = keyof typeof TRADES;
export const TRADE_IDS = Object.keys(TRADES) as TradeId[];
