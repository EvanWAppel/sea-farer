/** What is said about the hub, the machine, and the end of it all. Drafted by Claude for Evan's edit (T-805). */
import { inside, start } from "./empire-words";
import { hexes } from "./fight-words";
import type { AnswerId } from "./hub";
import { has, verb } from "./power-words";

export const HUB_WORDS = {
  cleared:
    "That's the last of the ships that came to stop you. The door in the middle's still open, and now there's only the machine behind it.",
  shut: (days: string) => `The door in the middle has closed again. Give it ${days}.`,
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
  cleared:
    "The machine makes some room for itself. It shoves back everybody who has somewhere to go.",
} as const;

/** The page of the fight that is about the machine. */
export const AT_WORKS = {
  title: "A disagreement with the machine",
  /** Said as the fight begins, before who moves first. */
  met: "The machine has made something to guard it. It has no crew, and nothing to discuss.",
  rivals: (who: string) =>
    `${start(who)} ${verb(who, "has sent its", "have sent their")} best. You are to be stopped, with regret.`,
  /** How it is won, in the first round. */
  rule: (needs: number) =>
    `Get beside the machine and work on it, ${needs} times in all, and you win, whoever is left. ` +
    "Beating everything that guards it wins too. Lose your own ship and it is over.",
  machine: "The machine",
  warning: (left: number, rounds: number, guarded: boolean) => {
    if (!guarded || !left) return "Work finished.";
    const when = rounds === 0 ? "this round" : rounds === 1 ? "next round" : `in ${rounds} rounds`;
    return `${left} ${left === 1 ? "job" : "jobs"} left. Push ${when}.`;
  },
  progress: (done: number, needs: number) => `${done} of ${needs} done`,
  /** With every warden out of it, however much of the work is left. */
  settled: "Nothing left to guard it",
  won: "Nothing's left to guard the machine. It's stopped, and now it's looking at you. Oh, shit.",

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

/** The card for the island in the middle. While it is shut, that is all there is to say about below. */
export const HUB_CARD = {
  about: {
    sealed: "The exact middle of the planet. There is a door in it, which is shut.",
    open: "The exact middle of the planet. The door in it is open, and wide enough for a boat.",
    closed:
      "The exact middle of the planet. The door in it has shut again, and will not be argued with.",
    asking: "The exact middle of the planet. The machine is waiting for you to tell it what to do.",
    settled: "The exact middle of the planet. The door has been left open, in case of questions.",
  },
  regions: (needed: number, of: number, held: number) =>
    `A plate says it opens to whoever controls ${needed} of the ${of} regions. You control ${held}.`,
  gone: "The ships that came to stop you have gone.",
  shut: (left: string) => `It isn't answering. It opens again in ${left}.`,
  down: "Go down",
  told: (name: string) => `You told it: “${name}.”`,
  again: "Read it again",
  /** For the key, anywhere else. */
  nothing: "That is for the island in the exact middle of the planet, and this isn't it.",
} as const;

/** The page before a fight there: who is waiting, and what the player has to be in their way with. */
export const BELOW = {
  title: "Down there",
  about: "They have been told to expect you.",
  aboutMachine:
    "The ships that came to stop you have gone. This is what they were standing in front of.",
  them: "Waiting",
  you: "You",
  rivals: (who: string, n: number) =>
    `${start(who)} ${has(who)} ${n === 1 ? "a ship" : `${n} ships`} waiting for you.`,
  machine: (n: number) =>
    `The machine, and ${n === 1 ? "something it has" : `${n} things it has`} made to guard it. They would rather you left.`,
  /** Added to how strong they look, which is only so much use here. */
  built: "Nobody is aboard them to be hit, and most of what hits them bounces off.",
  down: "Go down",
  fails: (days: number) => `Run, or lose the ship, and it closes for ${days} days.`,
  stay: "Not today",
} as const;

/** Refusals that need other words here than the usual ones. */
export const HUB_BARS = {
  "go-down": {
    "too-soon": "It has closed itself up, and isn't answering. It opens again after some days.",
    "too-far": "Drop anchor beside the island in the middle first.",
    unarmed: "There is somebody down there to fight, and you have nothing aboard to fight with.",
    "not-now": "You have been down there already, and there is nothing more to do.",
  },
  "answer-machine": { "not-now": "The machine isn't asking." },
} as const;

/** The news that it is open, on a page of its own. */
export const OPENING = {
  title: "It is open",
  text: (held: number, of: number) =>
    `The door in the middle of the planet has been shut for as long as there's been anybody to try the handle. You control ${held} of the ${of} regions, and now the damn thing's open. Whatever runs the sea is down there.`,
  /** `points` is what each of them takes off. */
  minds: (who: string, n: number, points: number) =>
    `${who} had hoped it would be somebody else. That is ${points} points off what ${n === 1 ? "they think" : "each of them thinks"} of you.`,
  nobody: "None of the powers minds. You have an understanding with every one that is left.",
  where: (island: string, way: string) =>
    `It is on ${inside(island)}, ${way}. The chart has it marked until you have seen to it.`,
  way: (way: string) => `to the ${way} of here`,
  beside: "right beside you",
  show: "Show me where",
  close: "Noted",
} as const;

/** Beside the island on the whole chart, from when it opens until it is settled. */
export const HUB_MARK = "open";

/** What the machine asks. */
export const QUESTION = {
  title: "The machine has a question",
  text: [
    "The machine has stopped. So has the sea, as far out as you can hear.",
    "It would like to be told what to do now. It is still doing the last thing it was told, and nobody remembers telling it.",
    "It will wait. It has had practice.",
  ],
  answers: "What to tell it",
  sure: (name: string) => `You are about to tell it: “${name}.”`,
  once: "It will only ask once.",
  keep: "Think about it",
  tell: "Tell it",
  /** The machine, for whoever can't see it. */
  machine: "The machine, with all of its lights on, not moving.",
} as const;

/** What the answers do, in numbers. */
export const ANSWER_DOES = {
  keep: (coin: number) => `${coin} coin a day, for good.`,
  slow: (percent: number) =>
    `The current runs at ${percent}% of what it was, everywhere, for good.`,
  share: (view: number, days: number) =>
    `Every war ends, yours too. Everybody thinks ${view} points better of you, and there is a truce of ${days} days.`,
} as const;

/** The same of the one that wears off, for whenever it is read afterwards. */
export const ANSWER_DID = {
  share: (view: number, days: number) =>
    `Every war ended, yours too. Everybody thought ${view} points better of you, and there was a truce of ${days} days.`,
} as const;

/** The end of the campaign, which isn't the end of the game. */
export const EPILOGUE = {
  titles: {
    keep: "It carries on",
    slow: "It slows down",
    share: "It asks the others",
  } satisfies Record<AnswerId, string>,
  account: "The account so far",
  sail: "Sail on",
} as const;

export const EPILOGUES = {
  keep:
    "The machine says thank you, or an engine somewhere turns over and sounds like it. The sea goes on pouring off the edge, at the usual rate, and now it's doing it on your behalf. " +
    "People who used to yell at the tide have started writing to you instead. Some of the letters are really good, and most of them say fuck you. " +
    "Once a year you go down to see how it's doing, and it looks busy until you leave. There's a chair next to it now, with your name on it, and nobody will say who brought it.",
  slow:
    "The machine takes most of an afternoon to slow down. It had been going that fast for so long that it had to look up how. " +
    "Out at the edge, the sea hesitates now before it goes over, and some of it changes its mind and stays. The harbours have more water than anybody planned for, and they've had to move the goddamn benches back. " +
    "Every tide table on the planet is wrong by the same amount. They've printed them all again, with your name on the cover, so people know who to blame.",
  share:
    "The machine is asking everybody, one at a time. The guns have stopped, for now, because nobody wants to be out when it gets to them. " +
    "Most people say carry on, or slow down. One woman out by the rim asked how it was doing, and it's gone back to her twice. " +
    "It'll have a result in about four hundred years. Until then there's a line on the beach, and every last son of a bitch is in it.",
} as const satisfies Record<AnswerId, string>;

/** What it came to. As things stand now, whenever it is read, but for the day. */
export const ACCOUNT = {
  labels: {
    settled: "Settled",
    regions: "Regions",
    islands: "Islands",
    ships: "Ships",
    captains: "Captains",
    powers: "Still standing",
    chart: "On the chart",
    tries: "Times down there",
    losses: "Boats lost",
    coin: "Coin",
  },
  day: (n: number) => `On day ${n}`,
  regions: (held: number, of: number) => `${held} of ${of}`,
  islands: (n: number) => (n === 1 ? "One, which is home" : `${n}, counting home`),
  ships: (n: number) => (n === 1 ? "The one you are standing on" : `${n}, counting this one`),
  noCaptains: "None. You did it yourself",
  nobody: "Only you",
  chart: (seen: number, of: number) => `${seen} of ${of} islands`,
  tries: (n: number) => `${n}`,
  losses: (n: number) => (n === 0 ? "None, which has been noted" : `${n}`),
  coin: (n: number) => `${n}`,
} as const;
