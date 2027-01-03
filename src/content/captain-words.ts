import type { CaptainMood, Refusal } from "../sim/state";
import { CAPTAINS, type Habit, LOYALTY, type OrderKind } from "./captains";
import { COMPANY } from "./company";
import { days, short, start } from "./empire-words";

/**
 * Captains: who they are, what they are told, and what they think of it. Every word is a draft (T-705).
 * What the log says of them is in the crew's voice (D-066). Labels, orders, odds and refusals stay plain.
 */

const coins = (n: number) => `${short(n)} coin`;
const share = (times: number) => `${Math.round(Math.abs(times - 1) * 100)}%`;
/** "A brig", and nothing here needs "an". */
const hullOf = (hull: string) => `a ${hull.toLowerCase()}`;
const islands = (n: number) => (n === 1 ? "one island" : `${n} islands`);
const isOrAre = (many: boolean) => (many ? "are" : "is");
const hasOrHave = (many: boolean) => (many ? "have" : "has");

export const CAPTAIN_WORDS = {
  open: "Captains",
  /** On the button, once an offer has been put aside. */
  openOffer: "Captains: an offer waits",
  /** While somebody has nothing to do. */
  openIdle: (n: number) => `Captains: ${n === 1 ? "one is" : `${n} are`} idle`,
  title: "Your captains",
  close: "Back to sea",
  about:
    "You give them orders by letter, and they write back, which is more than most captains bother to.",
  payroll: (n: number, coin: number) => `Wages come to ${coins(n)} a day. You have ${coins(coin)}.`,
  /** How many there can be, and the level that brings one more. */
  allowed: (have: number, most: number, next: number | null) =>
    have > most
      ? `${have} captains, and your level allows ${most}. They all stay, but nobody else will sign on.`
      : `${have} of the ${most} captains your level allows.${next === null ? "" : ` Level ${next} brings room for another.`}`,
  /** With nobody hired, or nobody to hire. */
  none: "Nobody sails for you yet.",
  how: [
    "Captains look for a ship in ports with a market. The tab in the harbour says when somebody does.",
    "They want a ship to go with it, so have one laid up: build it, or take it from somebody.",
    "Once hired, they do what they were last told until told otherwise, for a wage.",
  ],
  notYet: `Nobody wants to work for you yet. Hold ${CAPTAINS.islands} islands, and some fool will ask.`,
  /** What a habit is good for, and what it costs. */
  good: (s: string) => `For: ${s}.`,
  bad: (s: string) => `Against: ${s}.`,
  ship: "Ship",
  fitted: "Fitted",
  crew: "Crew",
  aboard: "Aboard",
  where: "Where",
  order: "Orders",
  pay: "Pay",
  mood: "Mood",
  shipOf: (called: string, hull: string) => `${called}, ${hullOf(hull)}`,
  orders: {
    supply: "Supply run",
    patrol: "Patrol",
    escort: "Escort",
    raid: "Raiding",
  } satisfies Record<OrderKind, string>,
  idle: "Waiting to be told",
  moods: { content: "Content", sour: "Unhappy", "for-sale": "Open to offers" },
  /** On the card, and in the list. */
  fullOrder: {
    supply: (from: string, to: string) => `Supply run, ${from} to ${to}`,
    patrol: (region: string) => `Patrol, ${region}`,
    escort: () => "Escort, with you",
    raid: (them: string) => `Raiding ${them}`,
  },
  wage: (n: number) => `${coins(n)} a day`,
  owed: (coin: number, behind: number) =>
    coin < 1 ? "Paid up" : `Owed ${coins(Math.floor(coin))}, which is ${days(behind)} of it`,
} as const;

/** Where somebody is. */
export const WHERE = {
  at: (place: string) => `At ${place}`,
  sailing: (place: string, n: number) => `On the way to ${place}, there in ${days(n)}`,
  mending: (place: string) => `At ${place}, being mended`,
  withYou: "With you",
  following: (place: string) => `Catching you up, by way of ${place}`,
} as const;

/** What a habit comes to, straight from its numbers. */
export function habitWords(habit: Habit): { good: string[]; bad: string[] } {
  const { pace = 1, hold = 1, strength = 1, wage = 1, sulks = 1 } = habit;
  const good: string[] = [];
  const bad: string[] = [];
  const say = (times: number, more: string, less: string, want: "more" | "less") => {
    if (times === 1) return;
    const isMore = times > 1;
    (isMore === (want === "more") ? good : bad).push(`${share(times)} ${isMore ? more : less}`);
  };
  say(pace, "faster", "slower", "more");
  say(hold, "more cargo", "less cargo", "more");
  say(strength, "stronger in raids and on patrol", "weaker in raids and on patrol", "more");
  say(wage, "more pay", "less pay", "less");
  say(sulks, "quicker to take offence", "slower to take offence", "less");
  return { good, bad };
}

