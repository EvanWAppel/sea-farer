/** What is said about the edge of the planet, and what is in it. Drafted by Claude for Evan's edit. */
import { BEASTS, type BeastKind, HAZARDS, type HazardKind, RELICS, type RelicKind } from "./rim";

export const EDGE_WORDS = {
  hazardSeen: (kind: HazardKind) => `${HAZARDS[kind].name}. ${HAZARDS[kind].about}`,
  /** What it did, by the least damage that earns these words. */
  hazard: {
    wave: [
      [15, "The wave breaks, after all this time. It had been saving some of the hull for you."],
      [0, "The wave breaks, slightly. You were under it."],
    ],
    light: [
      [10, "The light has been over your sails, and has kept a good deal of them."],
      [0, "The light has been over your sails. There are holes with neat edges."],
    ],
    engine: [[0, "The tide engine has hold of you. It lets go when it changes its mind."]],
  } satisfies Record<HazardKind, readonly (readonly [number, string])[]>,
  relicSeen: (kind: RelicKind) => `${RELICS[kind].name}. ${RELICS[kind].about}`,
  relicFed: {
    stiller: "The stiller has been fed. The sea here has nearly stopped going anywhere.",
    bellows: "The bellows have been fed. The wind is waiting to see which way you turn.",
    ear: "The ear has been fed. It is telling the chart what it hears, in small writing.",
  } satisfies Record<RelicKind, string>,
  relicStopped: {
    stiller: "The stiller has stopped. The sea has remembered where it was going.",
    bellows: "The bellows have stopped. The wind has gone back to its own affairs.",
    ear: "The ear has stopped listening. What it told you is still on the chart.",
  } satisfies Record<RelicKind, string>,
  beastSeen: (kind: BeastKind) => `${BEASTS[kind].name}. ${BEASTS[kind].about}`,
  beastGone: {
    follower: "The follower has gone. It left the distance where it was.",
    hush: "The hush has gone somewhere else to be quiet.",
    visitor: "The island that isn't, isn't.",
  } satisfies Record<BeastKind, string>,
  beastAte: (amount: number) =>
    `The follower has had ${amount === 1 ? "one of the provisions" : `${amount} of the provisions`}. It was very discreet.`,
  beastFed:
    "The follower has had enough, and would like to do something for you. It is thinking what.",
  beastBrought: (good: string) =>
    `The follower has left some ${good.toLowerCase()} on the deck, and is looking the other way.`,
  beastLeaving:
    "The island that isn't is getting its things together. It leaves at dusk, with whoever is on it.",
  carriedOff:
    "It is dusk. The island has gone, and taken you some of the way. Nobody is hurt. Nobody is where they were.",
} as const;

/** The cards for a relic alongside, and for a beast close by. */
export const EDGE_CARD = {
  /** What it eats, and for how long it then works. */
  eats: (what: string, days: string) => `Eats ${what}, and works for ${days}.`,
  idle: "It isn't going.",
  going: (left: string) => `Going, for ${left} more.`,
  feed: (what: string) => `Feed it ${what}`,
  nothing: "There is nothing here that eats.",
  /** Of the beasts: how things stand, and what it wants. */
  hungry: (n: number) => `It would like ${n === 1 ? "one more provision" : `${n} provisions`}.`,
  manners: "If nobody offers, it helps itself. A fast boat can lose it.",
  fond: "It has been fed, and is grateful. It has begun bringing things up.",
  bored: "It has lost interest, and is leaving at its own pace.",
  throw: (n: number) => `Throw it ${n === 1 ? "one provision" : `${n} provisions`}`,
  noFood: "There is nothing left aboard that it would like.",
  inside: "There is no wind in here. The crew is rowing, and would like that noted.",
  outside: (way: string) => `No wind in there. It is drifting ${way}, without any.`,
  dusk: (left: string) => `It leaves at dusk, in ${left}.`,
} as const;

/** Refusals in words of their own. */
export const EDGE_BARS = {
  feed: {
    "too-far": "Get closer. It can't reach that far, and has tried.",
    "not-stopped": "Anchor first. It takes its time over a meal.",
    "not-now": "It has as much in it as it can hold.",
    short: "You haven't got what it eats aboard.",
  },
} as const;

/** Beside a site that holds several times what others do. */
export const RICH_WORDS =
  "There is several times more here than there should be. Nobody has come for it. You have seen why.";
