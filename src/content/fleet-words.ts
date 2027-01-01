import { days, hands, start } from "./empire-words";
import type { HullId, Slot } from "./hulls";
import { DEPTH_NAMES, type REFUSED } from "./text";
import { type Effects, NO_EFFECTS } from "./trades";
import { type Depth, HULL } from "./tuning";

/**
 * Ships, what is fitted to them, and people with names. Drafted by Claude for Evan's edit (T-507).
 * The notices are the ship's log, in the crew's voice (D-066). Labels, figures, effects and refusals stay plain.
 */

const coin = (n: number) => `${Number(n.toFixed(1))} coin`;

/** The pages of a harbour. */
export const PAGES = {
  ship: "Ship",
  crew: "Crew",
  island: "The island",
  harbour: "Harbour",
  market: "Market",
  workshop: "Workshop",
} as const;

/** Beside the name of each page: whatever is worth going there for. */
export const PAGE_NOTES = {
  mend: "wants mending",
  toFit: (n: number) => `${n} to fit`,
  sound: "sound",
  seeking: (role: string) => `a ${role.toLowerCase()} is looking`,
  unpaid: "owed pay",
  short: "short of hands",
  hands,
  waiting: (n: number) => (n === 1 ? "a ship waits" : `${n} ships wait`),
  busy: (n: number) => (n <= 0 ? "finished" : `ready in ${days(n)}`),
  idle: "idle",
} as const;

export const SLOT_NAMES = {
  arms: "Arms",
  sails: "Sails",
  plate: "Plate",
  hold: "Hold",
  gadget: "Gadgets",
} as const satisfies Record<Slot, string>;

/** Why somebody would want one. A test holds each of these against the numbers in hulls.ts. */
export const WANTED = {
  skiff: "Turns the quickest, and one hand can sail it.",
  cutter: "The smallest that takes deck guns or plate. Four hands will do.",
  sloop: "The fastest there is, and carries two gadgets.",
  brig: "Carries more for each hand it needs than anything else that takes guns.",
  frigate: "Room for four arms and two of plate, and only a sloop outruns it.",
  leviathan: "Carries, takes and holds the most of everything. Turns when it's good and ready.",
} as const satisfies Record<HullId, string>;

/** Changing what a ship goes by. */
export const REFIT = {
  title: "What drives it",
  /** The one it has. */
  now: (name: string, about: string) => `${name}, now. ${about}`,
  /** Where another would come from. */
  elsewhere: "Look under Boats at your harbours. Steam starts one sea out, solar two.",
  /** What one takes beside goods and days. */
  yard: "It takes a shipyard.",
  part: (name: string) => `It is built round one of these: ${name}.`,
  /** Beside a hull that could be built. */
  asBuilt: "It is built with sails. For anything else, it takes a refit once it's launched.",
  /** One that is made, and why it isn't in the ship it is for. Given what that is called. */
  waits: (called: string) =>
    `It is made, and only fits the ${called}. It goes in when you anchor here in that ship.`,
  same: (called: string) =>
    `Made, but the ${called} has one like it already. Take it off to get back what it cost.`,
  led: (called: string) =>
    `Made, but a captain has the ${called}. It waits, or you can take it off to get back what it cost.`,
  gone: (called: string) =>
    `Made, but the ${called} isn't yours any more. Take it off to get back what it cost.`,
} as const;