/** In a harbour with a market. */
export const HIRING = {
  title: "Looking for a ship to command",
  nobody: "Nobody here is looking for a ship. Another day, somebody may be.",
  /** On the tab of the harbour, alone or with somebody looking for a berth. */
  note: "a captain is looking",
  noteBoth: "two people are looking",
  wages: (each: string) => `A day's pay goes by the ship: ${each}.`,
  wageFor: (hull: string, n: number) => `${short(n)} for ${hullOf(hull)}`,
  noShips:
    "You have no ship to give them. One has to be laid up: build it in a harbour of yours, or take it from somebody.",
  name: (called: string) => `Give them the ${called}`,
  /** `missing` is how many hands the ship is short of. */
  says: (hull: string, place: string, fee: number, missing: number, wage: number) =>
    `${start(hullOf(hull))}, at ${place}. ${coins(fee)} now` +
    (missing > 0
      ? `, the ${missing === 1 ? "hand" : `${missing} hands`} it is short of included`
      : "") +
    `, then ${coins(wage)} a day.`,
} as const;

export const MOOD_WORDS = {
  scale: (n: number) => `${Math.round(n)} of ${LOYALTY.most}`,
  /** What moves it, by what `driftOf` counts. */
  content: "Paid, and has something to do",
  idle: "Nothing to do",
  unpaid: (behind: number) => `${start(days(behind))} behind on pay`,
  why: "What moves it",
  /** When the next bad thing comes of it, at this rate. */
  until: {
    sour: (n: number) => `Unhappy in ${days(n)}, at this rate.`,
    "for-sale": (n: number) => `Open to offers in ${days(n)}, at this rate.`,
    gone: (n: number) => `Gone in ${days(n)}, at this rate, and the ship handed back.`,
  },
  /** The same, when there isn't the coin to pay them and it goes faster every day. */
  unpaidUntil: {
    sour: (n: number) => `Unhappy in ${days(n)}, if there is no pay.`,
    "for-sale": (n: number) => `Open to offers in ${days(n)}, if there is no pay.`,
    gone: (n: number) => `Gone in ${days(n)}, if there is no pay, and the ship handed back.`,
  },
  done: "Has had enough. The ship goes to a harbour of yours, and they go somewhere else.",
} as const;

/** Telling somebody what to do. */
export const ORDERING = {
  title: "Tell them what to do",
  never: "Never mind",
  /** At sea they finish the crossing first. */
  after: (place: string) => `They get to ${place} first.`,
  supply: {
    suggests: (from: string, to: string, lasts: number) =>
      lasts === Number.POSITIVE_INFINITY
        ? `${start(from)} to ${to}, for instance`
        : `${start(to)} needs food most, and has ${lasts < 1 ? "under a day" : days(lasts)} of it`,
    nowhere: "You hold nothing but home, and it can carry its own.",
    missing: "Choose at least one good for the outward trip.",
    from: "Load at",
    to: "Bring it to",
    name: (from: string, to: string) => `Carry from ${from} to ${to}`,
    way: (n: number) => `${start(days(n))} each way.`,
    first: (place: string, n: number) => `${start(days(n))} to get to ${place} first.`,
    noFood: (from: string) => `There is no food to spare at ${from}.`,
    back: "Whatever is made there comes back.",
    away: (n: number) => `${days(n)} away`,
    here: "the other end",
    spare: (goods: string) => `Spare: ${goods || "nothing"}`,
    lacks: (goods: string) => (goods ? `Short of ${goods}` : "Short of nothing"),
    homeLacks: "Takes any food, and some of everything",
    lasts: (n: number) =>
      n === Number.POSITIVE_INFINITY
        ? "Feeds itself"
        : `Food for ${n < 1 ? "under a day" : days(n)}`,
  },
  patrol: {
    nowhere: "You hold nothing but home, and nobody raids that.",
    about: (region: string) => `Keep watch over ${region}, for instance`,
    name: (region: string) => `Patrol ${region}`,
    adds: (n: number, held: number) =>
      `Adds ${short(n)} to the defence of ${islands(held)}, for as long as they are there.`,
    others: (n: number) => `Others there add ${short(n)}.`,
    gets: (n: number) => (n === 0 ? "They are there already." : `There in ${days(n)}.`),
    raid: (island: string, was: number, would: number) =>
      `${island} would hold off its raid ${would}% of the time, and not ${was}%.`,
    late: (island: string) => `Too far to be in time for the raid on ${island}.`,
    mend: "The ship is mended first.",
  },
  escort: {
    says: (theirs: number, yours: number) =>
      `Sails with you, and adds ${short(theirs)} to your ${short(yours)} in a fight. ` +
      `${COMPANY.side - 1} at a time can join one.`,
    unarmed: "Sails with you. The ship is unarmed, so in a fight it only watches.",
  },
  raid: {
    about: (names: string) => `Go after what ${names} can't guard`,
    peace: "You are at war with nobody. It has to be somebody.",
    name: (them: string) => `Raid ${them}`,
    /** What they would go for, the chances, and the coin in it. */
    cargo: (island: string) => `A cargo off ${island}`,
    quay: (island: string) => `The quay at ${island}`,
    odds: (theirs: number, own: number, percent: number, coin: number) =>
      `Strength ${short(theirs)} against ${short(own)}: ${percent}% that they win, and ${coins(coin)} if they do.`,
    sinks: "Beaten, they lose the ship.",
    limps: "Beaten, they come home to mend.",
    nothing: "There is nothing of theirs left to go for.",
    mend: "The ship is mended first.",
  },
  idle: {
    name: "Nothing for now",
    says: (n: number) => `They wait in harbour, and think ${short(n)} a day less of you for it.`,
  },
} as const;

