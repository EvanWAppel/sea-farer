import { expect, type Page, test } from "@playwright/test";
import { HELP, LESSON_CARD, LESSON_IDS, LESSONS, type LessonId } from "../src/content/lessons";
import { SETTINGS } from "../src/content/settings-words";
import { HUD, TITLE } from "../src/content/text";
import { newGame } from "../src/sim/game";
import { hex, meetAtSea, setBattle } from "../test/helpers/battle";
import { addBoat } from "../test/helpers/fight";
import { gameAtHolding } from "../test/helpers/holdings";
import { gameInPort } from "../test/helpers/ports";
import { open, startGame } from "./open";

const card = (page: Page) => page.getByTestId("lesson");
const given = (page: Page, id: LessonId) =>
  expect(card(page).getByRole("heading")).toHaveText(LESSONS[id].title);
/** Everything taught but these. */
const but = (...ids: LessonId[]) => LESSON_IDS.filter((id) => !ids.includes(id));

const large = (page: Page) =>
  page.addStyleTag({ content: ":root { font-size: 32px !important; }" });
const afloat = () => newGame("green");
const inFight = () => {
  const game = meetAtSea();
  setBattle(game, { at: hex(0, 0), facing: 1 }, { at: hex(3, 0), facing: 1 });
  return game;
};

/** Nothing covers what a lesson is about, least of all the lesson. */
async function sticksClear(page: Page): Promise<void> {
  const [about, by] = [page.locator("[data-pointed]"), card(page)];
  await expect(about).toHaveCount(1);
  await expect(about).toBeInViewport();
  await expect(by).toBeInViewport({ ratio: 1 });
  const [a, b] = [await about.boundingBox(), await by.boundingBox()];
  if (!a || !b) throw new Error("one of them isn't there");
  const apart =
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  expect(apart).toBe(true);
}

test("a new player is told how to sail, by the compass, and steers all the while", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await startGame(page, "Marin", true);
  await given(page, "sail");
  await sticksClear(page);
  await expect(page.locator("[data-pointed].helm")).toBeVisible();
  // The keyboard is still the ship's, and the clock still goes.
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("status")).toHaveText(HUD.sails[1]);
  await expect(page.getByTestId("speed")).not.toHaveText("0.0");
  await page.screenshot({ path: "shots/lesson-sail.png" });
  await page.keyboard.press("KeyL");
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator("[data-pointed]")).toHaveCount(0);
  // The next one keeps its distance.
  await page.waitForTimeout(1500);
  await expect(card(page)).toHaveCount(0);
});

test("at double size the sailing lesson leaves a full line to read beside a notice", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, afloat(), "status", but("sail"));
  await large(page);
  await given(page, "sail");
  await expect(page.locator(".notice-tag:visible").first()).toBeVisible();
  const words = card(page).locator("p");
  expect(
    await words.evaluate(
      (el) => el.clientHeight >= Number.parseFloat(getComputedStyle(el).lineHeight),
    ),
  ).toBe(true);
  for (const name of [LESSON_CARD.done, LESSON_CARD.stop])
    await expect(card(page).getByRole("button", { name })).toBeInViewport({ ratio: 1 });
});

test("a lesson is put away with one click, and is on the page of help from then on", async ({
  page,
}) => {
  await open(page, gameInPort().game, "status", but("ports", "hub"));
  await given(page, "ports");
  await sticksClear(page);
  await page.screenshot({ path: "shots/lesson-ports.png" });
  await card(page).getByRole("button", { name: LESSON_CARD.done }).click();
  await expect(card(page)).toHaveCount(0);

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: HELP.title }).click();
  const help = page.getByRole("dialog", { name: HELP.title });
  await expect(help.getByText(LESSONS.ports.title, { exact: true })).toBeVisible();
  await expect(help.getByText(LESSONS.hub.title, { exact: true })).toHaveCount(0);
  await page.screenshot({ path: "shots/help.png" });
  await help.getByRole("checkbox", { name: HELP.showAll }).check();
  await expect(help.getByText(LESSONS.hub.title, { exact: true })).toHaveCount(1);
  await expect(help.getByText(HELP.keys.fight)).toHaveCount(1);
  // Back to the menu it came from, and then to the sea.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: HUD.menu })).toBeVisible();
});

