import { expect, test } from "@playwright/test";
import { BLOCKADE } from "../src/content/breaking-in";
import { LEGEND } from "../src/content/power-words";
import { givePassage } from "../src/sim/deep-passage";
import { embark, newGame, obey, step } from "../src/sim/game";
import { missingSeas } from "../src/sim/inner";
import { syncRoster } from "../src/sim/roster";
import { parseSave } from "../src/sim/save";
import { approach } from "../test/helpers/breaking-in";
import { clearTheSky } from "../test/helpers/game";
import { choose, goToTest, TEST } from "./test-game";

test("skip the launch and check the deep seas left on the chart", async ({ page }) => {
  await choose(page, { motion: "less" });
  const g = embark("launch", "sail", true);
  g.memory.introduced = true;
  g.player = "Nell";
  givePassage(g);
  g.inner.sellers.push("Temmet", "Batu");
  g.jobs.push({ hull: "leviathan", called: "Saturday", ticks: 1 });
  step(g, []);
  await goToTest(page, { game: () => g });
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("Saturday");
  await expect(panel).toContainText("That's never going to float.");
  await panel.getByRole("button", { name: "Skip" }).click();
  await expect
    .poll(async () => {
      const save = await page.evaluate((key) => localStorage.getItem(key), TEST);
      return save && parseSave(save, true).inner.launched;
    })
    .toBe(true);
  await page.keyboard.press("KeyM");
  await expect(page.getByRole("region", { name: LEGEND.title })).toContainText(
    BLOCKADE.missing(missingSeas(g)),
  );
});

test("resume after spoils and take the ship through under full power", async ({ page }) => {
  await choose(page, { motion: "less" });
  const g = clearTheSky(newGame("entry", "sail", true));
  givePassage(g);
  g.player = "Nell";
  g.memory.introduced = true;
  Object.assign(g.ship, { kind: "leviathan", hands: 30, gear: ["guns", "muskets"] });
  syncRoster(g);
  const side = g.world.regions.find((r) => r.ring === "inner");
  if (!side) throw Error("missing inner sea");
  approach(g, side);
  if (!g.battle) throw Error("missing guard");
  for (const f of g.battle.fighters) if (f.side === "them") f.out = "struck";
  obey(g, { type: "battle", act: { do: "brace" } });
  obey(g, { type: "spoils", choose: "release", take: {} });
  await goToTest(page, { game: () => g });
  await expect(page.getByTestId("status")).toContainText(BLOCKADE.run);
  await page.keyboard.press("KeyW");
  await page.keyboard.press("KeyW");
  await expect(page.getByText(/Sunday through a hangover/).first()).toBeVisible({ timeout: 20000 });
  await page.keyboard.press("KeyM");
  await expect(page.getByRole("region", { name: LEGEND.title })).toContainText(
    BLOCKADE.open([side.name]),
  );
});
