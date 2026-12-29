import { expect, type Locator, type Page, test } from "@playwright/test";
import { officialName } from "../src/app/places";
import { GOOD_IDS } from "../src/content/goods";
import {
  HARBOUR_BARS,
  HARBOUR_LEVELS,
  HARBOUR_SCREEN,
  HARBOUR_WORDS,
} from "../src/content/harbour";
import { QUEUE_WORDS } from "../src/content/levels";
import { homeSpot } from "../src/render/home";
import type { Game } from "../src/sim/game";
import { polar, type Vec } from "../src/sim/geometry";
import { freshStock } from "../src/sim/market";
import { ticksIn } from "../src/sim/state";
import { coastRadius, islandById } from "../src/sim/world";
import { anchorBy } from "../test/helpers/game";
import { gameInPort } from "../test/helpers/ports";
import { reopen, richHome, withYard } from "./harbour";
import { open } from "./open";

// Twice the pixels, so a small drawing can be judged from a picture of it.
test.use({ deviceScaleFactor: 2 });
// Pictures at that size take a while on a busy machine.
test.setTimeout(60_000);
const SHOT = 20_000;

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

// Where the helm's zoom starts, and what one press of + or − does to it (`src/content/view.ts`).
const START_ZOOM = 0.62;
const STEP = 1.2;

const LEVELS = HARBOUR_LEVELS.map((_, i) => i + 1);
const nameOf = (level: number) => HARBOUR_LEVELS[level - 1]?.name ?? "";

/** At anchor at home, with home at this level, its market open if it has one, and full stores. */
function homeAt(level: number, improving = false): Game {
  const game = richHome();
  const market = HARBOUR_LEVELS[level - 1]?.market ? freshStock() : null;
  const next = HARBOUR_LEVELS[level];
  game.harbour = { level, market };
  // The step up is on home's queue, with all of its days still to go.
  game.jobs = improving && next ? [{ level: level + 1, ticks: ticksIn(next.days) }] : [];
  return game;
}

/** Where on the chart home's settlement stands. */
function townOf(game: Game): Vec {
  const island = islandById(game.world, game.home);
  const spot = homeSpot(island, game.world.sites);
  const shore = polar(spot, coastRadius(island, spot));
  return { x: island.x + shore.x, y: island.y + shore.y };
}

/** Lie at anchor a little along the shore from the town, so that it is on the screen and not under the ship. */
function anchorByTown(game: Game): void {
  const island = islandById(game.world, game.home);
  anchorBy(game, island, homeSpot(island, game.world.sites) + 0.42);
}

const dialog = (page: Page) => page.getByRole("dialog", { name: "Home port" });
const turnTo = (page: Page, name: RegExp) => dialog(page).getByRole("tab", { name }).click();
/** Home's levels are a tab of the workshop's (T-W06), beside what else it makes. */
const kinds = (page: Page) => dialog(page).getByRole("tablist", { name: QUEUE_WORDS.recipes });
const toLevels = async (page: Page) => {
  await turnTo(page, /^Workshop/);
  await kinds(page).getByRole("tab", { name: "Home" }).click();
};
const improve = (page: Page, level: number) =>
  dialog(page).getByRole("button", { name: QUEUE_WORDS.addOne(nameOf(level)), exact: true });
/** The step up to home's next level, on home's queue. */
const improving = (page: Page) =>
  dialog(page)
    .getByTestId("job")
    .filter({ hasText: QUEUE_WORDS.level("") });

/** How many pixels of the picture have something on them: ink, wash or land. */
const drawnOn = (picture: Locator) =>
  picture.evaluate(
    (el) => {
      const canvas = el as HTMLCanvasElement;
      const data = canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < (data?.length ?? 0); i += 4) if ((data?.[i] ?? 0) > 0) count++;
      return count;
    },
    undefined,
    { timeout: SHOT },
  );

/** How many pixels of the picture are as dark as the pen. Reading them back is slow on a busy machine. */
const inked = (picture: Locator) =>
  picture.evaluate(
    (el) => {
      const canvas = el as HTMLCanvasElement;
      const data = canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < (data?.length ?? 0); i += 4)
        if ((data?.[i + 3] ?? 0) > 200 && (data?.[i] ?? 255) < 110) count++;
      return count;
    },
    undefined,
    { timeout: SHOT },
  );

