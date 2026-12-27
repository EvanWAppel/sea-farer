/** Independent harbours: numbers are *start values*, words drafted by Claude for Evan's edit (T-310). */
import type { Good, Goods } from "./goods";

type OuterRing = "inner" | "middle" | "rim";
/** How likely each good is to be drawn. */
type Chances = Partial<Goods>;

export const PORTS = {
  /** Harbours in a region: the fewest and the most, by ring. */
  harbours: { inner: [2, 2], middle: [1, 3], rim: [1, 1] },
  /** Each is on one of this many of the region's largest islands. */
  largest: 4,
  /** How many goods a port makes and lacks, */
  makes: [1, 2],
  lacks: [1, 2],
  /** and which. Raw goods are made near the hub, and found goods sold near the rim. */
  made: {
    inner: { timber: 3, fibre: 3, ore: 2, provisions: 3, planks: 1, canvas: 1 },
    middle: { timber: 1, ore: 2, provisions: 1, planks: 2, canvas: 2, metal: 2, salvage: 1 },
    rim: { metal: 1, salvage: 3, glow: 4 },
  } satisfies Record<OuterRing, Chances>,
  wanted: {
    inner: { timber: 1, fibre: 1, ore: 1, planks: 1, canvas: 1, metal: 2, salvage: 2, glow: 2 },
    middle: { timber: 2, fibre: 2, ore: 1, provisions: 2, metal: 1, salvage: 1, glow: 2 },
    rim: { timber: 2, ore: 1, provisions: 3, planks: 2, canvas: 2 },
  } satisfies Record<OuterRing, Chances>,

  /**
   * What an ordinary port keeps of each good near the hub. About a skiff-load, less for the dear ones.
   */
  keeps: {
    timber: 20,
    fibre: 40,
    ore: 13,
    provisions: 40,
    salvage: 10,
    glow: 8,
    planks: 16,
    canvas: 20,
    metal: 10,
  } satisfies Record<Good, number>,
  /** Times that, by ring: farther out there are fewer ships, and they had better be big ones. */
  bulk: { inner: 1, middle: 3, rim: 5 },
  /** What it keeps, and what it charges, next to that: of goods it makes, and goods it lacks. */
  plenty: { stock: 2, price: 0.5 },
  scarce: { stock: 0.5, price: 2 },
  /** How sharply prices fall as stock piles up, and rise as it runs out. */
  curve: 1.15,
  /** The port's share, added to what you pay and taken from what you get. */
  cut: 0.08,
  /** Days for `keeps` of a good to come in, or be got rid of. */
  settles: 6,

  /** Points of hull or rig mended for one coin. */
  perCoin: 2,
  /** Coin to sign on one more hand. */
  signOn: 12,
} as const;

export const PORT_WORDS = {
  title: (island: string) => `Harbour at ${island}`,
  /** What the place is like, by ring. `harbourLine` chooses. */
  harbours: {
    inner: [
      "A harbour wall, a bell, and a man who is paid to disagree with the bell.",
      "The harbour master has been expecting you, or somebody, for some time.",
      "Moorings are free. The rope is not.",
      "Everything here is weighed twice, in case it changes its mind.",
      "The sign says Welcome. A smaller sign lists the exceptions.",
      "There is a queue for the harbour office, and nobody at the front of it.",
      "A tidy quay. The sea has been asked to wipe its feet.",
    ],
    middle: [
      "The quay has been extended to reach the sea, which keeps moving.",
      "The lighthouse points inland. Nobody has complained from that direction.",
      "The harbour clock is right. Everything else is adjusted to suit.",
      "They charge by the length of the boat, and measure it in the evening, when it is longer.",
      "The locals wave. It takes a while to see that it isn't at you.",
      "The harbour was here first. The island was brought in later, to go with it.",
      "All the boats here face the same way. Yours has started to.",
    ],
    rim: [
      "The jetty is tied on. So is the harbour master.",
      "They ask which way you came from, and write down the other one.",
      "The harbour bell rings by itself, to keep in practice.",
      "The inn has a view of the edge. Rooms without one cost more.",
      "Nothing here is put down without a rope on it.",
      "The tide goes out here. Nobody likes to ask it about the rest.",
      "There is a visitors' book. It is mostly first names, and mostly the same one.",
    ],
  } satisfies Record<OuterRing, readonly string[]>,
  /** Given names of goods, already joined: "timber and ore". */
  makes: (goods: string) => `They have more ${goods} than they have room for. It is cheap.`,
  lacks: (goods: string) => `They are short of ${goods}, and past pretending otherwise.`,
  hire: "Sign on a hand",
  hireCost: (coin: number) => `${coin} coin. They have already packed.`,
  crewFull: "There is no room for another hand. They have looked.",
  repair: "Have it mended",
  repairCost: (coin: number) => `${coin} coin to make the hull and sails good. They tutted first.`,
  /** For home, given what it takes: "4 timber and 2 canvas". */
  repairHome: (goods: string) => `${goods} to make the hull and sails good`,
  sound: "Nothing to mend. They seem a little let down.",
} as const;

/** The line for a harbour: always the same one for the same island. */
export function harbourLine(ring: OuterRing, island: number): string {
  const lines = PORT_WORDS.harbours[ring];
  return lines[island % lines.length] as string;
}
