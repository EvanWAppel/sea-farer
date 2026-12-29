/**
 * Test games (D-080): ordinary games that never run short, for trying things out without earning
 * them first. Everything here is a *start value*. The words are labels and notices, so plain (D-066).
 */
export const TEST_GAME = {
  /** A test game never has less coin than this, */
  coin: 100_000,
  /** nor less than this of any good in home's stores. More than anything asks for at once. */
  goods: 999,
} as const;

export const TEST_WORDS = {
  /** Over every screen of a test game, so that no picture of one passes for the real game. */
  mark: "Test game",
  /** The title page, where the dev server or `?test` on the address offers them. */
  title: "Test games",
  /** With every place taken the page has nowhere to name a planet, and one is picked instead. */
  about: (named: boolean) =>
    "For trying things out. Coin and home's stores never run short, nothing costs goods and the " +
    "crew doesn't eat. Engines still burn fuel, and everything else goes by the rules. There is one test game, kept apart " +
    `from your games, ${named ? "on the planet named above" : "on a planet picked for you"}.`,
  begin: "Begin a test game",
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

/** Why going up a level is refused, where the usual words are about something else. */
export const TEST_BARS = {
  "test-level": { "top-level": TEST_WORDS.topLevel },
} as const;
