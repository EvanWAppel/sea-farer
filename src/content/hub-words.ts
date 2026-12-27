/** What is said about the hub, the machine, and the end of it all. Drafted by Claude for Evan's edit (T-805). */
import { hexes } from "./fight-words";
import type { AnswerId } from "./hub";

export const HUB_WORDS = {
  /** The hub opens. `minded` is a list of powers, or empty. */
  opens: (minded: string) =>
    `Something in the middle of the planet has come loose. It is open.${minded === "" ? "" : ` ${minded} had been hoping it wouldn't be you.`}`,
  cleared: "Whoever came to stop you has gone to tell somebody.",
  shut: (days: string) => `It has closed again. Give it ${days}.`,
  asks: "It has stopped. It has a question.",
} as const;

/** What they are called, by whoever has to call them something. There are never more than this. */
export const WARDENS = ["Left Hand", "Right Hand"] as const;

/** Said in the log of the fight that is about the machine. */
export const WORKS_WORDS = {
  tended: {
    you: (done: number, needs: number) => `You work on the machine: ${done} of ${needs}.`,
    them: (who: string, done: number, needs: number) =>
      `The ${who} works on the machine: ${done} of ${needs}.`,
  },
  pushed: {
    you: () => "The machine moves you along.",
    them: (who: string) => `The machine moves the ${who} along.`,
  },
  /** With more than two ships there, once is enough to say it. */
  cleared: "The machine makes some room for itself. Everybody moves along who can.",
} as const;

/** The page of the fight that is about the machine. */
export const AT_WORKS = {
  title: "A disagreement with the machine",
  /** Said as the fight begins, before who moves first. */
  met: "Whatever keeps the machine has no crew, and nothing to discuss.",
  rivals: (who: string) => `${who} has sent its best. You are to be stopped, with regret.`,
  /** How it is won, in the first round. */
  rule: (needs: number) =>
    `Get beside the machine and work on it, ${needs} times in all, and it is settled, whoever is left. ` +
    "Putting every warden out of it does as well. Lose your own ship and it is over.",
  machine: "The machine",
  progress: (done: number, needs: number) => `${done} of ${needs} done`,

  tend: "Work on the machine",
  tendDoes: (next: number, needs: number) =>
    next === needs ? "The last of it. That settles it" : `${next} of ${needs}`,
  apart: "Get beside the machine first",
  beside: "Beside the machine",
  /** Instead of a crew. */
  nobody: "Nobody aboard",
  /** Why it can't be boarded, or its crew fired at. */
  noCrew: "There is nobody aboard",
  brief: (kind: string, hull: number, sails: number) =>
    `${kind}: hull ${hull}%, sails ${sails}%, nobody aboard`,
  /** Why another of them is there. */
  another: (ship: string) => `the ${ship}, which came with the machine`,

  /** When it next moves everybody along, in rounds: 0 is at the end of this one. */
  pushes: (rounds: number) =>
    `It moves everybody one length off ${rounds === 0 ? "as this round ends" : rounds === 1 ? "as the next round ends" : `in ${rounds} rounds`}`,
  /** Who goes which way, for somebody who can't see the arrows. */
  goes: {
    you: (way: string) => `you go ${way}`,
    them: (who: string, way: string) => `the ${who} goes ${way}`,
  },
  stays: "Nobody has anywhere to go.",
  around: {
    beside: "The machine is beside you.",
    far: (n: number, way: string) => `The machine is ${hexes(n)} away to the ${way}.`,
  },
  key: ["0", "Work on the machine, from beside it"],
} as const;

/** The page about the hub, and what is said on it. */
export const HUB_PAGE = {
  rivals: (who: string, n: number) =>
    `${who} has ${n === 1 ? "a ship" : `${n} ships`} waiting for you.`,
  machine: (n: number) =>
    `The machine, and ${n === 1 ? "something" : `${n} things`} made out of it that would rather you left.`,
  /** Added to how strong they look, which is only so much use here. */
  built: "Nobody is aboard them to be hit, and most of what hits them bounces off.",
  does: {
    keep: (coin: number) => `${coin} coin a day, for good.`,
    slow: (percent: number) =>
      `The current runs at ${percent}% of what it was, everywhere, for good.`,
    share: (view: number, days: number) =>
      `Every war ends, yours too. Everybody thinks ${view} better of you, and there is a truce of ${days} days.`,
  },
} as const;

/** Refusals that need other words here than the usual ones. */
export const HUB_BARS = {
  "go-down": {
    "too-soon": "It has closed itself up, and isn't answering. It opens again after some days.",
    "too-far": "Drop anchor beside the island in the middle first.",
    unarmed: "There is somebody in the way, and you have nothing to be in theirs with.",
    "not-now": "You have been. There is nothing more to do down there.",
  },
  "answer-machine": { "not-now": "It isn't asking." },
} as const;

export const EPILOGUES = {
  keep: "It carries on. You are now responsible for it, in the sense that somebody has your address.",
  slow: "It slows. At the edge, the sea hesitates before it goes over, and some of it stays.",
  share:
    "Everybody is asked. It takes a long time, and nobody has fired on anybody since it began.",
} as const satisfies Record<AnswerId, string>;
