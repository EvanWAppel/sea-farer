import { expect, test } from "@playwright/test";
import { xpFor } from "../src/sim/experience";
import { embark, type Game } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { remember } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { choose, goToTest, TEST } from "./test-game";

function visit(g: Game, name: string) {
  const island = g.world.islands.find((i) => i.name === name);
  const region = island && g.world.regions[island.region];
  if (!island || !region) throw Error(name);
  g.region = island.region;
  anchorBy(g, island);
  remember(g, { sea: region.name }).arrived = true;
}

for (const [name, line] of [
  ["Dud", "my fins"],
  ["Late", "Thirty-one people"],
] as const)
  test(`Marguerite's bottle travels from Proof to ${name} through a save`, async ({ page }) => {
    const g = embark("one good bottle", "sail", true);
    g.memory.introduced = true;
    g.firstDrive = false;
    visit(g, "Proof");
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => g, keys: ["KeyC"] });
    const panel = page.getByRole("dialog");
    const pick = (name: string) => panel.getByRole("button", { name, exact: true });
    const go = pick("Go on");
    const answer = async (name: string) => {
      const choice = pick(name);
      // They say their piece first, a turn at a time.
      await expect(async () => {
        if (await go.isVisible()) await go.click({ timeout: 500 });
        await expect(choice).toBeVisible({ timeout: 200 });
      }).toPass();
      await choice.click();
    };
    await answer("Let Bernard taste it");
    await answer("Thank you for the rum");
    await expect(panel).toContainText("don't spit");
    await go.click();
    await expect(pick("Thank you for the rum")).toHaveCount(0);
    const saved = () =>
      page.evaluate((k) => localStorage.getItem(k) ?? "", TEST).then((s) => parseSave(s, true));
    const h = await saved();
    expect(h.seas["Mai Tai Town"]?.facts.bottle).toBe(true);
    visit(h, name);
    h.xp = xpFor(5); // or the landing brings up a level, and its page with it
    await goToTest(page, { game: () => h, keys: ["KeyC"] });
    await answer("Open Marguerite’s bottle");
    await expect(panel).toContainText(line);
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await go.click();
    expect((await saved()).seas["Mai Tai Town"]?.facts.bottle).toBeUndefined();
    if (name === "Late") await expect(pick("Let him say a few words")).toBeVisible();
  });
