import { expect, type Page, test } from "@playwright/test";
import { GOOD_IDS, RECIPES } from "../src/content/goods";
import { LEVEL_CARD, LEVEL_WORDS } from "../src/content/levels";
import { xpFor } from "../src/sim/experience";
import { type Game, newGame } from "../src/sim/game";
import { anchorHome } from "../test/helpers/game";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

/** At anchor at home, at this level of the player's and this far to the next. */
function homeAt(level: number, share = 0): Game {
  const game = newGame("Gasket Proper");
  anchorHome(game);
  game.xp = xpFor(level) + share * (xpFor(level + 1) - xpFor(level));
  for (const good of GOOD_IDS) game.stores[good] = 90;
  return game;
}

/** Text at twice the size, as the settings would have it. */
const large = (page: Page) =>
  page.addInitScript((text) => localStorage.setItem("sea-farer:settings", text), '{"text":200}');

for (const [name, width, height, text] of [
  ["1280x800", 1280, 800, 100],
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 720, 200],
] as const)
  test(`the level is on the HUD with a bar, and the toolbar stays on one row: ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    if (text === 200) await large(page);
    await open(page, homeAt(2, 0.5));
    const level = page.getByTestId("player-level");
    // It is a button, and says as much to whoever can't see the bar.
    await expect(level).toHaveAccessibleName(
      "Level 2 (I) 50% of the way to level 3 1 choice waiting",
    );
    await expect(level).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("choices-waiting")).toBeInViewport({ ratio: 1 });
    const filled = await page.getByTestId("player-level-bar").evaluate((el) => {
      const [bar, fill] = [el.querySelector(".bar"), el.querySelector(".filled")];
      return (fill?.getBoundingClientRect().width ?? 0) / (bar?.clientWidth ?? 1);
    });
    expect(filled).toBeGreaterThan(0.4);
    expect(filled).toBeLessThan(0.6);
    // Every button of the toolbar is on one row, and none of it is covered or off the screen.
    const rows = await page.evaluate(() => {
      const tops = [...document.querySelectorAll(".hud header nav button")].map((b) =>
        Math.round(b.getBoundingClientRect().top),
      );
      return new Set(tops).size;
    });
    expect(rows).toBe(1);
    const nav = await page.locator(".hud header nav").boundingBox();
    expect((nav?.x ?? -1) >= 0 && (nav?.x ?? 0) + (nav?.width ?? 0) <= width).toBe(true);
    // Where there is room for both, the toolbar is beside the card the level is on, not under it.
    const first = await page.locator(".hud header > .card").first().boundingBox();
    if (text === 100) expect(Math.abs((nav?.y ?? 0) - (first?.y ?? 99))).toBeLessThanOrEqual(1);
    // Nothing on that card is cut off.
    const cut = await page
      .locator(".hud header > .card")
      .first()
      .evaluate(
        (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
      );
    expect(cut).toBe(false);
    await page.screenshot({ path: `shots/level-hud-${name}.png`, animations: "disabled" });
  });

test("a new level is told on a card, which says what it is good for", async ({ page }) => {
  await page.addInitScript(
    (text) => localStorage.setItem("sea-farer:settings", text),
    '{"motion":"less"}',
  );
  const game = homeAt(1);
  game.xp = xpFor(2) - 1;
  // A plank's worth of work from the next level.
  game.jobs = [{ recipe: "planks", ticks: 20 }];
  await open(page, game);
  const card = page.getByRole("dialog", { name: LEVEL_CARD.title(2) });
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card.getByRole("heading", { name: "Level 2" })).toBeFocused();
  await expect(card.getByTestId("level-room")).toHaveText(
    "Every queue has room for 8 spaces now, 2 more than before.",
  );
  const opens = card.getByRole("region", { name: LEVEL_CARD.opens });
  await expect(opens).toContainText(RECIPES.guns.name);
  await expect(opens).toContainText("Cutter");
  await expect(opens).toContainText("Jetty");
  await expect(opens).not.toContainText("Sloop");
  // With motion off, nothing on it moves.
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.screenshot({ path: "shots/level-card.png", animations: "disabled" });
  // Time waits for it, and the keys are its own.
  const day = await page.getByTestId("day").textContent();
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("status")).toHaveText("At anchor");
  await page.waitForTimeout(450);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(page.getByTestId("day")).toHaveText(day ?? "");
  // The log said so as well, and the HUD has the level.
  await expect(page.locator(".notices")).toContainText(LEVEL_WORDS.reached(2));
  await expect(page.getByTestId("player-level")).toContainText("Level 2");
  // It is said once.
  await page.keyboard.press("KeyF");
  await page.keyboard.press("KeyF");
  await expect(card).toBeHidden();
});

test("the card about a level fits at twice the size, and its button puts it away", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  await large(page);
  const game = homeAt(1);
  game.xp = xpFor(2) - 1;
  game.jobs = [{ recipe: "planks", ticks: 20 }];
  await open(page, game);
  const card = page.getByRole("dialog", { name: LEVEL_CARD.title(2) });
  await expect(card).toBeVisible({ timeout: 10_000 });
  expect(await card.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  const close = card.getByRole("button", { name: /^Carry on/ });
  await close.scrollIntoViewIfNeeded();
  await expect(close).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "shots/level-card-big.png", animations: "disabled" });
  await page.waitForTimeout(450);
  await close.click();
  await expect(card).toBeHidden();
});
