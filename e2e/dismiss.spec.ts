import { expect, test } from "@playwright/test";
import { SKY_LINE, SKY_WORDS } from "../src/content/weather";
import { newGame } from "../src/sim/game";
import { goAbroad } from "../test/helpers/deeps";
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
  game.region = goAbroad(game, "deep").region;
  addWeather(game, { reach: 700, told: true });
  await open(page, game, "status", undefined, true);
  const tag = page.getByTestId("sky");
  await tag.getByText(SKY_LINE.overAnchored(2, null)).click();
  await expect(tag).toHaveCount(0);
  await page.keyboard.press("KeyW");
  await expect(tag).toContainText(SKY_LINE.over(2, SKY_LINE.does.sail));
});

test("the right stack releases one card at a time, keeping the helm clear", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  const game = clearTheSky(newGame("Trivet Major"));
  game.sky.brews = 200_000;
  game.nextEvent = 200_000;
  game.region = goAbroad(game, "deep").region;
  addWeather(game, { reach: 700, told: true });
  await open(page, game, "status", undefined, true);
  await page.keyboard.press("KeyW");
  await page.keyboard.press("KeyX");
  await page.getByTestId("pause").click();
  const stack = page.locator(".notices");
  const cards = stack.locator(".notice-tag:visible");
  await expect(cards.nth(1)).toBeVisible();
  const before = await cards.count();
  const rects = await cards.evaluateAll((items) =>
    items.map((i) => i.getBoundingClientRect().toJSON()),
  );
  for (const [i, rect] of rects.entries()) {
    expect(rect.left).toBeGreaterThan(512);
    expect(rect.top).toBeGreaterThanOrEqual(rects[i - 1]?.bottom ?? 0);
    expect(rect.bottom).toBeLessThanOrEqual(700);
  }
  expect(await stack.evaluate((s) => s.scrollHeight - s.clientHeight)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "shots/right-notices.png" });
  await cards.first().locator(".dismiss").press("Enter");
  await expect(cards).toHaveCount(before - 1);
  await cards.first().locator("label").click();
  await expect(cards).toHaveCount(before - 2);
  await expect(page.getByTestId("pause")).toHaveAttribute("aria-pressed", "true");
});
