import { expect, type Page, test } from "@playwright/test";
import { AT_WORKS } from "../src/content/hub-words";
import { obey } from "../src/sim/game";
import type { Game } from "../src/sim/state";
import { below, hubGame } from "../test/helpers/hub";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const turn = (page: Page) => page.getByTestId("turn");
const work = (page: Page) => page.getByRole("button", { name: new RegExp(AT_WORKS.tend) });
const state = (page: Page) => page.getByTestId("works");
const settle = async (page: Page) => {
  await expect(turn(page)).not.toContainText("Any key to skip ahead", { timeout: 15_000 });
  await page.waitForTimeout(450);
};

/** Beside the machine, with something frail a long way round it. */
const beside = (done = 0, round = 1): Game => {
  const game = below([{ fighter: { at: { q: 0, r: 6 } }, ship: { hands: 1, rig: 5 } }], [], {
    fighter: { at: { q: 0, r: -2 }, facing: 0 },
  });
  Object.assign(game.battle ?? {}, { round });
  Object.assign(game.battle?.works ?? {}, { done });
  return game;
};
const down = (captains: number): Game => {
  const game = hubGame(captains, { cleared: true });
  obey(game, { type: "go-down" });
  return game;
};
/** Nothing to see of the page is off the side of it. */
const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("the machine is worked on by keyboard, and it moves everybody along", async ({ page }) => {
  await open(page, beside(0, 2), "turn");
  await expect(page.locator(".aim")).toHaveCount(0);
  const balance = page.getByTestId("balance").locator("strong");
  const spoken = page.getByTestId("round-balance");
  await expect(balance).toHaveText("6 jobs left. Push this round.");
  await expect(spoken).toHaveText("Round 2. 6 jobs left. Push this round.");
  await expect(state(page)).toContainText("0 of 6 done");
  await expect(state(page)).toContainText("as this round ends");
  await expect(page.locator("[data-push]")).toHaveCount(2);
  await page.keyboard.press("Digit0");
  await expect(state(page)).toContainText("1 of 6 done");
  await expect(balance).toHaveText("5 jobs left. Push this round.");
  await expect(spoken).toHaveText("Round 2. 6 jobs left. Push this round.");
  await expect(page.locator('.part[data-done="true"]')).toHaveCount(1);
  await expect(page.getByRole("log")).toContainText("You work on the machine: 1 of 6.");
  await expect(work(page)).toHaveAttribute("aria-disabled", "true");
  await page.waitForTimeout(450);
  await page.keyboard.press("Space");
  await settle(page);
  await expect(page.getByRole("log")).toContainText("The machine moves you along.");
  await expect(work(page)).toContainText(AT_WORKS.apart);
});

test("the last of the work ends it, by mouse, and the game asks", async ({ page }) => {
  await open(page, beside(5), "turn");
  await expect(page.locator(".aim")).toContainText("6 times in all");
  await work(page).click();
  await expect(page.locator(".over")).toContainText("It is done.");
  await page.screenshot({ path: "shots/hub-over.png" });
});

test("putting every warden out of it settles the machine as well, and says so", async ({
  page,
}) => {
  // With guns, broadside on, and one good hit from sinking it.
  const game = below(
    [{ fighter: { at: { q: 2, r: -4 } }, ship: { hands: 1, rig: 5, hull: 0.1 } }],
    [],
    { fighter: { at: { q: 0, r: -3 }, facing: 1 }, ship: { gear: ["muskets", "guns"] } },
  );
  await open(page, game, "turn");
  const over = page.locator(".over");
  const fire = page.getByRole("button", { name: /^Fire at the ship(?! and)/ });
  await page.keyboard.press("KeyX");
  // However often they miss.
  for (let i = 0; i < 12 && !(await over.isVisible()); i++) {
    for (let turned = 0; turned < 3 && (await fire.isDisabled()); turned++)
      await page.keyboard.press("KeyE");
    if (await fire.isEnabled()) await page.keyboard.press("Digit2");
    await settle(page);
    if (await over.isVisible()) break;
    await page.keyboard.press("Space");
    await settle(page);
  }
  await expect(over).toContainText(AT_WORKS.won);
  await expect(state(page)).toContainText(AT_WORKS.settled);
  await expect(state(page)).not.toContainText("moves everybody");
  await expect(page.getByRole("button", { name: "See what it wants" })).toBeVisible();
  await page.screenshot({ path: "shots/hub-sank.png" });
});

for (const captains of [0, 2])
  test(`the fight about the machine fits, with ${captains} captains`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, down(captains), "turn");
    await expect(page.locator(".aim")).toContainText("Get beside the machine");
    await expect(page.getByTestId("machine")).toBeVisible();
    await expect(work(page)).toBeInViewport({ ratio: 1 });
    await expect(
      page.getByRole("button", { name: /^(End turn|Fire at the ship and end the turn)/ }),
    ).toBeInViewport({ ratio: 1 });
    expect(await fits(page)).toBe(true);
    await page.screenshot({ path: `shots/hub-fight-${captains}.png` });

    await page.addStyleTag({ content: ":root { font-size: 200% }" });
    await work(page).scrollIntoViewIfNeeded();
    await expect(work(page)).toBeInViewport();
    const [works, plan] = [state(page), page.getByTestId("plan")];
    const [a, b] = [await works.boundingBox(), await plan.boundingBox()];
    if (!a || !b) throw new Error("nothing is said of it");
    expect(a.y + a.height <= b.y || a.x + a.width <= b.x).toBe(true);
    expect(await fits(page)).toBe(true);
    await page.screenshot({ path: `shots/hub-fight-${captains}-large.png` });
  });

test("a power's best is met first", async ({ page }) => {
  const game = hubGame(1);
  obey(game, { type: "go-down" });
  await open(page, game, "turn");
  await expect(page.getByTestId("machine")).toHaveCount(0);
  await expect(work(page)).toHaveCount(0);
  await page.screenshot({ path: "shots/hub-rivals.png" });
});
