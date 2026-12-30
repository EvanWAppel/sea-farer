import { expect, test } from "@playwright/test";
import { islandById } from "../src/sim/world";
import { command } from "../test/helpers/captains";
import { shipping } from "../test/helpers/shipping";
import { open } from "./open";

test("Assign route sits beside Change and Sell and lists all ships, calls and stores", async ({
  page,
}) => {
  const { game, a, b } = shipping();
  const other = command(
    game,
    {},
    { order: { kind: "supply", from: game.home, to: a.island }, island: a.island },
  );
  b.stores.ore = 13;
  await open(page, game);
  await page.keyboard.press("KeyF");
  await page.getByTestId("picked").getByRole("button", { name: "Assign route" }).click();
  const desk = page.getByRole("dialog", { name: "Shipping routes" });
  await expect(desk).toContainText(game.called);
  await expect(desk).toContainText(other.called);
  await expect(desk).toContainText("Tea Clipper");
  await expect(desk).toContainText(islandById(game.world, a.island).name);
  await expect(desk).toContainText(islandById(game.world, b.island).name);
  await expect(desk).toContainText("13");
});

test("dispatch a spare ship, then start a workshop goal while its loop waits", async ({ page }) => {
  const { game, a, b } = shipping();
  a.stores.planks = 3;
  await open(page, game);
  await page.keyboard.press("KeyF");
  await page.getByTestId("picked").getByRole("button", { name: "Assign route" }).click();
  const desk = page.getByRole("dialog", { name: "Shipping routes" });
  await expect(desk).toContainText("coin a day");
  await desk.getByLabel("Route type").selectOption("repeat");
  await desk.getByLabel("Delivery amount").fill("4");
  await desk.getByLabel("Pick up").selectOption("ore");
  await desk.getByLabel("Return amount").fill("2");
  await desk.getByRole("button", { name: "Add stop" }).click();
  await expect(desk.getByLabel("Port of call").nth(1)).toHaveValue(String(b.island));
  await desk.getByLabel("Delivery rule").nth(1).selectOption("target");
  await desk.getByRole("button", { name: "Hire and assign" }).click();
  await expect(desk).toContainText("Route assigned");
  await expect(desk.getByRole("button", { name: "Cancel route" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(desk).toHaveCount(0);
  await page.getByRole("button", { name: "Shipping routes" }).click();
  await desk.getByLabel("Route type").selectOption("workshop");
  await expect(desk).toContainText("5 planks");
  await expect(desk).toContainText("4 metal");
  await desk.getByRole("button", { name: "Assign route" }).click();
  await expect(desk).toContainText("Resumes after construction");
  await page.screenshot({ path: "shots/shipping-workshop.png", animations: "disabled" });
  await page.setViewportSize({ width: 640, height: 480 });
  expect(await desk.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await desk.getByRole("button", { name: "Cancel route" }).click();
  await expect(desk.getByRole("button", { name: "Cancel route" })).toHaveCount(0);
});

test("set a different loading port and remove a stop without losing the other stop", async ({
  page,
}) => {
  const { game, a, b } = shipping();
  await open(page, game);
  await page.keyboard.press("KeyF");
  await page.getByTestId("picked").getByRole("button", { name: "Assign route" }).click();
  const desk = page.getByRole("dialog", { name: "Shipping routes" });
  await desk.getByLabel("Route type").selectOption("repeat");
  await desk.getByLabel("Load at").selectOption(String(a.island));
  await desk.getByRole("button", { name: "Add stop" }).click();
  await expect(desk.getByLabel("Port of call").nth(1)).toHaveValue(String(b.island));
  await desk.getByRole("button", { name: "Move earlier" }).click();
  await expect(desk.getByLabel("Port of call").first()).toHaveValue(String(b.island));
  await desk.getByRole("button", { name: "Move earlier" }).click();
  await desk.getByRole("button", { name: "Remove stop" }).first().click();
  await expect(desk.getByLabel("Port of call")).toHaveValue(String(b.island));
  await page.screenshot({ path: "shots/shipping-routes.png", animations: "disabled" });
});
