import { expect, test } from "@playwright/test";
import { DEEP } from "../src/content/deep";
import { LEGEND } from "../src/content/power-words";
import { TEST_WORDS } from "../src/content/test-games";
import { givePassage } from "../src/sim/deep-passage";
import { embark } from "../src/sim/game";
import { syncRoster } from "../src/sim/roster";
import { parseSave } from "../src/sim/save";
import { regionAt } from "../src/sim/world";
import { choose, goToTest, TEST } from "./test-game";

function frigate() {
  const g = embark("Susan", "sail", true);
  g.memory.introduced = true;
  Object.assign(g.ship, {
    kind: "frigate",
    hands: 16,
    drive: "diesel",
    x: 0,
    y: -DEEP.line - 90,
    heading: Math.PI / 2,
    anchored: false,
    sail: 0,
    speed: 0,
  });
  g.ship.hold.oil = 10;
  syncRoster(g);
  g.region = regionAt(g.world, g.ship).id;
  return g;
}
test("the chart warns before a lost day, then the crew and harbourmaster explain it", async ({
  page,
}) => {
  await choose(page, { motion: "less" });
  await goToTest(page, { game: frigate, keys: ["KeyM"] });
  await expect(page.getByRole("region", { name: LEGEND.title })).toContainText(DEEP.warning(0));
  await page.keyboard.press("KeyM");
  await page.keyboard.press("KeyW");
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("Hello, Susan.", { timeout: 20000 });
  const next = panel.getByRole("button", { name: "Go on" });
  await next.click();
  await expect(panel).toContainText("It's the one we left.");
  await next.click();
  await expect(panel).toContainText("Back already?");
  await next.click();
  await expect(panel).toBeHidden();
});
test("the fourth harbour sees the ship off once, including after Skip and reload", async ({
  page,
}) => {
  await choose(page, { text: 200, motion: "less" });
  await goToTest(page, {
    game: () => {
      const g = frigate();
      givePassage(g);
      g.deep.sent = false;
      return g;
    },
  });
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("Between.");
  await expect(panel).toContainText("four warlords come to see us off");
  await panel.getByRole("button", { name: "Go on" }).click();
  await expect(panel).toContainText("look at Hod and go home.");
  await expect(panel).toContainText(DEEP.home(["Doyle", "Spit", "Mr. Cope"], "Hod"));
  await panel.getByRole("button", { name: "Skip" }).click();
  await expect
    .poll(async () => {
      const save = await page.evaluate((key) => localStorage.getItem(key), TEST);
      return save && parseSave(save, true).deep.sent;
    })
    .toBe(true);
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await expect(page.getByText(/four warlords come to see us off/)).toHaveCount(0);
});
