import { expect, test } from "@playwright/test";
import { TITLE } from "../src/content/text";
import { link, linksFor } from "../src/sim/network";
import { islandById } from "../src/sim/world";
import { anchorBy } from "../test/helpers/game";
import { shipping } from "../test/helpers/shipping";
import { open } from "./open";

test("a trade boat asks once, suggests the nearest port and shares the stock", async ({ page }) => {
  const { game, a, b } = shipping();
  link(game, a.island, game.home);
  game.claimedSkiffs = [a.island, b.island];
  const [near] = linksFor(game, b.island);
  if (!near) throw Error("Missing trading port");
  await open(page, game);
  const prompt = page.getByTestId("trade-boat");
  await expect(prompt).toContainText(islandById(game.world, b.island).name);
  const choices = prompt.getByRole("combobox");
  await expect(choices).toHaveValue(String(near.island));
  await expect(choices.locator("option")).toHaveCount(2);
  await expect(choices.locator("option").first()).toContainText("miles");
  await prompt.getByRole("button", { name: "Link" }).click();
  await expect(prompt).toBeHidden();
  await page.reload();
  await page.getByRole("button", { name: TITLE.resume }).click();
  await expect(page.getByTestId("empire")).toBeVisible();
  await expect(prompt).toBeHidden();
});

test("the trade boat's port picker takes a mouse click among the notices", async ({ page }) => {
  const { game, a, b } = shipping();
  link(game, a.island, game.home);
  game.claimedSkiffs = [a.island, b.island];
  await open(page, game);
  await page.getByTestId("trade-boat").getByRole("combobox").click({ trial: true });
});

test("change a link and pay for a workshop from another island", async ({ page }) => {
  const { game, a, b } = shipping();
  link(game, a.island, game.home);
  link(game, b.island, game.home);
  anchorBy(game, islandById(game.world, a.island));
  await open(page, game);
  await page.keyboard.press("KeyT");
  const panel = page.getByRole("dialog", { name: "Your islands" });
  const name = islandById(game.world, b.island).name;
  await panel.getByTestId("island").filter({ hasText: name }).click();
  await panel.getByLabel("Trade with").selectOption(String(a.island));
  await panel.getByRole("button", { name: "Change link" }).click();
  await expect(panel).toContainText("Shared stock");
  await panel.getByText("Improvements", { exact: true }).click();
  await panel.getByTestId("building-workshop").getByRole("button").click();
  await expect(panel.getByTestId("building-workshop").getByRole("button")).toHaveCount(0);
});

test("losing the middle island asks the far boat for a new link", async ({ page }) => {
  const { game, a, b } = shipping();
  link(game, a.island, game.home);
  link(game, b.island, a.island);
  const middle = islandById(game.world, a.island);
  anchorBy(game, middle);
  await open(page, game);
  await page.keyboard.press("KeyF");
  const ashore = page.getByRole("dialog", { name: middle.name });
  await ashore.getByRole("button", { name: "Let this island go" }).click();
  await ashore.getByRole("button", { name: "Let it go for good" }).click();
  const boat = page.getByTestId("trade-boat");
  await expect(boat).toContainText(islandById(game.world, b.island).name);
  await expect(boat.locator("option")).toHaveCount(1);
  await expect(boat.getByRole("combobox")).toHaveValue(String(game.home));
  await boat.getByRole("button", { name: "Link" }).click();
  await expect(boat).toBeHidden();
});
