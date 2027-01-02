import { chromium, expect, type Page, test } from "@playwright/test";
import { HULLS } from "../src/content/hulls";
import { embark } from "../src/sim/game";
import type { Game } from "../src/sim/state";
import { anchorAt, homeSite } from "../test/helpers/game";
import { commission } from "../test/helpers/routes";
import { open } from "./open";

/** At one of home's sites, which has the most cards up, with this many captains. */
function working(captains: number): Game {
  const game = embark("Sounding");
  anchorAt(game, homeSite(game, "timber"));
  for (let i = 0; i < captains; i++) commission(game, game.home);
  return game;
}

/** What has a scroll bar down the left. Playwright hides the bars themselves. */
const scrolling = (page: Page) =>
  page
    .locator(".hud .side, .hud .side *")
    .evaluateAll((all) =>
      all
        .filter(
          (el) =>
            /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight,
        )
        .map((el) => el.className || el.tagName),
    );

for (const [width, height, captains] of [
  [1489, 810, 0],
  [1489, 810, 1],
  [1280, 800, 1],
  [1280, 680, 0],
] as const)
  test(`the cards fit without scroll bars at ${width}x${height} with captains: ${captains}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page, working(captains));
    await expect.poll(() => scrolling(page)).toEqual([]);
    for (const row of await page.locator(".flotilla .flotilla-select").all())
      await expect(row).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("food")).toBeInViewport({ ratio: 1 });
    // No number runs into the next.
    const ends = await page
      .locator("[data-flagship] .flotilla-readings b")
      .evaluateAll((all) =>
        all.map((el) => [el.getBoundingClientRect().left, el.getBoundingClientRect().right]),
      );
    for (const [i, [left = 0]] of ends.entries())
      if (i > 0) expect(left).toBeGreaterThan(ends[i - 1]?.[1] ?? 0);
  });

test("the cards open out again when there is room", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 680 });
  await open(page, working(0));
  await expect(page.locator(".side")).toHaveAttribute("data-tight", "");
  await page.setViewportSize({ width: 1280, height: 1000 });
  await expect(page.locator(".side")).not.toHaveAttribute("data-tight");
  await expect(page.locator(".gauge-name").first()).toBeInViewport({ ratio: 1 });
});

test("a list too long to fit has a bar in the HUD's own style", async ({ baseURL }) => {
  const browser = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 680 },
    baseURL: baseURL ?? "",
  });
  // A big hold has the longest numbers, and a second bar under the list would hide some of it.
  const game = working(4);
  Object.assign(game.ship, { kind: "leviathan", drive: "steam", hands: 30 });
  game.ship.hold.timber = 180;
  await open(page, game);
  const list = page.locator(".flotilla ol");
  await expect.poll(() => scrolling(page)).toEqual(["OL"]);
  await expect(list).toHaveAttribute("tabindex", "0");
  expect(await list.evaluate((el) => (el as HTMLElement).offsetWidth - el.clientWidth)).toBe(9);
  expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await page.keyboard.press("KeyM");
  await expect(page.locator(".side[data-tight]")).toHaveCount(0);
  await browser.close();
});

test("a lost compass needle turns about the middle of the dial", async ({ page }) => {
  const game = embark("unsteady");
  const [hazard] = game.world.hazards;
  if (!hazard) throw new Error("no strange water");
  hazard.held = 0;
  // Right over it, or it lets go.
  Object.assign(game.ship, { x: hazard.x, y: hazard.y, anchored: false });
  await open(page, game);
  await expect(page.locator(".helm[data-trouble]")).toBeVisible();
  // Stop it a third of the way round, and again at two thirds.
  for (const at of [380, 760]) {
    const off = await page.locator(".helm .needle").evaluate((needle, at) => {
      const [turn] = needle.getAnimations();
      if (!turn) throw new Error("the needle isn't turning");
      turn.pause();
      turn.currentTime = at;
      const hub = new DOMPoint(0, 0);
      const svg = needle.closest("svg") as SVGSVGElement;
      const a = hub.matrixTransform((needle as SVGGElement).getScreenCTM() as DOMMatrix);
      const b = hub.matrixTransform(svg.getScreenCTM() as DOMMatrix);
      return Math.hypot(a.x - b.x, a.y - b.y);
    }, at);
    expect(off).toBeLessThan(0.5);
  }
});

for (const [kind, width, height, chart] of [
  ["brig", 1280, 680, false],
  ["leviathan", 1280, 680, false],
  ["leviathan", 1489, 810, true],
  ["leviathan", 1280, 800, true],
  ["leviathan", 390, 844, true],
] as const)
  test(`the cards hold still beside a ${kind} at ${width}x${height}${chart ? " on the chart" : ""}`, async ({
    baseURL,
  }) => {
    // Headless, the whole disc takes a third of a second to draw.
    if (chart) test.slow();
    // A bar takes up room only when it is shown, which is how the two layouts could chase each other.
    const browser = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
    const page = await browser.newPage({ viewport: { width, height }, baseURL: baseURL ?? "" });
    const game = working(0);
    Object.assign(game.ship, { kind, drive: "steam", hands: HULLS[kind].maxHands });
    game.ship.hold.timber = 120;
    await open(page, game);
    if (chart) await page.keyboard.press("KeyM");
    await page.waitForTimeout(1000);
    const seen = await page.evaluate(async () => {
      const states = new Set<string>();
      const until = performance.now() + 1500;
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame);
        const list = document.querySelector<HTMLElement>(".flotilla ol");
        const tight = document.querySelector("[data-tight]") !== null;
        states.add(`tight ${tight}, scrolls ${list?.dataset.scrolls !== undefined}`);
      }
      return [...states];
    });
    expect(seen).toHaveLength(1);
    const list = page.locator(".flotilla ol");
    expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
    await browser.close();
  });
