import { expect, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { thePlanet } from "../src/sim/frozen";
import { embarkInSea, obey } from "../src/sim/game";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { seasoned } from "../test/helpers/queue";
import { choose, claimAround, goToTest } from "./test-game";

const name = "Finders Keepers";
test("the inner sea picker and the cook on the first quay at 200%", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await menu.getByRole("button", { name: "Blink", exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("left ear");
  await expect(panel.getByRole("img")).toHaveCount(0);
  const next = panel.getByRole("button", { name: "Go on" });
  await next.click();
  await next.click();
  await expect(panel).toContainText("price tag");
  expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
});
test("everybody looks once, then the Company's own rule stops it", async ({ page }) => {
  const sea = thePlanet().world.regions.find((r) => r.name === name);
  if (!sea) throw Error(name);
  const game = seasoned(embarkInSea("string", sea.id));
  game.memory.introduced = true;
  game.seas[name] = { ...blankSea(), arrived: true };
  anchorBy(game, claimAround(game, "Going Concern"));
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const button = (name: string) => panel.getByRole("button", { name, exact: true });
  const big = button("WHAT'S THAT BEHIND YOU?");
  await expect(panel).toContainText("You have eight islands");
  await expect(panel.getByRole("img")).toHaveAttribute(
    "src",
    /contacts\/finders-keepers\/receiver\.jpg$/,
  );
  await expect(big).toHaveCSS("animation-name", "none");
  expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
  await big.click();
  await expect(panel).toContainText("Everybody looks anyway");
  await button("Go on").click();
  await expect(big).toHaveCount(0);
  for (const action of [
    "Run",
    "Go on",
    "Outrun the escort",
    "Pull alongside",
    "Ram Going Concern",
    "Go on",
    "Go on",
    "Go on",
    "Unattended",
    "Go on",
    "Tell her",
  ])
    await button(action).click();
  await expect(panel).toContainText("I got you a bun.");
  await expect(panel.getByRole("img")).toHaveAttribute(
    "src",
    /outcomes\/finders-keepers\/bun\.jpg$/,
  );
});

test("the Receiver keeps the chase open after Dry is given up", async ({ page }) => {
  const sea = thePlanet().world.regions.find((r) => r.name === name);
  if (!sea) throw Error(name);
  const game = seasoned(embarkInSea("seven", sea.id));
  game.memory.introduced = true;
  game.seas[name] = { ...blankSea(), arrived: true };
  anchorBy(game, claimAround(game, "Going Concern"));
  const dry = game.world.islands.find((i) => i.name === "Dry");
  if (!dry) throw Error("Dry");
  obey(game, { type: "abandon", island: dry.id });
  await choose(page, { motion: "less" });
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("You have been declared abandoned.");
  await expect(panel).not.toContainText("You have eight islands");
  await expect(panel.getByRole("button", { name: "Run", exact: true })).toBeVisible();
});
