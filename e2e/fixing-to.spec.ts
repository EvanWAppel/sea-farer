import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { TEST_WORDS } from "../src/content/test-games";
import { embarkInSea } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest, TEST } from "./test-game";

const name = "Fixing To";
function start() {
  const entry = testSeas().find((s) => s.name === name);
  if (!entry) throw Error(name);
  const g = embarkInSea("porches", entry.id);
  g.memory.introduced = true;
  return g;
}
test("the picker offers a frigate in Fixing To after the rim", async ({ page }) => {
  await choose(page, { motion: "less", text: 200 });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page
    .locator(".test-seas")
    .getByRole("button", { name: /Fixing To/ })
    .click();
  await expect(page.getByTestId("status")).toBeAttached();
  await expect.poll(() => page.evaluate((key) => !!localStorage.getItem(key), TEST)).toBe(true);
  const g = parseSave(await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST), true);
  expect(g.world.regions[g.region]?.name).toBe(name);
  expect(g.ship.kind).toBe("frigate");
});

test("sit down on Theirs, then resume Emmett's story at 200%", async ({ page }) => {
  const g = start();
  const island = g.world.islands.find((i) => i.name === "Theirs");
  if (!island) throw Error();
  anchorBy(g, island);
  await choose(page, { motion: "less", text: 200 });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const pilot = page.getByRole("dialog", { name: "Hod" });
  await expect(pilot).toContainText(
    "They'll tell you how I should've come in. Say thank you. It's quicker.",
  );
  await pilot.getByRole("button", { name: "Go on" }).click();
  const panel = page.getByRole("dialog", { name: "Purl Tansy" });
  const next = panel.getByRole("button", { name: "Go on" });
  await next.click();
  await expect(panel).toContainText("enemy");
  await next.click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyC");
  const claim = page.getByRole("dialog");
  await expect(claim.locator("img")).toHaveCount(0);
  await claim.getByRole("button", { name: "Sit down", exact: true }).click();
  await expect(claim).toContainText("Emmett's chair");
  await claim.getByRole("button", { name: "Go on" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Carry on the test game/ }).click();
  await expect(claim).toContainText("nine days");
  expect(await claim.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test("read Harlan his page, drill once and still choose the ordinary fourth answer", async ({
  page,
}) => {
  const g = start();
  anchorBy(g, claimAround(g, "Ours"));
  const m = g.seas[name];
  if (!m) throw Error(name);
  m.facts.Ours = true;
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const next = panel.getByRole("button", { name: "Go on" });
  const button = panel.getByRole("button", { name: "HOLD MY DRINK" });
  await panel.getByRole("button", { name: "Read Harlan his page" }).click();
  await expect(button).toHaveCount(0);
  for (let n = 0; n < 7; n++) await next.click();
  await panel.getByRole("button", { name: /How often was it the best one/ }).click();
  await expect(button).toHaveCSS("animation-name", "none");
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await button.click();
  await expect(panel).toContainText("standing ovation");
  await next.click();
  await expect(button).toHaveCount(0);
  await panel.getByRole("button", { name: "I don't know.", exact: true }).click();
  await expect(panel).toContainText("Well, hell. Me neither.");
  await next.click();
  await expect(panel.getByRole("button", { name: "Ask Harlan" })).toBeVisible();
});
