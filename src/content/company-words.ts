/**
 * The words for a fight with several ships in it, and how fast it is told (M7). Every word here is a draft.
 * The log is in the crew's voice (D-066). Orders, odds and what a hit did stay plain.
 */
import { better, type Fired, hands, hexes, shotsFrom, volley, type Works } from "./fight-words";

/** How long each thing in a crowded fight stays up, in ms, before the next. */
export const TELLING = {
  /** With two ships in it. More of them share the same time between them, */
  each: 520,
  /** but whatever does somebody harm stays up this long at least. */
  least: 420,
} as const;

/** Whoever did something, or had it done to them. */
export interface Party {
  you: boolean;
  name: string;
}

const The = ({ you, name }: Party) => (you ? "You" : `The ${name}`);
const the = ({ you, name }: Party) => (you ? "you" : `the ${name}`);
const whose = ({ you, name }: Party) => (you ? "your" : `the ${name}'s`);
const does = ({ you }: Party, one: string, many: string) => (you ? one : many);
const down = (p: Party, n: number) => ` ${The(p)} ${does(p, "are", "is")} down ${hands(n)}.`;

/** The log, for when it matters who did it to whom. What is missing here is said as it is for two ships. */
export const FOUGHT_TOGETHER = {
  sailed: (who: Party, n: number) => `${The(who)} ${does(who, "go", "goes")} ahead ${hexes(n)}.`,
  drifted: "The current shoves everybody along. Nobody asked it to.",
  missed: (who: Party, at: Party, n: number, by: Fired) =>
    `${The(who)} ${does(who, "fire", "fires")} ${shotsFrom(n, by)} at ${the(at)}. ` +
    (n === 1 ? "It misses." : "They all miss."),
  sails: (who: Party, at: Party, hits: number, shots: number, lost: number, by: Fired) =>
    `${volley(whose(who), hits, shots, by)} through ${whose(at)} sails: ${lost}% worse.`,
  engine: (who: Party, at: Party, hits: number, shots: number, lost: number, by: Fired) =>
    `${volley(whose(who), hits, shots, by)} into ${whose(at)} engine: ${lost}% worse.`,
  /** Sails already shot to nothing, or an engine. */
  bare: {
    sails: (who: Party, at: Party, hits: number, shots: number, by: Fired) =>
      `${volley(whose(who), hits, shots, by)} through where ${whose(at)} sails were.`,
    engine: (who: Party, at: Party, hits: number, shots: number, by: Fired) =>
      `${volley(whose(who), hits, shots, by)} into what used to be ${whose(at)} engine.`,
  },
  hull: (who: Party, at: Party, hits: number, shots: number, lost: number, by: Fired) =>
    `${volley(whose(who), hits, shots, by)} into ${whose(at)} hull: ${lost}% worse.`,
  /** Added when a shot into the hull finds somebody behind it. */
  splinters: down,
  grazed: (who: Party, at: Party, hits: number) =>
    `${The(who)} ${does(who, "hit", "hits")} ${the(at)} ${hits === 1 ? "once" : `${hits} times`}. Nobody falls.`,
  felled: (who: Party, at: Party, n: number) =>
    `${The(who)} ${does(who, "turn your", "turns its")} muskets on ${whose(at)} crew.${down(at, n)}`,
  boarded: (who: Party, at: Party, won: boolean, lost: number, felled: number) =>
    (won
      ? `${The(who)} ${does(who, "go", "goes")} over ${whose(at)} rail, and ${does(who, "stay", "stays")}.`
      : `${The(who)} ${does(who, "go", "goes")} over ${whose(at)} rail, and then back over it.`) +
    (lost > 0 ? down(who, lost) : "") +
    (felled > 0 ? down(at, felled) : ""),
  mended: (who: Party, part: Works | "hull", by: number) =>
    `${The(who)} ${does(who, "mend your", "mends its")} ${part}: ${better(by)}.`,
} as const;

