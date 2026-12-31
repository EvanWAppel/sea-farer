import { MONUMENT } from "./contacts";
import type { Mark } from "./talk";

/**
 * Places put on the planet by hand (D-071, T-1008). Each is joined onto it when a new game begins, and
 * from then on it is a landmark like any other: drawn and named on the chart, hinted at under its
 * region's name until it is found, and told on a card when a ship anchors beside it. Once.
 *
 * To add one, copy the one below and change:
 *
 * - `id`: a short word nothing else has, here or in `tales.ts`. Saves hold it, so once anybody has
 *   played with it, never change it or take the place out of the list. The words can change whenever.
 * - `at`: where it is. Either an island, by what the chart calls it, or a point at sea, as
 *   `{ x: 1200, y: -3400 }`, where a rock is put for it to stand on. The hub is at 0, 0, and y gets
 *   larger going down the chart. `pnpm planets frozen` lists the free islands by region, and some free
 *   points at sea, with which of those the first boat can get to. An island can't be home, a port, the
 *   hub, or one that already has a landmark.
 * - `name`: what the chart calls the island from now on. `nick`: what the crew calls it. No other
 *   place can have either.
 * - `note`: a few words written beside it, which is also all that is said of it before it is found.
 * - `title` and `text`: the card.
 * - `choices`: from two to four, and one of them has to do nothing at all: that is what Escape does.
 *   `says` is on the button and `after` is what happens. What a choice `costs`, what it `gives`, and
 *   what `or` does by chance are all optional. `Outcome` in `talk.ts` has everything there is to give,
 *   and `STORY_MOST` at the bottom here how much of it at a time.
 *
 * For a drawing of its own, give it one under the same `id` in `src/render/landmarks.ts`. Without one
 * it gets a post with a board on it.
 *
 * `pnpm test story` says what is wrong with the list, if anything is: which place, and what to change.
 * No other test runs until that is put right, since every one of them that begins a game would fail. Games already begun don't get a
 * new place: only new ones do.
 */
export interface StoryPlace extends Mark {
  id: string;
  at: string | { x: number; y: number };
  nick: string;
}

/** Original wording for a saved chart that still has the bench. */
export const BENCH_NICK = "The Ass Rest";
export const PUBLIC_BENCH: Mark = {
  name: "The Public Bench",
  note: "seats four",
  title: "The Public Bench",
  text: "There's a bench on the beach, facing the water. A plate on it says it was paid for by the people who wore out the last one.",
  choices: [
    {
      says: "Sit down",
      after:
        "You sit for a while. It's a damn good bench. There's some coin down the back of it, the way there always is.",
      gives: { coin: 2 },
    },
    {
      says: "Leave it",
      after: "You've got shit to do. The bench has seen people like you before.",
    },
  ],
};

/** The statue keeps the original landmark ID so existing visits still count. */
export const STORY_PLACES = [
  {
    id: "bench",
    at: "Provisional Comfort",
    name: MONUMENT,
    nick: "Old What’s-His-Name",
    note: "in everlasting memory",
    title: MONUMENT,
    text: "A colossal stone statue stands with folded arms on the summit. The docents polish every step up the mountain and stand guard over the island in shifts. Nobody remembers who he was. Nobody dares leave him alone.",
    choices: [
      {
        says: "Polish the inscription",
        after:
          "Under the tarnish it says IN EVERLASTING MEMORY OF. The rest is perfectly smooth. You’re paid two coin for the morning’s work.",
        gives: { coin: 2 },
      },
      {
        says: "Leave the watch to the docents",
        after:
          "On the way down you pass a docent going up with a bucket. He counts the steps as he goes.",
      },
    ],
  },
] as const satisfies readonly StoryPlace[];

export type StoryId = (typeof STORY_PLACES)[number]["id"];

/** How far the coast of a rock put at a point at sea gets from its middle. */
export const STORY_ROCK = 110;

/** The least and most choices there can be, and the most of anything one of them can cost, give or take. */
export const STORY_MOST = {
  choices: [2, 4],
  coin: 200,
  goods: 20,
  hull: 60,
  rig: 60,
  hands: 3,
  view: 10,
  loyalty: 10,
  goodwill: 20,
  stability: 20,
} as const;
