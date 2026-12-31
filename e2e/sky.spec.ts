import { expect, test } from "@playwright/test";
import { HULLS } from "../src/content/hulls";
import { VIEW } from "../src/content/view";
import { SKY_LINE, SKY_WORDS } from "../src/content/weather";
import { HULL_LENGTH } from "../src/render/rigging";
import { type Game, newGame } from "../src/sim/game";
import { goAbroad } from "../test/helpers/deeps";
import { clearTheSky } from "../test/helpers/game";
import { addWeather } from "../test/helpers/weather";
import { open } from "./open";

/** At anchor in the next waters with food aboard, and one middling storm over it. */
function stormy(): Game {
  const game = clearTheSky(newGame("Trivet Major"));
  game.region = goAbroad(game, "deep").region;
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
  await expect(page.getByTestId("clock-speed")).toHaveText("1×");
  await expect(page.getByTestId("pause")).toHaveAttribute("aria-pressed", "false");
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

for (const [width, height] of [
  [1280, 720],
  [1024, 700],
] as const)
  test(`whatever a storm has to say, the ship can be seen, at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const game = stormy();
    Object.assign(game.sky.systems[0] ?? {}, { strength: 3 });
    // Under way with nothing to eat, a leak on its way, and as large as a boat gets.
    Object.assign(game.ship, {
      kind: "leviathan",
      hull: 31,
      hands: 30,
      meal: 0.99,
      anchored: false,
    });
    game.ship.hold.provisions = 0;
    await open(page, game, "status", undefined, true);
    const notices = page.locator(".notices");
    await expect(notices.locator("p")).toHaveCount(4, { timeout: 8000 });
    await page.getByTestId("pause").click();
    // It is drawn half as large again as it is, and points any way.
    const long =
      HULL_LENGTH * 1.5 * (HULLS.leviathan.radius / HULLS.skiff.radius) * VIEW.zoom.start;
    await page.screenshot({ path: `shots/sky-ship-${width}.png` });
    // Even the largest ship leaves room to read the whole stack on the right.
    const cards = notices.locator(".notice-tag");
    await expect(cards).toHaveCount(4);
    const rects = await cards.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().toJSON()).sort((a, b) => a.top - b.top),
    );
    for (const [i, card] of rects.entries()) {
      expect(card.left).toBeGreaterThan(width / 2 + long / 2);
      expect(card.right).toBeLessThanOrEqual(width);
      expect(card.top).toBeGreaterThanOrEqual(rects[i - 1]?.bottom ?? 0);
      expect(card.bottom).toBeLessThanOrEqual(height);
    }
    expect(await notices.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(
      1,
    );
    const warning = page.getByTestId("sky");
    await expect(warning).toBeInViewport({ ratio: 1 });
    await expect(warning).toContainText(SKY_LINE.overWorst(3, SKY_LINE.does.sail));
    await cards.last().locator(".dismiss").press("Enter");
    await expect(cards).toHaveCount(3);
    await expect(warning).toBeVisible();
    await warning.locator("label").click();
    await expect(warning).toHaveCount(0);
    await expect(cards).toHaveCount(2);
  });