export const TOGETHER = {
  title: (them: string) => `A disagreement with the ${them}, and company`,
  yours: (who: string) => `Your orders: the ${who}`,
  /** While somebody else is having a turn: a captain without orders, and one of theirs. */
  alone: (who: string) => `On its own: the ${who}`,
  theirs: (who: string) => `Their turn: the ${who}`,
  orders: (who: string) => `Orders for the ${who}`,
  ordersYou: "Orders for your own ship",
  sides: { you: "Yours", them: "Theirs" },

  /** How a ship is, on its card and on the map. */
  states: {
    struck: "beaten",
    sunk: "sunk",
    fled: "away",
    hooked: "hooked",
    braced: "braced",
    holed: "holed",
  },
  turn: "its turn",
  yourTurn: "your turn",
  aimed: "aimed at",
  /** A ship in one line. */
  brief: (kind: string, hull: number, works: Works, left: number, crew: number) =>
    `${kind}: hull ${hull}%, ${works} ${left}%, ${hands(crew)}`,
  aim: (who: string) => `Aim at the ${who}`,
  /** The key that goes on to the next of them. */
  next: "T",

  /** A captain's ship, left to its captain. */
  leave: "Leave it to them",
  leaveDoes: "What is left of this turn",
  always: "Leave them to it",
  alwaysDoes: "The rest of the fight",
  /** The same as the last, on a card, for before their turn has come. */
  leaveCard: (who: string) => `Leave the ${who} to it for the rest of the fight`,
  isAlone: "On their own",

  /** What ending a turn leads to, if not to theirs. */
  endTo: (who: string) => `Then the ${who}`,
  /** The same, after what is being left undone. */
  endWith: (unused: string, next: string) => `${unused}. ${next}`,
  braceDoes: (percent: number) => `${percent}% fewer hits on it`,
  unarmed: "Nothing aboard to fire",
  /** A captain running, and the player, whose captains then have to. */
  runDoes: "Over the edge, and out of it",
  runAll: (percents: string, taken: string) =>
    "And the fight is over." +
    (percents ? ` Captains get away: ${percents}.` : "") +
    (taken ? ` Taken for good: the ${taken}.` : ""),
  from: (who: string) => `From there, at the ${who}`,

  /** The map in words. */
  around: {
    ship: (who: string, facing: string) => `Orders are for the ${who}, pointing ${facing}.`,
    other: (who: string, whose: string, far: string, way: string, facing: string) =>
      `The ${who}, ${whose}, is ${far} away to the ${way}, pointing ${facing}.`,
    you: (far: string, way: string, facing: string) =>
      `You are ${far} away to the ${way}, pointing ${facing}.`,
    whose: { you: "yours", them: "theirs" },
    aimed: "theirs, and aimed at",
    far: hexes,
  },

  keys: [
    ["T", "Aim at the next of them"],
    ["8", "Leave a captain to it, this turn"],
    ["9", "And for the rest of the fight"],
  ],

  /** What ends it. Said in the first round. */
  rule: {
    you: "Lose your own ship and the fight is over, however your captains are doing.",
    them: (first: string) => `Beat the ${first}, and the rest will run for the edge.`,
  },

  /** Before there is a fight: who there would be in it. */
  would: {
    them: (names: string) => `The ${names} would be with them.`,
    you: (names: string) => `${names} would be with you.`,
  },
  /** Said across the top as it begins, */
  with: {
    them: (names: string, n: number) => `The ${names} ${n === 1 ? "is" : "are"} with them.`,
    you: (names: string, n: number) => `${names} ${n === 1 ? "is" : "are"} with you.`,
  },
  /** and written down, with why. */
  joined: {
    them: (ships: string) => `They have company: ${ships}.`,
    you: (ships: string) => `You have company: ${ships}.`,
    why: {
      pack: (ship: string) => `the ${ship}, which hunts with them`,
      patrol: (ship: string) => `the ${ship}, on the same patrol`,
      flag: (ship: string) => `the ${ship}, which sails under the same flag`,
      passing: (ship: string) => `the ${ship}, which was near and has taken their side`,
      escort: (who: string, ship: string) => `${who} in the ${ship}, who goes where you go`,
      onPatrol: (who: string, ship: string) => `${who} in the ${ship}, who was on patrol here`,
    },
  },

  /** What became of everybody, once it is over. */
  fates: "What became of everybody",
  fate: {
    you: {
      safe: (who: string, ship: string) => `${who} and the ${ship} are safe.`,
      back: (who: string, ship: string) =>
        `${who} gave up the ${ship}, and has it back. Nobody says a damn word.`,
      left: (who: string, ship: string) =>
        `${who} got the ${ship} away early, and has come slinking back to see who won.`,
      away: (who: string, ship: string) => `${who} got the ${ship} away.`,
      taken: (who: string, ship: string) => `The ${ship} is taken, and ${who} with it.`,
      sunk: (who: string, ship: string) => `The ${ship} is sunk, and ${who} with it.`,
    },
    them: {
      struck: (ship: string) => `The ${ship} is beaten.`,
      fled: (ship: string) => `The ${ship} broke off.`,
      sunk: (ship: string) => `The ${ship} is sunk.`,
      stayed: (ship: string) => `The ${ship} is still there.`,
    },
  },
  /** Some of them went down, and some went home. */
  someSank:
    "The ones that could still sail are gone. The rest sank, and some of their shit is floating.",

  /** Several beaten ships, one after the other. */
  more: (n: number) =>
    n === 1
      ? "There is one more beaten ship to decide about after this."
      : `There are ${n} more beaten ships to decide about after this.`,
  /** What came out of the water, from those that didn't give up in time. */
  salvaged: (goods: string) => `You have fished out ${goods}.`,
  /** Who would sail a prize home, if they come off a captain's ship. */
  prizeCrew: (ship: string, left: number) =>
    `They come off the ${ship}, which has more to spare. That leaves ${left} there.`,
  send: {
    does: (ship: string) =>
      `Some of the ${ship}'s crew sail it to your harbour, where it waits for you.`,
    after: (ship: string) =>
      `Some of the ${ship}'s crew take it home, slowly. They've sworn not to rename it. Like hell.`,
  },
} as const;
