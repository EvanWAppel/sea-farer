import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { embarkInSea, obey } from "../src/sim/game";
import { takeIsland } from "../src/sim/holdings";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest } from "./test-game";

const name = "Much Obliged";
test("the inner sea picker and the first glove on a words-only sheet", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await menu.getByRole("button", { name: "Blot", exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("A knight throws down his glove.");
  await expect(dialog.getByRole("img")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("It is a nice glove.");
});

function start() {
  const sea = testSeas().find((s) => s.name === name);
  if (!sea) throw Error(name);
  const game = embarkInSea("gold leaf", sea.id);
  game.memory.introduced = true;
  game.seas[name] = { ...blankSea(), arrived: true };
  return game;
}
for (const [island, line] of [
  ["Blot", "FREE FRUNKLE"],
  ["Forty Kings", "there's a heron"],
] as const) {
  test(`${island} at double type with a portrait`, async ({ page }) => {
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    const g = start();
    const land = g.world.islands.find((i) => i.name === island);
    if (!land) throw Error(island);
    anchorBy(g, land);
    await goToTest(page, { game: () => g, keys: ["KeyC"] });
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(line);
    await expect(dialog.getByRole("img")).toHaveJSProperty("naturalWidth", 820);
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
  });
}
test("throwing the snail leaves three passes open at 200% without motion", async ({ page }) => {
  const g = start();
  anchorBy(g, claimAround(g, "High Dudgeon"));
  // The neighbour's report about Sir Guy was delivered on the way here.
  delete g.seas[name]?.facts.scene;
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  const next = dialog.getByRole("button", { name: "Go on", exact: true });
  const big = dialog.getByRole("button", { name: "THROW THE SNAIL", exact: true });
  await expect(dialog).toContainText("And what, pray, are you?");
  await next.click();
  await expect(dialog).toContainText("God Throne!");
  await next.click();
  await next.click();
  await expect(big).toHaveCSS("animation-name", "none");
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
  await big.click();
  await expect(dialog).toContainText("Then the castle stands up.");
  await next.click();
  await expect(big).toHaveCount(0);
  await next.click();
  await next.click();
  await next.click();
  await dialog.getByRole("button", { name: "Pass 1 of 3" }).click();
  await dialog.getByRole("button", { name: "Pass 2 of 3" }).click();
  await next.click();
  await expect(dialog).toContainText("All ships, if you please.");
});

test("taking the curse shows the coat at High Dudgeon", async ({ page }) => {
  const g = start();
  const castle = claimAround(g, "High Dudgeon");
  anchorBy(g, castle);
  const sea = g.seas[name];
  if (!sea) throw Error(name);
  delete sea.facts.scene;
  sea.facts.defeated = true;
  takeIsland(g, castle.id, "agreement");
  await choose(page);
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  const next = dialog.getByRole("button", { name: "Go on", exact: true });
  await next.click();
  await next.click();
  await dialog.getByRole("button", { name: "Take the curse off him" }).click();
  await expect(dialog.locator(".islander img")).toHaveAttribute("src", /much-obliged\/coat\.jpg$/);
});

test("a saved wall has words for Fig's jousting snail at double type", async ({ page }) => {
  const g = start();
  const blot = g.world.islands.find((i) => i.name === "Blot");
  const wall = g.world.islands.find((i) => i.name === "Arrears");
  const f = g.seas[name]?.facts;
  if (!blot || !wall || !f) throw Error(name);
  anchorBy(g, blot);
  const settle = { type: "respond", island: blot.id, step: 0, choice: 0 } as const;
  obey(g, settle);
  obey(g, settle);
  expect(f.fig).toBe(true);
  anchorBy(g, wall);
  f[`wall:${wall.region}`] = wall.id;
  f[`art:${wall.id}`] = 0;
  obey(g, { type: "conversation", scene: "inspect" });
  expect(g.memory.active?.scene).toBe("inspect");
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => g });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("The snail, jousting. It is winning.");
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
});
