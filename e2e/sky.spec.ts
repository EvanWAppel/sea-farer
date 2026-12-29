import { expect, test } from "@playwright/test";
import { SKY_LINE, SKY_WORDS } from "../src/content/weather";
import { type Game, newGame } from "../src/sim/game";
import { clearTheSky } from "../test/helpers/game";
import { addWeather } from "../test/helpers/weather";
import { open } from "./open";

/** At anchor in home's harbour with food aboard, and one middling storm over it. */
function stormy(): Game {
  const game = clearTheSky(newGame("Trivet Major"));
  game.nextEvent = 200_000;
  game.sky.brews = 200_000;
  // Not so big that it takes long to go by.
  addWeather(game, { reach: 700, told: true });
  return game;
}

test("a storm overhead is said, and can be waited out at anchor", async ({ page }) => {
  await open(page, stormy(), "status", undefined, true);
  const line = page.getByTestId("sky");
  await expect(line).toContainText(SKY_LINE.overAnchored(2, null));
  const wait = line.getByRole("button", { name: `${SKY_WORDS.wait} (X)` });
  await expect(wait).toBeVisible();
  await page.screenshot({ path: "shots/sky-anchored.png", animations: "disabled" });
  await page.keyboard.press("KeyX");
  await expect(line).toContainText(SKY_LINE.waiting);
  // Pressing anything else stops it,
  await page.keyboard.press("KeyM");
  await expect(line).toContainText(SKY_LINE.overAnchored(2, null));
  await page.keyboard.press("KeyM");
  // and so does clicking on anything. Its own button does what it says.
  await wait.click();
  await expect(line).toContainText(SKY_LINE.waiting);
  await line.getByRole("button", { name: `${SKY_WORDS.stop} (X)` }).click();
  await expect(line).toContainText(SKY_LINE.overAnchored(2, null));
  await wait.click();
  await page.mouse.click(500, 300);
  await expect(line).toContainText(SKY_LINE.overAnchored(2, null));
  await page.keyboard.press("KeyX");
  await expect(line).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByText(SKY_WORDS.over[3][1])).toBeVisible();
  await expect(page.getByRole("button", { name: "1×" })).toHaveAttribute("aria-pressed", "true");
});

test("under way in a storm it says to anchor, and then what it has done", async ({ page }) => {
  await open(page, stormy(), "status", undefined, true);
  await page.keyboard.press("KeyW");
  const line = page.getByTestId("sky");
  await expect(line).toContainText(SKY_LINE.over(2, SKY_LINE.does.sail));
  await expect(line.getByRole("button")).toHaveCount(0);
  await expect(page.getByText(SKY_WORDS.rips)).toBeVisible();
  await page.screenshot({ path: "shots/sky-ripping.png", animations: "disabled" });
  await page.keyboard.press("KeyX");
  await expect(page.getByText(SKY_WORDS.notAnchored)).toBeVisible();
});
