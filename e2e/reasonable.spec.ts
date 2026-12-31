import { expect, test } from "@playwright/test";
import { VIEW } from "../src/content/view";
import { embark } from "../src/sim/game";
import { islandById } from "../src/sim/world";
import { open, showFlagship } from "./open";

test("the compass shows speed in knots and a gauge that responds under way", async ({ page }) => {
  await open(page, embark("Sounding"));
  const helm = page.locator(".helm");
  await expect(helm.getByTestId("speed")).toHaveText("0.0");
  const gauge = helm.locator(".speed .filled");
  await expect(gauge).toHaveCSS("width", "0px", { timeout: 2000 });
  await page.keyboard.press("KeyW");
  await expect.poll(async () => (await gauge.boundingBox())?.width ?? 0).toBeGreaterThan(0);
});

test("home's card shows stores and clears as the pointer leaves", async ({ page }) => {
  const game = embark("Sounding");
  game.stores.timber = 17;
  const home = islandById(game.world, game.home);
  await open(page, game);
  const size = page.viewportSize();
  if (!size) throw Error("Missing viewport");
  const target = {
    x: size.width / 2 + (home.x - game.ship.x) * VIEW.zoom.start,
    y: size.height / 2 + (home.y - game.ship.y) * VIEW.zoom.start,
  };
  await expect
    .poll(() => page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, target))
    .toBe("CANVAS");
  await page.mouse.move(
    size.width / 2 + (home.x - game.ship.x) * VIEW.zoom.start,
    size.height / 2 + (home.y - game.ship.y) * VIEW.zoom.start,
  );
  const card = page.getByRole("tooltip");
  await expect(card).toContainText(home.name, { timeout: 2000 });
  await expect(card).toContainText("Timber");
  await expect(card).toContainText("17");
  await page.keyboard.press("Space");
  await page.mouse.move(
    size.width / 2 + (home.x - game.ship.x) * VIEW.zoom.start + 40,
    size.height / 2 + (home.y - game.ship.y) * VIEW.zoom.start,
  );
  await expect(card).toContainText("17");
  await page.mouse.move(0, 0);
  await expect(card).toHaveCount(0);
});

test("buy a warehouse and a working timber collector from home's stores", async ({ page }) => {
  const game = embark("Docks");
  game.coin = 150;
  game.stores.timber = 45;
  await open(page, game);
  await page.keyboard.press("KeyF");
  await page.getByRole("tab", { name: "Workshop" }).click();
  const stores = page.locator(".industry");
  await stores.locator("summary").click();
  await expect(stores).toContainText("90 of each");
  await expect(stores).toContainText("Build a collector");
  await expect(page.getByTestId("stores-timber").locator(".filled")).toHaveAttribute(
    "style",
    /50%/,
  );
  await stores.getByRole("button", { name: /Buy warehouse/ }).click();
  await expect(stores).toContainText("150 of each");
  await stores.getByRole("button", { name: /Collect Timber/ }).click();
  await expect(stores).toContainText("Timber · up to 4 a day");
});

test("collect salvage once from a fresh wreck at anchor", async ({ page }) => {
  const game = embark("Storm");
  const { x, y } = game.ship;
  game.wrecks.push({ id: game.nextBoat++, x, y, name: "Drift", until: 10000, salvage: 3 });
  await open(page, game);
  const button = page.getByRole("button", { name: "Take salvage (3)" });
  await button.click();
  await expect(button).toHaveCount(0);
  await showFlagship(page);
  await expect(page.getByTestId("hold-salvage")).toContainText("3");
});

test("the chart key explains which shelf the gauge shows and identifies fresh wrecks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, embark("Key"));
  await page.keyboard.press("KeyM");
  const key = page.locator(".legend");
  await expect(key).toContainText("Fullest shelf");
  await expect(key).toContainText("Fresh wreck");
  await expect(key.locator("li").last()).toBeInViewport({ ratio: 1 });
  expect(await key.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
  const level = page.getByTestId("player-level");
  await expect(level).toContainText("Level 1");
  expect(
    await level.evaluate((el) => {
      const card = el.parentElement?.getBoundingClientRect();
      const words = el.firstElementChild?.getBoundingClientRect();
      return (
        card &&
        words &&
        card.left <= words.left &&
        words.right <= card.right &&
        el.scrollWidth <= el.clientWidth
      );
    }),
  ).toBe(true);
});
