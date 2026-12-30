import { expect, test } from "@playwright/test";
import { SKY_LINE, SKY_WORDS } from "../src/content/weather";
import { newGame } from "../src/sim/game";
import { clearTheSky } from "../test/helpers/game";
import { addWeather } from "../test/helpers/weather";
import { open } from "./open";

test("click a notice while paused without steering a selected ship", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, newGame("Long watch"));
  await page.getByTestId("pause").click();
  await page.mouse.click(640, 400);
  const helm = page.getByTestId("course").getByRole("status");
  await expect(helm).toHaveText("Choose a destination");
  await page.keyboard.press("KeyX");
  const message = page.locator(".notices").getByText(SKY_WORDS.noStorm);
  const stack = page.locator(".notices");
  const bounds = await stack.boundingBox();
  expect(bounds?.x).toBeGreaterThan(640);
  await expect(stack).toHaveCSS("overflow-y", "visible");
  await message.click();
  await expect(message).toHaveCount(0);
  await expect(helm).toHaveText("Choose a destination");
  await page.keyboard.press("KeyX");
  await expect(message).toBeVisible();
});

test("dismiss a weather tag and see the changed warning when sailing", async ({ page }) => {
  const game = clearTheSky(newGame("Trivet Major"));
  game.sky.brews = 200_000;
  game.nextEvent = 200_000;
  addWeather(game, { reach: 700, told: true });
  await open(page, game, "status", undefined, true);
  const tag = page.getByTestId("sky");
  await tag.getByText(SKY_LINE.overAnchored(2, null)).click();
  await expect(tag).toHaveCount(0);
  await page.keyboard.press("KeyW");
  await expect(tag).toContainText(SKY_LINE.over(2, SKY_LINE.does.sail));
});