/** Ships, and parting with people. */
export const COMMAND = {
  title: "Their ship",
  none: "No other ship of yours is laid up where they are.",
  name: (called: string) => `Move them to the ${called}`,
  says: (hull: string, was: number, wage: number) =>
    `${start(hullOf(hull))}. ${coins(wage)} a day, where it was ${short(was)}.`,
  /** Once, on top of the wage. */
  costs: (coin: number) => `Costs ${coins(coin)}.`,
  bigger: `They will think ${LOYALTY.promoted} better of you.`,
  same: "They will hardly notice.",
  smaller: `It is smaller. They will think ${Math.abs(LOYALTY.demoted)} worse of you.`,
  /** Asked again, of a smaller one. */
  smallerAsk: (name: string, called: string) =>
    `The ${called} is smaller than what ${name} has now, and ${name} can count. ` +
    `They will think ${Math.abs(LOYALTY.demoted)} worse of you, and giving it back won't undo all of that.`,
  smallerKeep: "Leave them where they are",
  smallerSure: "Move them anyway",
  payOff: "Pay them off",
  payOffSays: (coin: number, called: string, place: string) =>
    `${coin < 1 ? "They are owed nothing" : `${coins(coin)}, which they are owed`}. The ${called} stays at ${place}.`,
  payOffAsk: (name: string) => `${name} will go, and won't be back. The ship stays, with its crew.`,
  payOffKeep: "Keep them",
  payOffSure: "Pay them off for good",
} as const;

/** Somebody else wants one of them. */
export const OFFER = {
  title: (them: string, name: string) => `${start(them)} would like ${name}`,
  says: (coin: number, called: string) =>
    `They've offered your captain ${coins(coin)} to come over with the ${called}.`,
  match: "Match it",
  matchSays: (coin: number) =>
    `Pay ${coins(coin)}. Your captain stays, and thinks ${LOYALTY.matched} better of you.`,
  poor: (n: number) => `You have ${coins(n)}.`,
  later: "Put it aside",
  laterSays: (called: string) =>
    `Unless your captain cheers up, they leave, and take the ${called}.`,
  /** Asked for an answer while the offer is out of sight. */
  hidden: "The offer for your captain still stands. You can match it under Captains (K).",
  waits: (n: number) => `They answer in ${days(n)}`,
  more: (n: number) => (n === 1 ? "Another has had an offer too." : `${n} others have had offers.`),
} as const;

