import { expect, test } from "@playwright/test";
import { NEON } from "../src/content/neon";
import { TEST_WORDS } from "../src/content/test-games";
import { embark } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { islandById } from "../src/sim/world";
import { anchorBy } from "../test/helpers/game";
import { choose, goToTest, TEST } from "./test-game";

test("a steady shore sign reads aloud locally and the crew asks once across a reload", async ({
  page,
}) => {
  await choose(page, { motion: "less" });
  await page.setViewportSize({ width: 1280, height: 800 });
  const game = embark("neon", "sail", true);
  game.player = "Marin";
  game.firstDrive = false;
  game.neon.islands = [game.home];
  anchorBy(game, islandById(game.world, game.home), -Math.PI / 4);
  await goToTest(page, { game: () => game });
  const sign = page.locator('.sea > .unseen[aria-live="polite"]');
  const crew = page.locator(".notices").getByText(NEON.crew, { exact: true });
  await expect(sign).toHaveText(NEON.sign);
  await expect(crew).toBeVisible();
  await page.getByTestId("pause").click();
  await crew.click();
  await expect(crew).toHaveCount(0);
  await page.keyboard.press("KeyM");
  await expect(sign).toBeEmpty();
  await page.keyboard.press("KeyM");
  await expect(sign).toHaveText(NEON.sign);
  await expect(crew).toHaveCount(0);
  await page.keyboard.press("Escape");
  const save = await page.evaluate((key) => localStorage.getItem(key), TEST);
  const kept = parseSave(save ?? "", true);
  expect(kept.neon).toMatchObject({ asked: true, islands: [game.home] });
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await expect(sign).toHaveText(NEON.sign);
  await expect(crew).toHaveCount(0);
});