export const YARD = {
  title: "Ships",
  laidUp: "Laid up here",
  /** A ship on its way to being useful. */
  ready: "Ready to sail",
  coming: (n: number) => `On its way, here in ${days(n)}`,
  /** Given what the ship goes by as well, sails or an engine. */
  state: (hull: string, by: string, rig: string) => `Hull: ${lower(hull)}. ${by}: ${lower(rig)}.`,
  aboard: "Aboard",
  nothing: "Nothing and nobody",
  fitted: "Fitted",
  bare: "Nothing",
  change: "Change to it",
  /** What stays in the ship that is left: hands there is no berth for, and cargo there is no room for. */
  changeAbout: (called: string, left: number, cargo: number) => {
    const stays = [
      ...(left > 0 ? [hands(left)] : []),
      ...(cargo > 0 ? [`${cargo} of the cargo by weight`] : []),
    ];
    return stays.length === 0
      ? `Everyone and everything comes along. The ${called} stays here.`
      : `${start(stays.join(" and "))} would stay here, in the ${called}.`;
  },
  /** Given what the crew counts as in the ship it has, and in the other, if that isn't the same. */
  changeCrew: (was: string, is: string) =>
    `Your crew counts as ${was.toLowerCase()} in this one, and as ${is.toLowerCase()} in that one.`,
  /** The line about it, in the table of the two. */
  crew: "What the crew counts as",
  changeShort: (has: number, needs: number) =>
    `You need ${needs} hands to sail it worth a damn, and it would have ${has}.`,
  sell: "Sell it",
  sellAbout: (n: number) => `They will give you ${coin(n)}`,
  sellSure: (n: number) => `Sell it for ${coin(n)}`,
  keep: "Keep it",
  sellAsk: "What is fitted to it goes with it. It isn't coming back.",
  /** Opens the figures of a hull that could be built, under its line in the workshop. */
  figures: "How it compares",
  compare: "Next to the ship you have",
  yours: "Yours",
  this: "This one",
  better: "better",
  worse: "worse",
  /** Said for a hull not built yet. */
  asBuilt: "As it comes from the yard, with nothing fitted.",
} as const;

function lower(words: string): string {
  return words.charAt(0).toLowerCase() + words.slice(1);
}

/** What there is to know about how a ship sails, whoever's it is. */
export const FIGURES = {
  speed: { name: "Speed", says: (n: number) => `${n.toFixed(1)} knots` },
  turn: { name: "Turning", says: (n: number) => `${Math.round(n)}° a second` },
  room: { name: "Carries", says: (n: number) => `${Math.round(n)} by weight` },
  least: { name: "Hands it needs", says: (n: number) => `${n}` },
  /** With the least it needs, so it goes right after that. */
  eats: {
    name: "Eats a day, with that many",
    says: (n: number) => `${n.toFixed(1)} provisions`,
  },
  most: { name: "Hands it has room for", says: (n: number) => `${n}` },
  tough: {
    name: "Toughness",
    says: (n: number) => (n === 1 ? "a skiff's" : `${n} times a skiff's`),
  },
} as const;
/** The water a hull is fit for, by the deepest of it. */
export const WATER: { name: string; says: Record<Depth, string> } = {
  name: "Away from the rim",
  says: {
    shallow: "Shallow water only",
    deep: "Shallow and deep",
    ocean: "Anywhere, ocean too",
  },
};
/** Of a ship that would put home out of reach: the water in the way that is too deep for it. */
export const CUT_OFF = (depth: Depth, home: string) =>
  `It can't cross the ${DEPTH_NAMES[depth].toLowerCase()} to ${home}.`;
export const PLACES = (slot: string) => `Places for ${slot.toLowerCase()}`;

/** Ships kept anywhere, on the empire screen. */
export const FLEET_WORDS = {
  title: "Ships laid up",
  sailing: (called: string, hull: string) =>
    `You are aboard the ${called}, a ${hull.toLowerCase()}.`,
  none: "You have no others. They can be built in a harbour of yours, or taken from somebody.",
  count: (n: number) => (n === 1 ? "One ship laid up." : `${n} ships laid up.`),
  home: "home",
  at: (hull: string, place: string) => `${hull}, at ${place}`,
  coming: (n: number) => `On its way, there in ${days(n)}`,
  show: "Show it on the chart",
} as const;

export const FITTING = {
  title: "Fitting out",
  filled: (used: number, all: number) =>
    all === 0
      ? "no place for any"
      : used === all
        ? `${all} of ${all}, full`
        : `${used} of ${all} filled`,
  aboard: (n: number) => (n === 1 ? "aboard" : `${n} aboard`),
  locker: (n: number) => (n === 1 ? "in the locker" : `${n} in the locker`),
  fit: "Fit",
  takeOff: "Take off",
  empty: "Nothing fitted, and nothing in the locker. The workshop makes most things.",
  /** For something made in the workshop that there will be no place for. */
  toLocker: "Will wait in the locker.",
  /** What a fitting does for the hold and the bunks. */
  room: (n: number) => `carries ${n} more`,
  berths: (n: number) => `has room for ${n === 1 ? "one more hand" : `${n} more hands`}`,
  but: "But",
} as const;