/** Notices. `many` is for several captains at once, who share one. */
export const CAPTAIN_NEWS = {
  hired: (name: string, called: string) =>
    `${name} has the ${called}, and has asked what for. Tell them in Captains (K).`,
  ordered: (name: string, order: string) => `${name} has your letter. ${order}.`,
  idle: (name: string) =>
    `${name} has your letter, and will sit on their ass until told something else.`,
  matched: (name: string) =>
    `${name} is staying, and has quit leaving the other offer where you'd see it.`,
  moved: (name: string, called: string) => `${name} has the ${called} now. The hat came along.`,
  paidOff: (name: string, called: string, place: string) =>
    `${name} has been paid off, and shook hands with the ship. The ${called} is laid up at ${place}.`,
  /** Why somebody is unhappy, to go after a colon. */
  because: {
    idle: "there is nothing to do",
    unpaid: (behind: number) => `they are owed ${days(behind)} of pay`,
    fight: "the last fight went badly",
  },
  sour: (name: string, why: string) => `${name} is unhappy: ${why}.`,
  sourMany: (names: string) => `${names} are unhappy. Captains (K) says what about.`,
  lessSour: (names: string, many: boolean) =>
    `${names} ${isOrAre(many)} only unhappy now. It's a start.`,
  forSale: (name: string, why: string) =>
    `${name} would listen to an offer from somebody else: ${why}. See to it before there is one.`,
  forSaleMany: (names: string) =>
    `${names} would listen to offers from somebody else. Captains (K) says why.`,
  content: (names: string, many: boolean) =>
    `${names} ${isOrAre(many)} content again, and ${hasOrHave(many)} said so to the ship.`,
  quit: (name: string, called: string, place: string) =>
    `${name} has had enough of your shit, and has gone. The ${called} was left at ${place}, very tidy.`,
  boughtOff: (name: string, them: string, called: string) =>
    `${name} has gone over to ${them}, and taken the ${called}. They left you a note. It was a pay slip.`,
  taken: (name: string, called: string) =>
    `The ${called} was taken in the fight, and ${name} with it.`,
  goneMany: (names: string) => `${names} have left you, one way and another.`,
  sunk: (name: string, called: string) => `The ${called} has gone down, and ${name} went with it.`,
  sunkRaiding: (name: string, called: string, them: string) =>
    `${name} went for ${them} and was beaten. The ${called} is at the bottom, and so is the hat.`,
  sunkMany: (names: string) => `${names} have gone down, and their ships with them.`,
  won: (name: string, them: string, coin: number) =>
    `${name} has robbed ${them} blind, and sent home ${coins(coin)}.`,
  wonOne: (name: string, coin: number) => `${name} (${coins(coin)})`,
  wonMany: (names: string) => `Raids that came off: ${names}.`,
  lost: (name: string, them: string) =>
    `${name} went for ${them}, and got run off like a stray dog. The ship has been told it wasn't its fault.`,
  lostMany: (names: string) => `Raids that didn't come off: ${names}.`,
  /** A crew that has got better at it. Given what it is now, and what there is to say of that. */
  crew: (name: string, standing: string, about: string) =>
    `${name}'s crew counts as ${standing.toLowerCase()} now. ${about}`,
  crewOne: (name: string, standing: string) => `${name}'s (${standing.toLowerCase()})`,
  crewMany: (crews: string) =>
    `Crews that have got better at it: ${crews}. Every one of them wants a hat.`,
  /** One that has lost those who were good at it. Given what is left of it. */
  crewFell: (name: string, standing: string) =>
    `${name}'s crew counts as ${standing.toLowerCase()} again. The ones who knew shit from rope aren't aboard any more.`,
  crewFellMany: (crews: string) =>
    `Crews that have got worse at it: ${crews}. Nobody's asking for the hat.`,
  /** An order that is over by itself. */
  island: (name: string) =>
    `${name} has nothing to do: the island it was about isn't yours any more. Captains (K) has other work.`,
  islandMany: (names: string) =>
    `${names} have nothing to do: the island it was about isn't yours any more. Captains (K) has other work.`,
  peace: (name: string) =>
    `${name} has nothing to do: the war is over, and so is the raiding. Captains (K) has other work.`,
  peaceMany: (names: string) =>
    `${names} have nothing to do: the war is over, and so is the raiding. Captains (K) has other work.`,
  deep: (name: string) =>
    `${name} has turned for home: that ship cannot make the crossing. The hat is dry, and means to stay so.`,
  deepMany: (names: string) =>
    `${names} have turned for home: their ships cannot make the crossing. Captains (K) has other work.`,
  /** Once, when the coin for wages is gone. */
  unpaid:
    "There is no coin to pay your captains. They think less of you for each day they are owed, and more so every day.",
} as const;

/** On the card of an island, and in the list of them. */
export const ON_ISLAND = {
  title: "Captains",
  brings: (name: string, from: string, next: number | null) =>
    `${name} brings supplies from ${from}${next === null ? "" : `, next in ${days(next)}`}`,
  loads: (name: string, to: string) => `${name} loads here for ${to}`,
  patrols: (name: string, adds: number) =>
    `${name} patrols here, and adds ${short(adds)} to its defence`,
  coming: (name: string) => `${name} is to patrol here, and isn't here yet`,
  mending: (name: string) => `${name} is to patrol here, once the ship is mended`,
  /** After what an island could put up against a raid. */
  counted: (n: number) => `${short(n)} of that is your patrol.`,
  /** The forecast is of an island that nothing more is brought to. */
  left: (n: number) =>
    n < 1
      ? "Lost within a day without what your captains bring"
      : `Lost in ${Math.floor(n)} ${Math.floor(n) === 1 ? "day" : "days"} without what your captains bring`,
} as const;

