/**
 * Test games (D-080): ordinary games that never run short, for trying things out without earning
 * them first. Everything here is a *start value*. The words are labels and notices, so plain (D-066).
 */
export const TEST_GAME = {
  /** A test game never has less coin than this, */
  coin: 100_000,
  /** nor less than this of any good in home's stores. More than anything asks for at once. */
  goods: 999,
  /** Ready for every crossing. Leave most of the hold free. */
  voyage: {
    gear: ["strakes", "guns", "chaser", "muskets"],
    oil: 60,
    /** Look outwards from the middle of the sea for a clear start. */
    spacing: 400,
    bearings: 24,
    limit: 6000,
  },
} as const;

const counts = ["", "one", "two", "three", "four", "five", "six"];

export const TEST_WORDS = {
  /** Over every screen of a test game, so that no picture of one passes for the real game. */
  mark: "Test game",
  /** The title page, where the dev server or `?test` on the address offers them. */
  title: "Test games",
  about:
    "For trying things out. Coin and home's stores never run short, nothing costs goods, the crew " +
    "doesn't eat and you have whatever a story asks you to fetch. Engines still burn fuel, and everything else goes by the rules. There is one test game, kept apart " +
    "from your games.",
  begin: "Begin a test game",
  stopover: "Stopover",
  choose: "Begin in another sea",
  inner: "Inner sea",
  deep: "The deep",
  distance: (steps: number, turnwise: boolean, opposite: boolean) =>
    `${counts[steps]} ${steps === 1 ? "sea" : "seas"} ${opposite ? "either way" : turnwise ? "turnwise" : "widdershins"}`,
  visit: "Go straight to an island",
  wait: "Finish the fight, meeting or story before going to an island.",
  restart: "Start this sea again",
  restartAsk: (name: string) => `Start again in ${name}? This replaces the current test game.`,
  restartYes: "Start again",
  resume: "Carry on the test game",
  /** Asked before a new one takes the place of the one there is. Given that one, as a place has it. */
  replaceAsk: (old: string) =>
    `Begin a new test game? It replaces ${old}, and there is no getting that back.`,
  replaceYes: "Replace it",
  /** The one there is, when it won't open. */
  whatever: "the test game that won't open",
  bad: (why: string) => `${why} It stays here until it is deleted, or a new test game replaces it.`,
  /** Asked twice. A file saved from one opens nowhere, so there is no getting it back at all. */
  delete: "Delete the test game",
  deleteAsk: (what: string) => `Delete ${what}? There is no getting it back.`,
  deleted: "The test game is deleted.",
  /** Another tab got there first. */
  changed: "The test game has changed in another tab. This is what is there now.",
  /** On the ship's card, where any other game says how long the food will last. */
  noFood: "not needed",
  /** In the menu at sea, where a game says which place it is kept in. */
  kept: "Kept apart from your games, as the test game",
  /** The button in the menu that raises the player a level, by the level it leads to. */
  levelUp: (level: number) => `Go up to level ${level}`,
  topLevel: "That is the highest level there is.",
  /** In its place in a fight, a meeting, a tale or the machine's question: the rules refuse it. */
  levelWaits: "Going up a level waits until this is over.",
  /** In the name of a file saved from one, which says what it is before anybody opens it. */
  fileMark: "test-",
  /** Refusals. A save says which kind it is, and a test game's file is not opened anywhere. */
  notATest: "That is only done in a test game.",
  isTest: "That save is a test game. A test game's file is a record, and can't be opened.",
  isReal: "That save isn't a test game, and can't be played as one.",
} as const;

/** Why a test order is refused, where the usual words are about something else. */
export const TEST_BARS = {
  "test-level": { "top-level": TEST_WORDS.topLevel },
  "test-island": {
    "not-now": "There is no such island in this sea.",
    engaged: TEST_WORDS.wait,
  },
} as const;
