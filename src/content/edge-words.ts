/** What is said about the edge of the planet, and what is in it. Drafted by Claude for Evan's edit. */
import type { Works } from "./fight-words";
import { BEASTS, type BeastKind, HAZARDS, type HazardKind, RELICS, type RelicKind } from "./rim";

type Scale = readonly (readonly [number, string])[];

export const EDGE_WORDS = {
  hazardSeen: (kind: HazardKind) => `${HAZARDS[kind].name}. ${HAZARDS[kind].about}`,
  /** What it did, by the least damage that earns these words. */
  hazard: {
    wave: [
      [
        15,
        "The standing wave finally broke, right on top of you. It took a big fucking bite out of the hull.",
      ],
      [0, "The standing wave broke a little, and you were under it. The hull took some of it."],
    ],
    /** By what the ship goes by. */
    light: {
      sails: [
        [10, "The old light went over your sails, and burned the shit out of them."],
        [
          0,
          "The old light went over your sails. Now they've got holes in them, with neat little edges.",
        ],
      ],
      engine: [
        [10, "The old light went over your engine, and cooked the shit out of it."],
        [
          0,
          "The old light went over your engine. Now it's got a hole in it, with neat little edges.",
        ],
      ],
    },
    engine: [
      [
        0,
        "The tide engine's got the boat. It drags you in, then it shoves you out, and it doesn't give a shit which way you were headed.",
      ],
    ],
  } satisfies Record<Exclude<HazardKind, "light">, Scale> & Record<"light", Record<Works, Scale>>,
  relicSeen: (kind: RelicKind) => `${RELICS[kind].name}. ${RELICS[kind].about}`,
  relicFed: {
    stiller: "The stiller's been fed. The current in this region has damn near stopped.",
    bellows:
      "The bellows have been fed. Now the wind in this region blows whichever way you're going, the suck-up.",
    ear: "The ear's been fed. Whatever it hears in this region goes on your chart.",
  } satisfies Record<RelicKind, string>,
  relicStopped: {
    stiller: "The stiller's run out of food and quit. The current's back.",
    bellows:
      "The bellows have run out of food and quit. The wind's back to blowing wherever the hell it likes.",
    ear: "The ear's run out of food and quit listening. What it told you is still on the chart.",
  } satisfies Record<RelicKind, string>,
  beastSeen: (kind: BeastKind) => `${BEASTS[kind].name}. ${BEASTS[kind].about}`,
  beastGone: {
    follower: "The follower's gone. Your food's your own again.",
    hush: "The hush has gone off to be quiet someplace else, and the wind's back where it was.",
    visitor: "The island that isn't has left. Now it really isn't.",
  } satisfies Record<BeastKind, string>,
  beastAte: (amount: number) =>
    `The follower ate ${amount === 1 ? "one of your provisions" : `${amount} of your provisions`}. It was very polite about it, the big fat thief.`,
  beastFed: "The follower's full, and now it likes you. It's going to go find you something nice.",
  beastBrought: (good: string) =>
    `The follower left some ${good.toLowerCase()} on the deck, like a cat with a dead bird.`,
  beastLeaving:
    "The island that isn't is about to leave. It goes at dusk, and it takes anybody who's still anchored to it.",
  carriedOff:
    "The island left at dusk, and dragged you off with it. Nobody's hurt. Nobody's anywhere near where they were, either.",
} as const;

/** The cards for a relic alongside, and for a beast close by. */
export const EDGE_CARD = {
  /** What it eats, and for how long it then works. */
  eats: (what: string, days: string) => `Eats ${what}, and works for ${days}.`,
  idle: "It isn't running.",
  going: (left: string) => `Going, for ${left} more.`,
  feed: (what: string) => `Feed it ${what}`,
  nothing: "There is nothing here that eats.",
  /** Of the beasts: how things stand, and what it wants. */
  hungry: (n: number) =>
    `It would like ${n === 1 ? "one more provision" : `${n} more provisions`}. It's good to people who feed it.`,
  manners: "If nobody offers, it helps itself. A fast boat can lose it.",
  fond: "It's full, and it likes you. It's bringing you things up from the bottom.",
  bored: "It's lost interest in you, and it's leaving, in no kind of hurry.",
  throw: (n: number) => `Throw it ${n === 1 ? "one provision" : `${n} provisions`}`,
  noFood: "It wants provisions, and you have none aboard.",
  inside: "There's no wind in here. The crew's rowing, and they won't shut up about it.",
  outside: (way: string) => `There's no wind in there. The whole thing is drifting ${way}.`,
  dusk: (left: string) => `It leaves at dusk, in ${left}.`,
} as const;

/** Refusals in words of their own. */
export const EDGE_BARS = {
  feed: {
    "too-far": "Get closer. It can't reach that far, and has tried.",
    "not-stopped": "Anchor first. It takes its time over a meal.",
    "not-now": "It's full, and can't hold any more.",
    short: "You don't have what it eats aboard.",
  },
} as const;

/** Beside a site that holds several times what others do. */
export const RICH_WORDS =
  "There's several times more here than there should be. Nobody else is dumb enough to come out here for it.";
