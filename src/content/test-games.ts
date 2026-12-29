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
  about:
    "For trying things out. Coin and home's stores never run short, nothing costs goods and the " +
    "crew doesn't eat. Everything else goes by the rules. There is one test game, kept apart " +
    "from your games, on the planet named above.",
  begin: "Begin a test game",
  resume: "Carry on the test game",
  /** Asked before a new one takes the place of the one there is. Given that one, as a place has it. */
  replaceAsk: (old: string) =>
    `Begin a new test game? It replaces ${old}, and there is no getting that back.`,
  replaceYes: "Replace it",
  /** The one there is, when it won't open. */
  whatever: "the test game that won't open",
  bad: (why: string) => `${why} It stays here until a new test game replaces it.`,
  /** On the ship's card, where any other game says how long the food will last. */
  noFood: "not needed",
  /** In the menu at sea, where a game says which place it is kept in. */
  kept: "Kept apart from your games, as the test game",
  /** The button in the menu that raises the player a level, by the level it leads to. */
  levelUp: (level: number) => `Go up to level ${level}`,
  topLevel: "That is the highest level there is.",
  /** In its place in a fight, a meeting, a tale or the machine's question: the rules refuse it. */
  levelWaits: "Going up a level waits until this is over.",
  /** Refusals. A save says which kind it is, and opens only as that. */
  notATest: "That is only done in a test game.",
  isTest: "That save is a test game. It opens only where test games are offered.",
  isReal: "That save isn't a test game, and can't be played as one.",
} as const;

/** Why going up a level is refused, where the usual words are about something else. */
export const TEST_BARS = {
  "test-level": { "top-level": TEST_WORDS.topLevel },
} as const;
