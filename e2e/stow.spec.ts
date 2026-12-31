import { expect, type Page, test } from "@playwright/test";
import { NOTICE, SITE, STOW_BARS } from "../src/content/text";
import { newGame } from "../src/sim/game";
import { anchorAt, homeSite } from "../test/helpers/game";
import { gameAtHolding } from "../test/helpers/holdings";
import { open, showFlagship } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const button = (page: Page) => page.getByRole("button", { name: SITE.stow });
const said = (page: Page) => page.getByRole("status");

test("one key stores the hold from the deck at home, and keeps the food", async ({ page }) => {
  const game = newGame("Brim Major");
  Object.assign(game.ship.hold, { ore: 2, timber: 4, provisions: 9 });
  await open(page, game);
  await expect(button(page)).toHaveAttribute("aria-disabled", "false");
  await page.screenshot({ path: "shots/stow-before.png" });
  await page.keyboard.press("KeyQ");
  await expect(said(page)).toContainText(NOTICE.stowed("4 timber and 2 ore", ""));
  await showFlagship(page);
  await expect(page.getByTestId("hold-ore")).toHaveCount(0);
  await expect(page.getByTestId("provisions-hold")).toBeVisible();
  await expect(page.getByTestId("hold-provisions")).toHaveCount(0);
  await expect(button(page)).toHaveAttribute("aria-disabled", "true");
  await page.screenshot({ path: "shots/stow-after.png" });
  await page.keyboard.press("KeyQ");
  await expect(said(page)).toContainText(STOW_BARS.stow.short);
});

test("an island of yours takes the hold with or without a storehouse", async ({ page }) => {
  const { game, holding } = gameAtHolding();
  game.ship.hold.ore = 3;
  await open(page, game);
  await expect(button(page)).toBeVisible();
  await page.keyboard.press("KeyQ");
  await expect(said(page)).toContainText(NOTICE.stowed("3 ore", ""));
  game.ship.anchored = false;
  await open(page, game);
  await expect(button(page)).toHaveCount(0);
  await page.keyboard.press("KeyQ");
  await expect(said(page)).toContainText(STOW_BARS.stow["not-in-port"]);
  game.ship.anchored = true;
  holding.buildings = ["storehouse"];
  await open(page, game);
  await button(page).click();
  await expect(said(page)).toContainText(NOTICE.stowed("3 ore", ""));
  await page.screenshot({ path: "shots/stow-island.png" });
});

test("the key can be moved, and the button shows where to", async ({ page }) => {
  await page.addInitScript(() => {
    const sea = { KeyQ: "KeyX", KeyX: "KeyQ" };
    localStorage.setItem("sea-farer:settings", JSON.stringify({ keys: { sea, fight: {} } }));
  });
  const game = newGame("Brim Major");
  game.ship.hold.ore = 2;
  await open(page, game);
  await expect(button(page)).toContainText("(X)");
  await page.keyboard.press("KeyQ");
  await showFlagship(page);
  await expect(page.getByTestId("hold-ore")).toBeVisible();
  await page.keyboard.press("KeyX");
  await expect(said(page)).toContainText(NOTICE.stowed("2 ore", ""));
});

test("it is there beside one of home's own sites too, with the site", async ({ page }) => {
  const game = newGame("Brim Major");
  anchorAt(game, homeSite(game, "timber"));
  game.ship.hold.timber = 6;
  await open(page, game);
  await expect(page.getByTestId("site")).toBeVisible();
  // With a second button on it, the card is no wider than its place.
  const spare = () => page.locator(".here").evaluate((el) => el.clientWidth - el.scrollWidth);
  expect(await spare()).toBe(0);
  await page.screenshot({ path: "shots/stow-site.png" });
  await button(page).click();
  await expect(said(page)).toContainText(NOTICE.stowed("6 timber", ""));
});

test("the card beside an island of yours has room for the button, worked or not", async ({
  page,
}) => {
  const { game, island } = gameAtHolding({ buildings: ["storehouse"] });
  const site = game.world.sites.find((s) => s.island === island.id);
  if (!site) throw new Error("nothing to gather there");
  site.known = true;
  anchorAt(game, site);
  game.ship.hold.ore = 6;
  for (const width of [1280, 1024, 700]) {
    await page.setViewportSize({ width, height: 760 });
    await open(page, game);
    await expect(button(page)).toBeVisible();
    const here = page.locator(".here");
    expect(await here.evaluate((el) => el.clientWidth - el.scrollWidth)).toBe(0);
    await page.screenshot({ path: `shots/stow-island-site-${width}.png` });
  }
});
