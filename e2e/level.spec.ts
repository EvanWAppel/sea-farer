import { expect, type Page, test } from "@playwright/test";
import { opensAt } from "../src/app/levels";
import { GOOD_IDS, RECIPES } from "../src/content/goods";
import { HARBOUR_LEVELS } from "../src/content/harbour";
import { HULLS } from "../src/content/hulls";
import { LEVEL_CARD, LEVEL_WORDS, LEVELS, QUEUE } from "../src/content/levels";
import { levelOf, xpFor } from "../src/sim/experience";
import { type Game, newGame } from "../src/sim/game";
import { ticksIn } from "../src/sim/state";
import { anchorHome, run } from "../test/helpers/game";
import { setHome } from "../test/helpers/harbour";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

/**
 * At anchor at home, at this level of the player's and this far to the next. Everything there is to
 * see has been seen, so that no experience comes of looking about.
 */
function homeAt(level: number, share = 0): Game {
  const game = newGame("Gasket Proper");
  anchorHome(game);
  game.xp = xpFor(level) + share * (xpFor(level + 1) - xpFor(level));
  for (const good of GOOD_IDS) game.stores[good] = 90;
  for (const island of game.world.islands) island.seen = true;
  for (const site of game.world.sites) site.known = true;
  return game;
}

/** A plank on the queue with this much work left in it, in ticks, and a level's worth one plank off. */
const WORK = 30;
/** How long after the plank the day turns, in ticks: a second and a half of play. */
const TO_MIDNIGHT = 45;
function levelling(): Game {
  const game = homeAt(1);
  game.xp = xpFor(2) - 1;
  game.tick = ticksIn(1) - WORK - TO_MIDNIGHT;
  game.jobs = [{ recipe: "planks", ticks: WORK }];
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
    const first = await page.locator(".hud .card.flotilla").first().boundingBox();
    if (text === 100) expect(Math.abs((nav?.y ?? 0) - (first?.y ?? 99))).toBeLessThanOrEqual(1);
    // Nothing on that card is cut off.
    const cut = await page
      .locator(".hud .card.flotilla")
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
  const game = levelling();
  // A plank's worth of work from the next level, and it is the plank that brings it: without one
  // there is no level however long it is left, and with one there is none until the plank is made.
  const [idle, working] = [structuredClone(game), structuredClone(game)];
  idle.jobs = [];
  run(idle, WORK + 4 * TO_MIDNIGHT);
  expect(levelOf(idle)).toBe(1);
  run(working, WORK - 2);
  expect(levelOf(working)).toBe(1);
  run(working, 4);
  expect(levelOf(working)).toBe(2);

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
  // Time waits for it: the day was to turn a second and a half after the plank, and hasn't after
  // twice that. The keys are its own.
  const day = (await page.getByTestId("day").textContent()) ?? "";
  expect(day).toMatch(/^Day 1\b/);
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("status")).toHaveText("At anchor");
  await page.waitForTimeout((2 * TO_MIDNIGHT * 1000) / 30);
  await expect(page.getByTestId("day")).toHaveText(day);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  // Once it is put away the day turns, as it would have.
  await expect(page.getByTestId("day")).toHaveText(/^Day 2\b/, { timeout: 10_000 });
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
  await open(page, levelling());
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

test("a level reached ashore waits for the harbour to be left, and its card comes up then", async ({
  page,
}) => {
  const game = homeAt(1);
  // Home with a market, something to sell there, and a level's worth one sale off.
  setHome(game, HARBOUR_LEVELS.findIndex((level) => level.market) + 1);
  game.xp = xpFor(2) - 0.05;
  game.ship.hold.timber = 6;
  await open(page, game);
  await expect(page.getByTestId("player-level")).toContainText("Level 1 (I)");
  await page.keyboard.press("KeyF");
  const port = page.getByRole("dialog", { name: "Home port" });
  await port.getByRole("tab", { name: /^Market/ }).click();
  await port.getByRole("button", { name: /^Sell 1 Timber/ }).click();
  // The level is reached at once, and the workshop has its room. The card keeps out of the way.
  await expect(page.getByTestId("player-level")).toContainText("Level 2 (I)");
  const card = page.getByRole("dialog", { name: LEVEL_CARD.title(2) });
  await port.getByRole("tab", { name: /^Workshop/ }).click();
  await expect(port.getByTestId("room")).toHaveText(`0 of ${QUEUE.room(2)} spaces`);
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId("level-room")).toHaveCount(0);
  await expect(port).toBeVisible();
  await page.keyboard.press("KeyF");
  await expect(port).toBeHidden();
  await expect(card).toBeVisible();
  await expect(card.getByRole("heading", { name: "Level 2" })).toBeFocused();
  await page.waitForTimeout(450);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
});

test("two levels reached at once are told on one card, with what both of them open", async ({
  page,
}) => {
  const game = homeAt(1);
  // Three benches at home with a big hull nearly done on each, which together are worth two levels.
  setHome(game, HARBOUR_LEVELS.length);
  const each = LEVELS.earns.made * HULLS.leviathan.spaces;
  game.xp = xpFor(3) - 3 * each + 1;
  expect(levelOf(game)).toBe(1);
  expect(game.xp + 2 * each).toBeGreaterThanOrEqual(xpFor(2));
  game.jobs = [1, 2, 3].map((n) => ({ hull: "leviathan", called: `Big ${n}`, ticks: WORK }));
  await open(page, game);
  const card = page.getByRole("dialog", { name: LEVEL_CARD.title(3) });
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("dialog", { name: LEVEL_CARD.title(2) })).toHaveCount(0);
  // The room is counted from where the player was, and both levels' things are named.
  await expect(card.getByTestId("level-room")).toHaveText(
    LEVEL_CARD.room(QUEUE.room(3), QUEUE.room(3) - QUEUE.room(1)),
  );
  const [second, third] = [opensAt(2, 2), opensAt(3, 3)].map((opened) =>
    opened.flatMap(({ names }) => names),
  );
  expect(second?.length).toBeGreaterThan(0);
  expect(third?.length).toBeGreaterThan(0);
  const opens = card.getByRole("region", { name: LEVEL_CARD.opens });
  for (const name of [...(second ?? []), ...(third ?? [])]) await expect(opens).toContainText(name);
  await expect(page.getByTestId("player-level")).toContainText("Level 3 (I)");
  // One card, and no other after it.
  await page.waitForTimeout(450);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await page.waitForTimeout(450);
  await expect(page.getByTestId("level-room")).toHaveCount(0);
});

test("a key or a click that lands as the card comes up does nothing to it", async ({ page }) => {
  // Escape, and a click on the card's own button, in the very moment it is drawn: both were on
  // their way to the boat.
  await page.addInitScript(() => {
    const seen = new MutationObserver(() => {
      const close = document.querySelector<HTMLElement>(".level-card button");
      if (!close) return;
      seen.disconnect();
      const key = { code: "Escape", key: "Escape", bubbles: true, cancelable: true };
      window.dispatchEvent(new KeyboardEvent("keydown", key));
      close.click();
      document.documentElement.dataset.early = "pressed";
    });
    seen.observe(document, { childList: true, subtree: true });
  });
  await open(page, levelling());
  const card = page.getByRole("dialog", { name: LEVEL_CARD.title(2) });
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("html")).toHaveAttribute("data-early", "pressed");
  await page.waitForTimeout(450);
  await expect(card).toBeVisible();
  // A moment later, the same key puts it away.
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
});
