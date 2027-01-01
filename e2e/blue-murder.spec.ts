import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { TEST_WORDS } from "../src/content/test-games";
import { embarkInSea } from "../src/sim/game";
import { takeIsland } from "../src/sim/holdings";
import { parseSave } from "../src/sim/save";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest, TEST } from "./test-game";

const sea = "Blue Murder";
function start(island: string) {
  const region = testSeas().find((s) => s.name === sea);
  if (!region) throw Error(sea);
  const g = embarkInSea("tide", region.id);
  g.memory.introduced = true;
  const here = g.world.islands.find((i) => i.name === island);
  if (!here) throw Error(island);
  anchorBy(g, here);
  return g;
}
test("begin five seas widdershins on the hide chart", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page
    .locator(".test-seas")
    .getByRole("button", { name: /Blue Murder/ })
    .click();
  await expect(page.getByTestId("status")).toBeAttached();
  await expect(page.locator("canvas").first()).toBeVisible();
  const g = parseSave(await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST), true);
  expect(g.world.regions[g.region]?.name).toBe(sea);
});
test("the first charge keeps its place and Skathe's portrait across reload at 200%", async ({
  page,
}) => {
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => start("Upstanding"), keys: ["KeyF"] });
  const panel = page.getByRole("dialog");
  const next = panel.getByRole("button", { name: "Go on", exact: true });
  await expect(panel).toContainText("They are blue.");
  await expect(panel).toHaveAccessibleName("The army");
  const queen = panel.getByRole("img", { name: /Skathe/ });
  await expect(queen).toHaveAttribute("src", /\/contacts\/blue-murder\/skathe\.jpg$/);
  await expect(queen).toHaveJSProperty("naturalWidth", 820);
  await next.click();
  await page.reload();
  await page.getByRole("button", { name: new RegExp(TEST_WORDS.resume) }).click();
  await expect(panel).toContainText("They go round you.");
  await expect(queen).toBeVisible();
  expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
  for (let turn = 0; turn < 4; turn++) await next.click();
  await expect(panel).toContainText("Whose side are we on?");
});
test("Ebba speaks for Highwater after the crabs while Skathe sleeps", async ({ page }) => {
  const g = start("Highwater");
  const fort = claimAround(g, "Highwater");
  const conflict = g.claims.conflicts.find((c) => c.island === fort.id);
  if (!conflict) throw Error("missing Highwater conflict");
  conflict.result = "beaten";
  takeIsland(g, fort.id, "agreement");
  g.seas[sea] = {
    ...blankSea(),
    arrived: true,
    pressed: true,
    seen: true,
    settled: g.tick,
    facts: { end: "beaten", blessing: true },
  };
  g.deep.order.push(sea);
  await choose(page);
  await goToTest(page, { game: () => g, keys: ["KeyF"] });
  const panel = page.getByRole("dialog", { name: "Ebba" });
  await expect(panel).toContainText("both feet");
  const ebba = panel.getByRole("img", { name: /Ebba/ });
  await expect(ebba).toHaveAttribute("src", /\/contacts\/blue-murder\/ebba\.jpg$/);
  await expect(ebba).toHaveJSProperty("naturalWidth", 820);
});
for (const press of [true, false])
  test(`Skathe's postcard and one flashing choice, pressed ${press}`, async ({ page }) => {
    const g = start("Highwater");
    g.seas[sea] = { ...blankSea(), arrived: true };
    claimAround(g, "Highwater");
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => g, keys: ["KeyC"] });
    const panel = page.getByRole("dialog");
    const next = panel.getByRole("button", { name: "Go on", exact: true });
    const button = panel.getByRole("button", { name: "YOU AND WHOSE ARMY?", exact: true });
    await next.click();
    await next.click();
    await expect(panel).toContainText("WISH YOU WERE HERE");
    const queen = panel.getByRole("img", { name: /Skathe/ });
    await expect(queen).toHaveAttribute("src", /\/contacts\/blue-murder\/skathe\.jpg$/);
    await expect(queen).toHaveJSProperty("naturalWidth", 820);
    await next.click();
    await expect(button).toHaveCSS("animation-name", "none");
    expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
    if (press) {
      await button.click();
      await expect(panel).toContainText("clicking");
      await expect(panel.getByRole("img", { name: /crabs/ })).toHaveAttribute(
        "src",
        /\/outcomes\/blue-murder\/crabs\.jpg$/,
      );
      await next.click();
    } else {
      await page.keyboard.press("Escape");
      await page.keyboard.press("KeyC");
    }
    await expect(panel).toContainText("my own druids");
    for (let turn = 0; turn < 3; turn++) await next.click();
    await expect(button).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Fight Skathe" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Explain a holiday" })).toHaveCount(0);
  });
