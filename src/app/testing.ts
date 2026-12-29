import { TEST_WORDS } from "../content/test-games";
import { levelOf, TOP_LEVEL } from "../sim/experience";
import type { Game } from "../sim/game";
import { isHeld } from "../sim/state";

/**
 * Whether this copy of the page offers test games (D-080): the dev server always does, and any
 * other copy does with `?test` on its address. `dev` is `import.meta.env.DEV`, and `search` the
 * part of the address from the question mark on.
 */
export const offersTests = (dev: boolean, search: string): boolean =>
  dev || new URLSearchParams(search).has("test");

/**
 * The button that raises the player a level, which only a test game has. Null in any other. Out of
 * use, it says why in place of what it would do: the rules refuse it in a fight, a meeting, a tale
 * and before the machine's question, as they do most things.
 */
export function levelUp(game: Game): { says: string; can: boolean } | null {
  if (!game.testing) return null;
  if (isHeld(game)) return { says: TEST_WORDS.levelWaits, can: false };
  const level = levelOf(game);
  if (level >= TOP_LEVEL) return { says: TEST_WORDS.topLevel, can: false };
  return { says: TEST_WORDS.levelUp(level + 1), can: true };
}
