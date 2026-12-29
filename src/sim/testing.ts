import { GOOD_IDS } from "../content/goods";
import { TEST_GAME } from "../content/test-games";
import { levelOf, TOP_LEVEL, xpFor } from "./experience";
import { type Game, type GameEvent, refuse } from "./state";

/**
 * Test games (D-080): for trying things out without earning them first. A game is one from the
 * moment it is begun, or never. Coin and the stores at home are made good after every order,
 * nothing takes goods but a fire, and the crew doesn't eat. The rest goes by the rules, the room on a queue
 * and in a hold and the needs of other islands included, or there would be nothing to test.
 *
 * What takes no goods is whatever asks a price in them: `pay` in port.ts, which everything made,
 * built, claimed, mended and settled goes through, a patch at sea, and feeding old machinery.
 */

/** Make good whatever a test game has spent. */
export function topUp(game: Game): void {
  if (!game.testing) return;
  game.coin = Math.max(game.coin, TEST_GAME.coin);
  for (const good of GOOD_IDS) game.stores[good] = Math.max(game.stores[good], TEST_GAME.goods);
}

/** Go up one level, to where it begins. Only a test game can, as its queue goes by the level too. */
export function levelUp(game: Game): GameEvent[] {
  if (!game.testing) return refuse("not-a-test");
  const level = levelOf(game) + 1;
  if (level > TOP_LEVEL) return refuse("top-level");
  game.xp = xpFor(level);
  return [{ type: "level", level }];
}