test("they can all be turned off from the card, and on again under settings", async ({ page }) => {
  await open(page, gameInPort().game, "status", but("ports", "crew"));
  await given(page, "ports");
  await card(page).getByRole("button", { name: LESSON_CARD.stop }).click();
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByText(LESSON_CARD.stopped)).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: TITLE.resume }).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await page.waitForTimeout(2200);
  await expect(card(page)).toHaveCount(0);

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: SETTINGS.title }).click();
  await page.getByRole("checkbox", { name: SETTINGS.lessons.on }).check();
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  // It was never read, so it is still to be given.
  await given(page, "ports");
});

test("in a fight it waits for the player's turn, under the orders, and leaves the keys alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, inFight(), "turn", but("fight", "moving"));
  await given(page, "fight");
  await sticksClear(page);
  await page.screenshot({ path: "shots/lesson-fight.png" });
  await page.keyboard.press("KeyQ");
  await expect(page.getByTestId("moves")).toContainText("3");
  await given(page, "fight");
  await page.keyboard.press("KeyL");
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByTestId("moves")).toContainText("3");
});

test("it makes room for whatever is opened, and comes back", async ({ page }) => {
  await open(page, gameAtHolding().game, "status", but("holding"));
  await given(page, "holding");
  await sticksClear(page);
  await page.keyboard.press("KeyT");
  // Its key does nothing to it once it is covered, not even at once.
  await page.keyboard.press("KeyL");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await given(page, "holding");
});

test("what a player has shown they know is on the page of help, without having been told", async ({
  page,
}) => {
  await open(page, newGame("green"), "status", but("chart"));
  await page.keyboard.press("KeyM");
  // By the page's own clock, which is what looks at it now and then, and can be late.
  await page.evaluate(() => new Promise((done) => setTimeout(done, 600)));
  await page.keyboard.press("KeyM");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: HELP.title }).click();
  await expect(page.getByRole("dialog", { name: HELP.title })).toContainText(LESSONS.chart.text);
});

test("in a fight, a lesson about sailing points at the steps, and not at the orders", async ({
  page,
}) => {
  await open(page, inFight(), "turn", but("moving"));
  await given(page, "moving");
  await expect(page.locator(".orders .steps[data-pointed]")).toBeVisible();
});

test("beside a boat it points at the boat, and with the chart open, at the key to it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const game = newGame("green");
  game.ship.anchored = true;
  addBoat(game, "trader", {}, { mood: "sailing" });
  await open(page, game, "status", but("landmarks"));
  await page.keyboard.press("KeyM");
  await given(page, "landmarks");
  await sticksClear(page);
  await expect(page.locator(".legend [data-pointed]")).toBeVisible();
  await page.screenshot({ path: "shots/lesson-chart.png" });
});

for (const [id, made, waitFor] of [
  ["sail", afloat, "status"],
  ["ports", () => gameInPort().game, "status"],
  ["fight", inFight, "turn"],
] as const)
  test(`with text twice the size, "${id}" can still be read, and put away`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await open(page, made(), waitFor, but(id));
    await large(page);
    await given(page, id);
    const done = card(page).getByRole("button", { name: LESSON_CARD.done });
    // In a fight, the orders scroll behind it.
    if (id !== "fight") await sticksClear(page);
    await page.screenshot({ path: `shots/lesson-${id}-big.png` });
    await expect(done).toBeInViewport({ ratio: 1 });
    await done.click();
    await expect(card(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: HELP.title }).click();
    const all = page.getByRole("checkbox", { name: HELP.showAll });
    await all.check();
    await page.screenshot({ path: "shots/help-big.png" });
    const help = page.getByRole("dialog", { name: HELP.title });
    expect(await help.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });

test("help is on the title too, with everything in it", async ({ page }) => {
  await page.goto("/");
  const opens = page.getByRole("button", { name: HELP.title });
  await opens.click();
  const help = page.getByRole("dialog", { name: HELP.title });
  await expect(help.getByText(LESSONS.machine.title, { exact: true })).toHaveCount(1);
  await expect(help.getByRole("checkbox")).toHaveCount(0);
  await page.screenshot({ path: "shots/help-title.png" });
  await page.keyboard.press("Escape");
  await expect(opens).toBeFocused();
});
