import { expect, test } from "@playwright/test";
import { CLAIM } from "../src/content/holdings";
import { VIEW } from "../src/content/view";
import { embark } from "../src/sim/game";
import { anchorClear } from "../test/helpers/game";
import { commission } from "../test/helpers/routes";
import { open } from "./open";

function visit(name: string) {
  const game = embark("contacts");
  game.player = "Nell Gull";
  const island = game.world.islands.find((i) => i.name === name);
  if (!island || !anchorClear(game, island)) throw Error(`Missing berth at ${name}`);
  island.seen = true;
  return game;
}

test("Herschel only hands over responsibility after a paid and confirmed claim", async ({
  page,
}) => {
  const game = visit("Lignite Mountain");
  Object.assign(game.stores, CLAIM.outpost);
  game.ship.hands = 4;
  await open(page, game);
  await expect(page.getByText("Herschel", { exact: true })).toHaveCount(0);
  await page.keyboard.press("KeyC");
  const panel = page.getByRole("dialog", { name: "Claiming Lignite Mountain" });
  await expect(panel).toContainText(
    "Don't you dare light a match around here. The coal dust will go up, and we'll all be blown to hell. Now, what is it that you want here?",
  );
  await panel
    .getByRole("img", { name: /Herschel/ })
    .evaluate((img: HTMLImageElement) => img.decode());
  await page.screenshot({ path: "shots/herschel.png" });
  const found = panel.getByRole("button", { name: /^Found an outpost/ });
  await found.click();
  await panel.getByRole("button", { name: "Go back" }).click();
  await expect(panel).not.toContainText("Thank God");
  await found.click();
  await panel.getByRole("button", { name: "Confirm claim" }).click();
  await expect(panel).toContainText(
    "Thank God, now somebody else is responsible for all of these lives.",
  );
  await page.screenshot({ path: "shots/herschel-claimed.png" });
  await panel.getByRole("button", { name: "Back aboard" }).click();
  await expect(page.getByTestId("empire")).toContainText("1 island");
  const boat = page.getByTestId("trade-boat");
  await expect(boat).toContainText("Lignite Mountain");
  await expect(boat.locator("option")).toHaveCount(1);
  await expect(boat.locator("option")).toContainText("Arcadia");
  await boat.getByRole("button", { name: "Link" }).click();
  await expect(boat).toBeHidden();
  await page.keyboard.press("KeyF");
  await expect(page.getByRole("dialog", { name: "Lignite Mountain" })).toBeVisible();
});

test("Herschel won't accept an unpaid claim", async ({ page }) => {
  const game = visit("Lignite Mountain");
  game.stores.planks = game.ship.hold.planks = 0;
  await open(page, game);
  await page.keyboard.press("KeyC");
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("Herschel");
  await expect(panel.getByRole("button", { name: /^Found an outpost/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await expect(panel.getByText("Confirm claim")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("empire")).toBeHidden();
});

test("Beth welcomes the player ashore and keeps the claim conversation separate", async ({
  page,
}) => {
  const game = visit("Birch Landing");
  await open(page, game);
  await page.keyboard.press("KeyF");
  await expect(page.getByRole("dialog")).toBeVisible();
  const welcome = page.getByTestId("welcome");
  await expect(welcome.getByRole("img", { name: /Beth/ })).toBeVisible();
  await expect(welcome).toContainText("If you see any logs");
  await expect(page.getByTestId("claim-agreement")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyC");
  const panel = page.getByRole("dialog", { name: "Claiming Birch Landing" });
  await expect(panel).toContainText(
    "Well, we've been doing just fine without you, so what are you bringing to us to try to convince us that you're worth anything?",
  );
  await panel.getByRole("img", { name: /Beth/ }).evaluate((img: HTMLImageElement) => img.decode());
  await expect(panel.getByTestId("claim-agreement")).toBeVisible();
  await expect(panel.getByTestId("claim-force")).toBeVisible();
  await page.screenshot({ path: "shots/beth.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await panel.evaluate((p) => p.scrollWidth - p.clientWidth)).toBe(0);
});

test("a sighted harbour offers a course but withholds trade and stores before the first anchorage", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const game = visit("Birch Landing");
  const island = game.world.islands.find((i) => i.name === "Birch Landing");
  if (!island) throw Error("Missing port");
  game.ship.anchored = false;
  commission(game, game.home);
  await open(page, game);
  await page.getByTestId("pause").click();
  await page.mouse.click(
    640 + (island.x - game.ship.x) * VIEW.zoom.start,
    450 + (island.y - game.ship.y) * VIEW.zoom.start,
  );
  const panel = page.locator("dialog.chart-port");
  await expect(panel).toContainText("Anchor one of your ships here");
  await expect(panel.getByRole("button", { name: /^Send / })).toBeVisible();
  await expect(panel.getByRole("table")).toHaveCount(0);
  await expect(panel.getByText("Assign trade route")).toHaveCount(0);
  await expect(panel.getByText("Island stores")).toHaveCount(0);
  await expect(panel.getByText("Claim options")).toHaveCount(0);
  const assign = panel.getByRole("button", { name: "Assign trade route" });
  await expect(assign).toHaveCount(0);
  await panel.getByRole("button", { name: "Back to chart" }).click();
  await page.keyboard.press("KeyE");
  await page.mouse.click(
    640 + (island.x - game.ship.x) * VIEW.zoom.start,
    450 + (island.y - game.ship.y) * VIEW.zoom.start,
  );
  await expect(panel.getByRole("table")).toBeVisible();
  await expect(assign).toBeVisible();
  await expect(panel.getByText("Island stores")).toHaveCount(0);
  await panel.getByRole("button", { name: "Claim options" }).click();
  await expect(page.getByRole("dialog", { name: "Claiming Birch Landing" })).toContainText("Beth");
});
