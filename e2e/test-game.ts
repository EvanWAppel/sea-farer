import { expect, type Page } from "@playwright/test";
import { LESSON_IDS } from "../src/content/lessons";
import { TEST_WORDS } from "../src/content/test-games";
import { xpFor } from "../src/sim/experience";
import type { Game } from "../src/sim/game";
import { takeIsland } from "../src/sim/holdings";
import { writeSave } from "../src/sim/save";
import { ticksIn } from "../src/sim/state";
import type { Island } from "../src/sim/world";
import type { Screen } from "./screens";

/** Where the browser keeps the one test game, and the first real one. */
export const TEST = "sea-farer:test:save";
export const REAL = "sea-farer:save";

/** Eight claims leave the player ten XP short of level four. Allow for the voyage
 * there so sighting the shore doesn't open the level card over the test's first key. */
export function claimAround(game: Game, name: string, claim?: string | ((land: Island) => void)) {
  const host = game.world.islands.find((i) => i.name === name);
  if (!host) throw Error(name);
  for (const land of game.world.islands)
    if (land.region === host.region && land !== host && land.name !== claim) {
      if (typeof claim === "function") claim(land);
      else takeIsland(game, land.id, "agreement");
    }
  game.xp = Math.max(game.xp, xpFor(4));
  return host;
}

/** Settings from an earlier visit: no lessons, which a test of something else can do without. */
export const choose = (page: Page, some: object = {}) =>
  page.addInitScript(
    (text) => localStorage.setItem("sea-farer:settings", text),
    JSON.stringify({ lessons: false, ...some }),
  );

/**
 * A screen of the game, in a test game. A test game's file opens nowhere, so the game is put where
 * the test game is kept and carried on with from the title page.
 */
export async function goToTest(
  page: Page,
  { game, waitFor = "status", keys = [], settle = 0 }: Screen,
): Promise<void> {
  const made = game();
  const nextEvent = Math.max(made.nextEvent, made.tick + ticksIn(5));
  const text = writeSave({ ...made, testing: true, taught: LESSON_IDS, nextEvent });
  await page.goto("/?test");
  await page.evaluate(([key, save]) => localStorage.setItem(key, save), [TEST, text] as const);
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).click();
  // At a phone's width the status is there but hidden.
  await expect(page.getByTestId(waitFor)).toBeAttached();
  // What comes up by itself takes no answer at first.
  await page.waitForTimeout(450);
  for (const key of keys) await page.keyboard.press(key);
  await page.waitForTimeout(settle);
}
