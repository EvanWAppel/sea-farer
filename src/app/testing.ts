import { TEST_WORDS } from "../content/test-games";
import { levelOf, TOP_LEVEL } from "../sim/experience";
import { thePlanet } from "../sim/frozen";
import type { Game } from "../sim/game";
import { written } from "../sim/sea-memory";
import { testBar } from "../sim/testing";
import { regionAt } from "../sim/world";
import { freshGame } from "./luck";

/**
 * Whether this copy of the page offers test games (D-080): the dev server always does, and any
 * other copy does with `?test` on its address. `dev` is `import.meta.env.DEV`, and `search` the
 * part of the address from the question mark on.
 */
export const offersTests = (dev: boolean, search: string): boolean =>
  dev || new URLSearchParams(search).has("test");

/** The planet numbers the rim turnwise from home. Pair the two ways at each distance. */
export function testSeas() {
  const { world } = thePlanet();
  const rim = world.regions.filter((r) => r.ring === "rim");
  return rim
    .slice(1)
    .map(({ id, name, difficulty }, i) => ({
      id,
      name,
      difficulty,
      distance: TEST_WORDS.distance(
        difficulty,
        i + 1 === difficulty,
        difficulty * 2 === rim.length,
      ),
    }))
    .sort((a, b) => a.difficulty - b.difficulty)
    .concat(
      world.regions
        .filter((r) => (r.ring === "deep" || r.ring === "inner") && written(world, r.id))
        .map(({ id, name, difficulty, ring }) => ({
          id,
          name,
          difficulty,
          distance: ring === "inner" ? TEST_WORDS.inner : TEST_WORDS.deep,
        }))
        .sort((a, b) => a.difficulty - b.difficulty),
    );
}

export function restartTest(game: Game): Game {
  if (!game.testing) throw new Error(TEST_WORDS.notATest);
  return freshGame("sail", [game.called], { region: regionAt(game.world, game.ship).id });
}

/**
 * The button that raises the player a level, which only a test game has. Null in any other. Out of
 * use, it says why in place of what it would do: the rules refuse it in a fight, a meeting, a tale
 * and before the machine's question, as they do most things.
 */
export function levelUp(game: Game): { says: string; can: boolean } | null {
  const bar = testBar(game);
  if (bar === "not-a-test") return null;
  if (bar) return { says: TEST_WORDS.levelWaits, can: false };
  const level = levelOf(game);
  if (level >= TOP_LEVEL) return { says: TEST_WORDS.topLevel, can: false };
  return { says: TEST_WORDS.levelUp(level + 1), can: true };
}
