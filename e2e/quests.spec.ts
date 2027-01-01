import { expect, test } from "@playwright/test";
import { embark } from "../src/sim/game";
import { takeIsland } from "../src/sim/holdings";
import { anchorBy, anchorHome } from "../test/helpers/game";
import { open } from "./open";

const at = (name: string, done: boolean) => {
  const game = embark("cork");
  const land = game.world.islands.find((i) => i.name === name);
  if (!land) throw Error(name);
  if (done) {
    game.claims.problems.push({ island: land.id, step: null, since: 0, claimed: true });
    takeIsland(game, land.id, "agreement");
  }
  anchorBy(game, land);
  return game;
};

for (const [done, says] of [
  [false, "Something to do"],
  [true, "All done"],
] as const)
  test(`the card of an island says ${says}`, async ({ page }) => {
    await open(page, at("Birch Landing", done));
    await expect(
      page.getByRole("region", { name: "Birch Landing" }).getByRole("img", { name: says }),
    ).toBeVisible();
  });

for (const [width, height] of [
  [1489, 810],
  [1280, 800],
] as const)
  test(`the key and the fleet's numbers fit on the chart at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const game = embark("cork");
    anchorHome(game);
    await open(page, game);
    await page.mouse.move(760, 400);
    for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 240);
    const key = page.locator(".legend");
    await expect(key.locator(".quests")).toHaveText(/Something to do\s*All done/);
    await expect(key).not.toHaveAttribute("data-scrolls");
    await expect(page.locator(".low .flotilla-readings b").first()).toBeInViewport({ ratio: 1 });
  });

test("a phone's width keeps every number on the fleet card", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const game = embark("cork");
  anchorHome(game);
  await open(page, game);
  await page.keyboard.press("KeyM");
  const list = page.locator(".low .flotilla ol");
  await expect(list).toBeAttached();
  // Headless, the whole disc takes a third of a second to draw.
  await expect
    .poll(() => list.evaluate((el) => el.scrollWidth - el.clientWidth), { timeout: 9000 })
    .toBeLessThan(2);
});
