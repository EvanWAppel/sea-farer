/** What is said about the hub, the machine, and the end of it all. Drafted by Claude for Evan's edit (T-805). */
import type { AnswerId } from "./hub";

export const HUB_WORDS = {
  /** The hub opens. `minded` is a list of powers, or empty. */
  opens: (minded: string) =>
    `Something in the middle of the planet has come loose. It is open.${minded === "" ? "" : ` ${minded} had been hoping it wouldn't be you.`}`,
  cleared: "Whoever came to stop you has gone to tell somebody.",
  shut: (days: string) => `It has closed again. Give it ${days}.`,
  asks: "It has stopped. It has a question.",
} as const;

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
} as const;

export const EPILOGUES = {
  keep: "It carries on. You are now responsible for it, in the sense that somebody has your address.",
  slow: "It slows. At the edge, the sea hesitates before it goes over, and some of it stays.",
  share:
    "Everybody is asked. It takes a long time, and nobody has fired on anybody since it began.",
} as const satisfies Record<AnswerId, string>;
