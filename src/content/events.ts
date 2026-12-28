/** Things that happen: cards with a choice, that come up by themselves (T-902). Drafts, for Evan's edit. */
import type { Tale } from "./talk";

export const EVENTS = {
  bottle: {
    title: "A bottle",
    text: "There is a bottle in the water with a letter in it. The letter is addressed to the sea, and asks it to stop.",
    choices: [
      {
        says: "Post it again",
        after:
          "You put it back. It floats off with the air of something that has done all it can through the usual channels.",
      },
      {
        says: "Keep the bottle",
        after: "It is a good bottle. The letter is on file.",
        gives: { goods: { salvage: 1 } },
      },
    ],
  },
} as const satisfies Record<string, Tale>;
export type EventId = keyof typeof EVENTS;
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];

/** When they come. In days, and *start values*. */
export const HAPPENS = {
  /** The first can't come before this. */
  first: 1,
} as const;