interface EffectWords {
  more: (n: string) => string;
  less: (n: string) => string;
  /** Which of the two you would rather have. */
  good: "more" | "less";
  /** Counted as it stands, rather than as a share. */
  points?: true;
}

const EFFECT_WORDS: Record<keyof Effects, EffectWords> = {
  speed: { good: "more", more: (n) => `${n} faster`, less: (n) => `${n} slower` },
  turn: { good: "more", more: (n) => `turns ${n} quicker`, less: (n) => `turns ${n} slower` },
  gather: { good: "more", more: (n) => `gathers ${n} faster`, less: (n) => `gathers ${n} slower` },
  appetite: { good: "less", more: (n) => `eats ${n} more`, less: (n) => `eats ${n} less` },
  sight: {
    good: "more",
    more: (n) => `sees land ${n} farther off`,
    less: (n) => `sees land ${n} less far off`,
  },
  dayWeight: {
    good: "less",
    more: (n) => `cargo weighs ${n} more by day`,
    less: (n) => `cargo weighs ${n} less by day`,
  },
  nightWeight: {
    good: "less",
    more: (n) => `cargo weighs ${n} more by night`,
    less: (n) => `cargo weighs ${n} less by night`,
  },
  hurt: {
    good: "less",
    more: (n) => `the hull takes ${n} more damage`,
    less: (n) => `the hull takes ${n} less damage`,
  },
  current: {
    good: "less",
    more: (n) => `the current pulls ${n} harder`,
    less: (n) => `the current pulls ${n} less`,
  },
  hazards: {
    good: "less",
    more: (n) => `waves, lights and engines do ${n} more to it`,
    less: (n) => `waves, lights and engines do ${n} less to it`,
  },
  hold: {
    good: "more",
    points: true,
    more: (n) => `carries ${n} more`,
    less: (n) => `carries ${n} less`,
  },
  noSail: {
    good: "less",
    points: true,
    more: (n) => `sails ${n}° less close to the wind`,
    less: (n) => `sails ${n}° closer to the wind`,
  },
  thrust: {
    good: "more",
    more: (n) => `moves at ${n} of full speed with no wind`,
    less: (n) => `drags at ${n} of full speed`,
  },
  mends: {
    good: "more",
    points: true,
    more: (n) => `mends ${n} of the hull a day at sea, as far as ${HULL.patch.upTo}`,
    less: (n) => `loses ${n} of the hull a day at sea`,
  },
  anchor: {
    good: "more",
    more: (n) => `anchors in currents ${n} stronger`,
    less: (n) => `the anchor drags in currents ${n} weaker`,
  },
  unease: {
    good: "less",
    more: (n) => `places notice you ${n} faster`,
    less: (n) => `places notice you ${n} slower`,
  },
  pirates: {
    good: "less",
    more: (n) => `pirates give chase from ${n} farther off`,
    less: (n) => `pirates only give chase from ${n} nearer`,
  },
  needs: {
    good: "less",
    more: (n) => `takes ${n} more hands to sail`,
    less: (n) => `takes ${n} fewer hands to sail`,
  },
  rigHurt: {
    good: "less",
    more: (n) => `the sails take ${n} more damage`,
    less: (n) => `the sails take ${n} less damage`,
  },
  aim: {
    good: "more",
    more: (n) => `your shots hit ${n} more often`,
    less: (n) => `your shots hit ${n} less often`,
  },
  dodge: {
    good: "less",
    more: (n) => `their shots hit ${n} more often`,
    less: (n) => `their shots hit ${n} less often`,
  },
  rail: { good: "more", more: (n) => `${n} harder to board`, less: (n) => `${n} easier to board` },
  repair: {
    good: "more",
    more: (n) => `mends ${n} more in a fight`,
    less: (n) => `mends ${n} less in a fight`,
  },
  fells: {
    good: "less",
    more: (n) => `loses ${n} more hands in a fight`,
    less: (n) => `loses ${n} fewer hands in a fight`,
  },
  mending: {
    good: "less",
    more: (n) => `mending in port takes ${n} more`,
    less: (n) => `mending in port takes ${n} less`,
  },
};

