import { expect, type Page, test } from "@playwright/test";
import { LANDMARKS, type LandmarkId, MARKS, TALE_WORDS } from "../src/content/tales";
import { type Game, newGame } from "../src/sim/game";
import { next } from "../src/sim/rng";
import { islandById } from "../src/sim/world";
import { anchorBy } from "../test/helpers/game";
import { emptyIslands } from "../test/helpers/holdings";
import { luckyRng } from "../test/helpers/rng";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

/** Beside a landmark, with a card to read as soon as the anchor is down. */
function beside(id: LandmarkId, anchored = true): Game {
  const game = newGame("Trivet Major");
  game.coin = 40;
  const island = emptyIslands(game).at(-3);
  if (!island) throw new Error("no empty islands");
  anchorBy(game, island);
  game.ship.anchored = anchored;
  island.seen = true;
  island.name = LANDMARKS[id].name;
  game.world.landmarks = [{ id, island: island.id, told: false }];
  return game;
}

const card = (page: Page, id: LandmarkId) =>
  page.getByRole("dialog", { name: LANDMARKS[id].title });
const settled = (page: Page) => page.waitForTimeout(450);
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/tale-${name}.png`, animations: "disabled" });

test("read a card with the mouse, and a double click answers it once", async ({ page }) => {
  await open(page, beside("stairs"));
  const dialog = card(page, "stairs");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(LANDMARKS.stairs.text);
  await expect(dialog).toContainText(TALE_WORDS.chance(35));
  await settled(page);
  await shot(page, "stairs");
  await dialog.getByRole("button", { name: LANDMARKS.stairs.choices[0].says }).dblclick();
  await page.waitForTimeout(150);
  await expect(dialog).toContainText(LANDMARKS.stairs.choices[0].after);
  await expect(dialog.getByTestId("came")).toHaveText(TALE_WORDS.got("4 salvage"));
  await shot(page, "stairs-after");
  await settled(page);
  await dialog.getByRole("button", { name: TALE_WORDS.close }).click();
  await expect(dialog).toBeHidden();
  // It isn't told twice.
  await page.waitForTimeout(500);
  await expect(dialog).toBeHidden();
});

test("with the keyboard, and the focus goes back to where it was", async ({ page }) => {
  await open(page, beside("stairs", false));
  const speed = page.getByRole("button", { name: "1×" });
  await speed.focus();
  // Whatever is being pressed when it comes up isn't an answer. In the page, as from here it can be too late.
  const pressed = page.evaluate(async () => {
    while (!document.querySelector("dialog .choices")) await new Promise(requestAnimationFrame);
    document.activeElement?.dispatchEvent(
      new KeyboardEvent("keydown", { code: "Digit1", key: "1", bubbles: true }),
    );
  });
  await page.keyboard.press("KeyE");
  await pressed;
  const dialog = card(page, "stairs");
  await expect(dialog.getByRole("heading")).toBeFocused();
  await expect(dialog).toContainText(LANDMARKS.stairs.text);
  await settled(page);
  // The sea's keys are for the sea.
  for (const key of ["KeyM", "KeyP", "Digit4", "KeyT"]) await page.keyboard.press(key);
  await expect(dialog).toContainText(LANDMARKS.stairs.text);
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button").first()).toBeFocused();
  await page.keyboard.press("Digit1");
  await expect(dialog.getByRole("button", { name: TALE_WORDS.close })).toBeFocused();
  await settled(page);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(speed).toBeFocused();
});

test("a second press doesn't put the answer away unread, wherever it lands", async ({ page }) => {
  await open(page, beside("stairs"));
  const dialog = card(page, "stairs");
  await expect(dialog).toBeVisible();
  await settled(page);
  // In the page, as a double click is quicker than two orders from here.
  const label = await page.evaluate(async () => {
    const first = () => document.querySelector<HTMLElement>("dialog .choices button");
    const says = first()?.textContent;
    first()?.click();
    while (first()?.textContent === says) await new Promise(requestAnimationFrame);
    first()?.click();
    return first()?.textContent;
  });
  expect(label).toContain(TALE_WORDS.close);
  await page.waitForTimeout(150);
  await expect(dialog).toContainText(LANDMARKS.stairs.choices[0].after);
});

test("Escape takes the way out, and then puts the card away", async ({ page }) => {
  await open(page, beside("bell"));
  const dialog = card(page, "bell");
  await expect(dialog).toBeVisible();
  await settled(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toContainText(LANDMARKS.bell.choices[2].after);
  await expect(dialog.getByTestId("came")).toHaveText(TALE_WORDS.nothing);
  await settled(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("status")).toBeVisible();
});

test("what can't be paid for can't be chosen", async ({ page }) => {
  const game = beside("bridge");
  game.coin = 0;
  await open(page, game);
  const dialog = card(page, "bridge");
  const toll = dialog.getByRole("button", { name: LANDMARKS.bridge.choices[0].says });
  await expect(toll).toHaveAttribute("aria-disabled", "true");
  await expect(toll).toContainText(TALE_WORDS.short);
  await settled(page);
  await toll.click({ force: true });
  await page.keyboard.press("Digit1");
  await expect(dialog).toContainText(LANDMARKS.bridge.text);
  await shot(page, "poor");
});

test("a chance can go the other way", async ({ page }) => {
  const game = beside("bell");
  game.tale = { id: "bell" };
  game.rng = luckyRng((rng) => next(rng) < LANDMARKS.bell.choices[0].or.chance);
  await open(page, game);
  const dialog = card(page, "bell");
  await settled(page);
  await dialog.getByRole("button", { name: LANDMARKS.bell.choices[0].says }).click();
  await expect(dialog).toContainText(LANDMARKS.bell.choices[0].or.after);
  await expect(dialog.getByTestId("came")).toHaveText(TALE_WORDS.hull.down);
});

for (const id of ["choir", "inland", "museum"] as const)
  test(`fits on a small screen with the text twice as big: ${id}`, async ({ page }) => {
    await open(page, beside(id));
    await page.addStyleTag({ content: ":root { font-size: 32px !important; }" });
    const dialog = card(page, id);
    await expect(dialog).toBeVisible();
    const box = await dialog.evaluate((el) => {
      const { top, left, right, bottom } = el.getBoundingClientRect();
      return {
        inside: top >= 0 && left >= 0 && right <= innerWidth && bottom <= innerHeight,
        wide: el.scrollWidth > el.clientWidth + 1,
      };
    });
    expect(box).toEqual({ inside: true, wide: false });
    await shot(page, `big-${id}`);
    const last = dialog.getByRole("button").last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    await settled(page);
    await last.click();
    await expect(dialog.getByRole("button", { name: TALE_WORDS.close })).toBeInViewport();
  });

for (const big of [false, true])
  test(`on the chart, ${big ? "a continent" : "an island"}`, async ({ page }) => {
    const game = newGame("Trivet Major");
    for (const i of game.world.islands) i.seen = i.region % 3 !== 0;
    for (const l of game.world.landmarks) l.told = true;
    const mark = game.world.landmarks.find(({ id }) => (MARKS[id].continent === true) === big);
    if (!mark) throw new Error("no such landmark");
    const land = islandById(game.world, mark.island);
    land.seen = true;
    anchorBy(game, land, Math.PI / 2);
    game.region = land.region;
    await open(page, game);
    await page.waitForTimeout(300);
    await shot(page, `chart-${big ? "continent" : "island"}`);
    await page.keyboard.press("KeyM");
    await page.waitForTimeout(1200);
    await shot(page, `chart-whole-${big ? "continent" : "island"}`);
  });