/** Get to a button with the Tab key, as somebody without a mouse would. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  // Past the stores, which are at the top of the workshop, with four buttons to a good.
  for (let i = 0; i < 70; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("the keyboard never gets there");
}

/** Leave the game, move the day home's next level is ready up to a moment from now, and come back. */
async function waitForLevel(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save and leave" }).click();
  await page.evaluate(() => {
    const key = "sea-farer:save";
    const save = JSON.parse(localStorage.getItem(key) ?? "");
    for (const job of save.game.jobs) job.ticks = 20;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.getByRole("button", { name: "Continue" }).click();
}

/** Whether the dialog has to scroll, up and down or side to side, to show all of itself. */
const scrolls = (page: Page) =>
  dialog(page).evaluate(
    (el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1,
  );

test("home's first level: its picture, its name, and why it can't be improved yet", async ({
  page,
}) => {
  const game = homeAt(1);
  for (const good of GOOD_IDS) game.stores[good] = 0;
  await open(page, game);
  await expect(page.getByTestId("home-level")).toHaveText("Landing");
  await page
    .getByRole("region", { name: "Home port" })
    .screenshot({ path: "shots/home-card.png", timeout: SHOT });
  await page.keyboard.press("KeyF");
  const picture = dialog(page).getByRole("img", { name: "Home, a landing" });
  await expect(picture).toBeVisible();
  await expect(picture).toHaveAttribute("data-drawn", /beach/);
  expect(await inked(picture)).toBeGreaterThan(800);
  const box = await picture.boundingBox();
  const whole = await dialog(page).boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(120);
  expect(box?.height).toBeLessThanOrEqual(160);
  expect(box?.width).toBeGreaterThan((whole?.width ?? 0) * 0.9);

  await toLevels(page);
  await expect(dialog(page).getByTestId("level")).toHaveText("Landing");
  await expect(dialog(page).getByText(HARBOUR_SCREEN.levelOf(1, 5))).toBeVisible();
  const row = dialog(page).getByTestId("improve");
  await expect(row).toContainText("Jetty");
  await expect(row).toContainText("1.5 days");
  await expect(row).toContainText("It brings richer sites at home (50% more).");
  await expect(row).toContainText("Planks 0/12");
  await expect(row).toContainText(HARBOUR_BARS.improve.short);
  await expect(improve(page, 2)).toBeDisabled();
  // Pressing it does nothing, with the mouse or without.
  await improve(page, 2).click({ force: true });
  await improve(page, 2).focus();
  await page.keyboard.press("Enter");
  await expect(dialog(page).getByTestId("level")).toHaveText("Landing");
  await expect(improving(page)).toHaveCount(0);
  await expect(dialog(page).getByRole("tab", { name: /^Market/ })).toHaveCount(0);
});

test("improve home by keyboard, wait for it, and hear that it is done", async ({ page }) => {
  await open(page, homeAt(1));
  await page.keyboard.press("KeyF");
  // Along the tabs to the workshop, along its own to home, and down the page to the button.
  await tabTo(page, dialog(page).getByRole("tab", { selected: true }));
  const tab = dialog(page).getByRole("tab", { name: /^Workshop/ });
  await expect(tab).toContainText("idle");
  for (let i = 0; i < 6 && (await tab.getAttribute("aria-selected")) !== "true"; i++)
    await page.keyboard.press("ArrowRight");
  await expect(tab).toBeFocused();
  const levels = kinds(page).getByRole("tab", { name: "Home" });
  await tabTo(page, kinds(page).getByRole("tab", { selected: true }));
  for (let i = 0; i < 6 && (await levels.getAttribute("aria-selected")) !== "true"; i++)
    await page.keyboard.press("ArrowRight");
  await expect(levels).toBeFocused();
  await expect(improve(page, 2)).toBeEnabled();
  await tabTo(page, improve(page, 2));
  await page.keyboard.press("Enter");

  // It is on home's queue, in hand, and can't be asked for twice.
  await expect(improving(page)).toContainText("Ready in 1.5 days.");
  await expect(improve(page, 2)).toHaveAttribute("aria-disabled", "true");
  await expect(improve(page, 2)).toBeFocused();
  await expect(dialog(page).getByTestId("improve")).toContainText(HARBOUR_BARS.improve.improving);
  await expect(tab).toContainText("ready in 1.5 days");
  await expect(dialog(page).getByTestId("level")).toHaveText("Landing");
  const going = dialog(page).getByRole("img", { name: "Home, a landing, with a jetty going up" });
  await expect(going).toHaveAttribute("data-drawn", /jetty\?/);
  // The goods went at once: 60 planks less the 12. The stores are on the same page.
  await expect(dialog(page).getByTestId("stores-planks")).toHaveText("48");

  await waitForLevel(page);
  await expect(page.getByRole("status")).toContainText(HARBOUR_WORDS.improved("Jetty"));
  await expect(page.getByTestId("home-level")).toHaveText("Jetty");
  // It was said and the game went on: nothing is waiting to be answered.
  await expect(page.getByTestId("status")).toHaveText("At anchor");
  await page.keyboard.press("KeyF");
  await expect(dialog(page).getByRole("img", { name: "Home, a jetty" })).toBeVisible();
  await toLevels(page);
  await expect(dialog(page).getByTestId("level")).toHaveText("Jetty");
  await expect(dialog(page).getByTestId("improve")).toContainText("Harbour");
});

test("improve home with the mouse, and find a market there when it is done", async ({ page }) => {
  await open(page, homeAt(2));
  await page.keyboard.press("KeyF");
  await expect(dialog(page).getByRole("tab", { name: /^Market/ })).toHaveCount(0);
  await toLevels(page);
  await expect(dialog(page).getByTestId("improve")).toContainText(
    "It brings richer sites at home (20% more) and a market at home.",
  );
  const before = await inked(dialog(page).getByTestId("picture"));
  await improve(page, 3).click();
  await expect(improving(page)).toContainText("Ready in 2.5 days.");
  await expect(dialog(page).getByTestId("picture")).toHaveAttribute("data-drawn", /wall\?/);
  expect(await inked(dialog(page).getByTestId("picture"))).toBeGreaterThan(before);

  await waitForLevel(page);
  await expect(page.getByRole("status")).toContainText(HARBOUR_WORDS.improved("Harbour"));
  await expect(page.getByTestId("home-level")).toHaveText("Harbour");
  await page.keyboard.press("KeyF");
  await expect(dialog(page).getByRole("tab", { name: /^Market/ })).toBeVisible();
  await toLevels(page);
  await expect(dialog(page).getByTestId("level")).toHaveText("Harbour");
});

test("home has a market from its third level, and sells from it", async ({ page }) => {
  const game = homeAt(3);
  game.coin = 200;
  await open(page, game);
  await page.keyboard.press("KeyF");
  await turnTo(page, /^Market/);
  const market = dialog(page).getByRole("region", { name: "Market" });
  await expect(market.getByTestId("purse")).toHaveText("You have 200 coin.");
  await market.getByRole("button", { name: /^Buy 1 Timber/ }).click();
  await expect(dialog(page).getByTestId("said")).toContainText("Bought 1 timber");
  await expect(market.getByTestId("yours-timber")).toHaveText("1");
  await expect(market.getByTestId("purse")).not.toHaveText("You have 200 coin.");
  await market.getByRole("button", { name: /^Sell 1 Timber/ }).click();
  await expect(dialog(page).getByTestId("said")).toContainText("Sold 1 timber");
  await expect(market.getByTestId("yours-timber")).toHaveText("0");
});

test("home's last level has nothing more to build", async ({ page }) => {
  await open(page, homeAt(5));
  await expect(page.getByTestId("home-level")).toHaveText("Great Port");
  await page.keyboard.press("KeyF");
  await expect(dialog(page).getByRole("img", { name: "Home, a great port" })).toBeVisible();
  // Home keeps its tab, which says there is nothing more.
  await toLevels(page);
  await expect(dialog(page).getByTestId("level")).toHaveText("Great Port");
  await expect(dialog(page).getByTestId("nothing")).toHaveText(HARBOUR_SCREEN.top);
  await expect(dialog(page).getByTestId("improve")).toHaveCount(0);
});

test("an island of yours and somebody else's harbour have pictures of their own", async ({
  page,
}) => {
  const { game, name } = withYard();
  const [holding] = game.holdings;
  if (!holding) throw new Error("no holding");
  holding.building = { id: "fort", ready: game.tick + ticksIn(2) };
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.getByRole("dialog", { name });
  const held = ashore.getByRole("img", {
    name: `${name}, with a workshop, a shipyard and a storehouse, a fort going up`,
  });
  await expect(held).toHaveAttribute("data-drawn", /held workshop,yard,storehouse,fort\?/);
  const built = await inked(held);
  expect(built).toBeGreaterThan(2000);
  await held.screenshot({ path: "shots/held-picture.png", timeout: SHOT });
  await page.screenshot({ path: "shots/held-dialog.png", timeout: SHOT });
  for (const tab of await ashore.getByRole("tab").all()) {
    await tab.click();
    expect(
      await ashore.evaluate((el) => el.scrollHeight > el.clientHeight + 1),
      await tab.innerText(),
    ).toBe(false);
  }

  const abroad = gameInPort();
  const there = officialName(abroad.game, abroad.port.island);
  await reopen(page, abroad.game);
  await page.keyboard.press("KeyF");
  const port = page.getByRole("dialog", { name: there });
  const picture = port.getByRole("img", { name: `${there}, a harbour` });
  await expect(picture).toHaveAttribute("data-drawn", /port/);
  // A shore and the chart's anchor, and nothing built that isn't on the chart.
  const ink = await inked(picture);
  expect(ink).toBeGreaterThan(500);
  expect(ink).toBeLessThan(built);
  await picture.screenshot({ path: "shots/port-picture.png", timeout: SHOT });
  await page.screenshot({ path: "shots/port-dialog.png", timeout: SHOT });
  expect(await port.evaluate((el) => el.scrollHeight > el.clientHeight + 1)).toBe(false);
});

/** A picture of the chart and nothing else, as far as `reach` from somewhere on it. */
async function chartShot(
  page: Page,
  name: string,
  game: Game,
  at: Vec,
  reach: number,
  zoom: number,
) {
  const { width, height } = page.viewportSize() ?? { width: 1280, height: 800 };
  const half = reach * zoom;
  const x = Math.max(0, width / 2 + (at.x - game.ship.x) * zoom - half);
  const y = Math.max(0, height / 2 + (at.y - game.ship.y) * zoom - half);
  const clip = {
    x,
    y,
    width: Math.min(width - x, half * 2),
    height: Math.min(height - y, half * 2),
  };
  await page.screenshot({ path: `shots/${name}.png`, clip, timeout: SHOT });
}

for (const [width, height] of [
  [1280, 800],
  [1024, 700],
] as const) {
  const size = `${width}x${height}`;

  test(`home on the chart and ashore at every level, at ${size}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height });
    const sizes: number[] = [];
    const dark: number[] = [];
    for (const level of LEVELS) {
      const game = homeAt(level);
      anchorByTown(game);
      await reopen(page, game);
      const hud = await page.addStyleTag({ content: ".hud { visibility: hidden !important; }" });
      await chartShot(page, `home-chart-${level}-${size}`, game, townOf(game), 230, START_ZOOM);
      for (let i = 0; i < 4; i++) await page.keyboard.press("Equal");
      await page.waitForTimeout(700);
      const close = START_ZOOM * STEP ** 4;
      await chartShot(page, `home-chart-close-${level}-${size}`, game, townOf(game), 150, close);
      await hud.evaluate((el) => (el as Element).remove());

      await page.keyboard.press("KeyF");
      const picture = dialog(page).getByTestId("picture");
      await expect(picture).toHaveAttribute("data-drawn", /beach/);
      sizes.push(await drawnOn(picture));
      dark.push(await inked(picture));
      await picture.screenshot({ path: `shots/home-picture-${level}-${size}.png`, timeout: SHOT });
      // No page of it makes the dialog scroll, with the picture across the top.
      for (const tab of await dialog(page).getByRole("tab").all()) {
        await tab.click();
        expect(await scrolls(page)).toBe(false);
      }
      await toLevels(page);
      await page.screenshot({
        path: `shots/home-dialog-${level}-${size}.png`,
        animations: "disabled",
        timeout: SHOT,
      });
      expect(await scrolls(page)).toBe(false);
      // Lower on the lower screen, where the page under it needs the room.
      const box = await picture.boundingBox();
      expect(box?.height).toBeCloseTo(height > 720 ? 120 : 80, 0);
    }
    // More stands there at each level, so there is more ink in the picture of it.
    for (let i = 1; i < dark.length; i++)
      expect(dark[i]).toBeGreaterThan((dark[i - 1] as number) * 1.04);
    expect(Math.min(...sizes)).toBeGreaterThan(0);
  });
}

test("home with its next level going up, on the chart and ashore", async ({ page }) => {
  test.setTimeout(240_000);
  for (const level of LEVELS.slice(0, -1)) {
    const game = homeAt(level, true);
    anchorByTown(game);
    await reopen(page, game);
    const hud = await page.addStyleTag({ content: ".hud { visibility: hidden !important; }" });
    for (let i = 0; i < 4; i++) await page.keyboard.press("Equal");
    await page.waitForTimeout(700);
    const close = START_ZOOM * STEP ** 4;
    await chartShot(page, `home-chart-going-${level}`, game, townOf(game), 150, close);
    await hud.evaluate((el) => (el as Element).remove());
    await page.keyboard.press("KeyF");
    const picture = dialog(page).getByTestId("picture");
    await expect(picture).toHaveAttribute("data-drawn", /\?/);
    await picture.screenshot({ path: `shots/home-picture-going-${level}.png`, timeout: SHOT });
    await toLevels(page);
    await expect(improving(page)).toContainText("Ready in");
    await page.screenshot({ path: `shots/home-dialog-going-${level}.png`, timeout: SHOT });
  }
});