/** One effect in words, straight from its number, or null if it changes nothing. */
export function effectWords(
  id: keyof Effects,
  value: number,
): { says: string; good: boolean } | null {
  const by = value - NO_EFFECTS[id];
  const { more, less, good, points } = EFFECT_WORDS[id];
  const size = Math.abs(by);
  const n = points ? `${Number(size.toFixed(1))}` : `${Math.round(size * 100)}%`;
  if (size < 0.005) return null;
  return by > 0
    ? { says: more(n), good: good === "more" }
    : { says: less(n), good: good === "less" };
}

export const CREW_WORDS = {
  title: "People with names",
  who: (name: string, trait: string) => `${name}, ${trait}`,
  none: "Nobody aboard has a name yet. You shout “you there”, and the hands have been very good about it.",
  wage: (n: number) => `${coin(n)} a day`,
  wages: (n: number) => `Wages come to ${coin(n)} a day in all.`,
  owed: (n: number) => (n < 1 ? "Paid up" : `Owed ${coin(n)}`),
  late: (behind: number, patience: number) =>
    `${days(behind)} behind. At ${patience}, they leave at the next port.`,
  payOff: "Pay off",
  payOffName: (name: string) => `Pay off ${name}`,
  seeking: "Looking for a berth",
  nobody: "Nobody here is looking for a berth. Another day, somebody may be.",
  /** With one of everybody aboard. */
  allFound: "Nobody here is looking for a berth. You have one of everybody already.",
  notHere: "Nobody comes here looking for a berth. They wait in ports with a market.",
  signOn: "Sign on",
  signOnName: (name: string) => `Sign on ${name}`,
  fee: (fee: number, wage: number) => `${coin(fee)} now, then ${coin(wage)} a day`,
  hands: "Hands",
  aboard: (n: number, most: number) => `${start(hands(n))} aboard, with room for ${most}.`,
  needs: (n: number) => `It wants ${n} to sail worth a damn.`,
  eats: (n: number) => `They eat ${Number(n.toFixed(1))} provisions a day at sea.`,
  ashore: "Put a hand ashore",
  ashoreLeaves: (n: number) => `Leaves ${n} aboard. They will find something else.`,
  /** On the card at sea. */
  brief: (n: number) => (n === 1 ? "One with a name" : `${n} with names`),
  role: (name: string, role: string) => `${name}, ${role.toLowerCase()}`,
  unpaid: "owed pay",
  /** Landing hands on an island, when only people with names are left. */
  landNamed: "The rest have names, and signed on for the ship",
} as const;

/** Sending a beaten ship home. */
export const SENDING = {
  goes: (n: number, place: string, time: number) =>
    `${start(hands(n))} will sail it to ${place}, and be there in ${days(time)}.`,
  leaves: (n: number) => `That leaves ${n} with you.`,
  home: "your home port",
} as const;