/** Meeting one at sea. */
export const AT_SEA = {
  card: (called: string, hull: string, order: string) =>
    `One of yours, in the ${called}, ${hullOf(hull)}. ${order}.`,
  looks: "On your side",
  greeting: [
    "They salute, and then look to see whether you did.",
    "They ask if this is an inspection. You say no. They stop standing in front of something. It was a goat, and it's wearing your flag, and you've said that it's not an inspection.",
    "They're glad to see you, and gladder that you're not staying.",
    "They have a list of shit that isn't their fault. It's been kept up to date. Number nine is “the other ship”, and they'd rather you got to that by yourself.",
  ],
  talkAbout: "Ask how it is going",
  talk: {
    content: [
      "It's going well. The bosun's had a baby, and they've missed every rock but one. They'd like that in writing, so you write it down, and they have you spell “but one”.",
      "The ship's sound, the crew's fed, and nobody has asked what the hell they're for. They did ask themselves, one night in the spring, but there was a sail to see to, and it passed.",
      "They have no complaints. They have looked. They turned out a whole drawer for you, and all they found was a letter to their sister that they'd forgotten to post. Would you?",
    ],
    sour: [
      "\"I've had worse, and I married it.\" That's a line out of a play by Faye. They leave it there, and so do you.",
      "They say they're fine, twice, with a fuck-you folded into the pause. Then they tell you how the gulls are, at some length. The gulls feel taken for granted.",
      "They ask whether you've been getting their letters. You both know that you have. They say there was one in particular, with a pressed flower in it, and they watch your face.",
    ],
    "for-sale": [
      "They mention, not to you in particular, what other people pay. They mention it to the mast. They say some people even remember to ask about a person's knee.",
      "There's a letter on the table, turned over. It has some other bastard's crest on the back. It's been read so often that it's gone soft, and they put a cup down on it, slowly, so you'll see.",
      "They ask what you'd do without them. They seem to want a number. You say you'd manage, and you hear it come out, and they nod, and write that down instead.",
    ],
  } satisfies Record<CaptainMood, readonly string[]>,
  orders: "See their orders",
  ordersAbout: "You both go on sailing afterwards",
  leaveAbout: "They have work to do",
  parted: [
    "They go back to work, like somebody who knows they're being watched.",
    "They wave until you're out of sight, to make damn sure that you are.",
    "They thank you for coming. It was your sea to begin with.",
  ],
} as const;

/** What the marks on the chart mean. */
export const CAPTAIN_LEGEND = {
  captain: "A captain of yours, and where they are bound",
  route: "A supply run",
} as const;

/** Refusals in words that fit the order. */
export const CAPTAIN_BARS = {
  "hire-captain": {
    level:
      "That's as many captains as you can write to at your level. Reach a higher one, or pay one off.",
    "no-hands": "Nobody here is looking for a ship.",
    "crew-full": `${CAPTAINS.most} captains is as many as anybody can write to. Pay one off first.`,
    "not-now": "It isn't ready to go anywhere yet.",
    "no-coin": "You haven't the coin to sign them on.",
  },
  "order-captain": {
    "not-now": "That has stopped being possible since you thought of it.",
    "not-yours": "It has to be somewhere of yours.",
    goodwill: "They have had enough of you, and are only bringing the ship back.",
    "too-deep":
      "The ship cannot make that crossing. Check its rim rating. The ocean needs a frigate.",
  },
  "match-offer": {
    "not-now": "There is no offer to match any more.",
    "no-coin": "You haven't the coin to match it.",
  },
  promote: {
    "not-in-port": "They have to be in a harbour of yours for that.",
    "not-now": "It has to be ready, and in the harbour they are in.",
    "no-hands": "There is nobody aboard either ship to sail it.",
    "no-coin": "You haven't the coin for what a dearer ship costs to move into.",
    goodwill: "They won't take a smaller ship from you. Not as things are.",
  },
  "pay-off": {
    "not-in-port": "They have to be in a harbour of yours, or the ship would be left at sea.",
    "no-room": "There is no berth for the ship where they are. Sell one, or send them elsewhere.",
    "no-coin": "You haven't the coin for what they are owed.",
  },
} as const satisfies Record<string, Partial<Record<Refusal, string>>>;