export const FLEET_NOTICE = {
  launched: (called: string, hull: string, place: string) =>
    `The ${called} is finished, and waits for you at ${place}. It's a ${hull.toLowerCase()}, and it's been warned about you.`,
  broughtIn: (called: string, hull: string, place: string) =>
    `The ${called} has been brought in to ${place}: one ${hull.toLowerCase()}, slightly used. Your hands are still aboard it.`,
  refitted: (called: string, drive: string) =>
    `The ${called} goes by ${drive.toLowerCase()} now. The crew has been told which parts are hot, and has touched them all to check.`,
  /** The same, back under sail. */
  rigged: (called: string) =>
    `The ${called} is back under sail. It's quiet again, and the crew has had to start talking to each other.`,
  found: (name: string, does: string, fitted: boolean) =>
    `Under everything else was a thing that somebody had made: ${name.toLowerCase()}. ${does} ` +
    (fitted
      ? "It has fitted itself. Nobody's arguing."
      : "It's in the locker, until there's somewhere to put it."),
  /** A part of something bigger, which is no use yet. Given what it is called. */
  foundPart: (name: string) =>
    `Something in there has let go of ${name.toLowerCase()}, and seems glad to be rid of it. It's in the locker. A shipyard could build an engine round it, if anybody there is that fucking stupid.`,
  /** It has come out of an engine that is no more. */
  savedPart: (name: string) =>
    `${name} is back in the locker. The engine it drove is gone, and nobody's told it. It's still fucking warm.`,
  signedOn: (name: string, role: string) =>
    `${name} is aboard as ${role.toLowerCase()}, and has already moved somebody's hammock.`,
  fell: (name: string, role: string) =>
    `${name}, your ${role.toLowerCase()}, was lost in the fight. None of the hands wants a name any more.`,
  left: (name: string, role: string) =>
    `${name}, your ${role.toLowerCase()}, has gone ashore over unpaid wages, and taken the good spoon, the son of a bitch.`,
  unpaid: (patience: number) =>
    `The coin has run out, and people with names are owed wages. ${patience} days of that and they leave at the next port. ` +
    "Sell something.",
  lostShips: (names: string, many: boolean) =>
    `${names} ${many ? "were" : "was"} laid up there, and ${many ? "are" : "is"} gone too.`,
} as const;

type Why = keyof typeof REFUSED;

const NO_BERTHS = "It hasn't berths for everyone aboard who has a name, and they won't share.";

/** Refusals that need other words than the usual ones, by the order that was refused. */
export const BARS = {
  craft: { short: "The workshop hasn't enough here to make that with." },
  build: {
    busy: "One building at a time. They've only got the one damn hammer.",
    short: "There isn't enough here to build that with.",
  },
  "build-ship": {
    "no-room": "Every berth here is taken. Sell a ship to free one.",
    short: "There isn't enough here to build one with.",
    "no-yard":
      "Too big to build here. It takes a shipyard: home built all the way up, or an island of yours with a harbour and a yard.",
  },
  refit: {
    fitted: "That is what drives it now.",
    "no-part":
      "That is built round a part nobody can make. Old machinery at the rim may give one up when it is fed. So might whatever is in the middle.",
    busy: "One engine at a time. There is one on the queue here already, or made and not taken off it.",
    short: "There isn't enough here to make one with.",
    "no-yard":
      "That takes a shipyard: home built all the way up, or an island of yours with a harbour and a yard.",
  },
  "take-ship": {
    "not-now": "It isn't ready to go anywhere yet.",
    "no-hands": NO_BERTHS,
  },
  "sell-ship": {
    "not-now":
      "Not while it is being built or brought in, or has anybody or anything aboard. Change to it and clear it out.",
  },
  fit: {
    part: "That is no use to a ship by itself. A shipyard builds an engine round it.",
    short: "There isn't one in the locker.",
    fitted: "The ship has as many of those as it can use.",
    "too-small": "This hull is too small for one. It has offered to try.",
    "no-slot": "There is no free place for it. Take something off first.",
    "too-heavy": "With that aboard it couldn't carry the cargo. Put some ashore first.",
  },
  unfit: {
    short: "There isn't one aboard.",
    "too-heavy": "Without it, the ship couldn't carry the cargo. Put some ashore first.",
    "crew-full": "Some of the hands sleep there. Put them ashore first.",
  },
  "sign-on": {
    "no-hands": "Nobody here is looking for a berth.",
    fitted: "You have one of those already, and the ship has room for one of each.",
    "crew-full": "There is no berth free. Put a hand ashore first.",
    "no-coin": "You haven't the coin to sign them on.",
  },
  dismiss: { "no-hands": "Nobody can be spared: the last hands aboard have to stay." },
  station: { "no-hands": "There is nobody to spare for that, or no berth to put them in." },
  commandeer: { "no-hands": NO_BERTHS },
  spoils: {
    "no-hands": "You can't spare the hands to sail it. People with names stay with you.",
    "no-room": "Every harbour of yours is full. Sell a ship to make room.",
  },
} as const satisfies Record<string, Partial<Record<Why, string>>>;
