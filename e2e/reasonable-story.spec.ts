import { expect, test } from "@playwright/test";
import { TEST_GAME } from "../src/content/test-games";
import { embark } from "../src/sim/game";
import { takeIsland } from "../src/sim/holdings";
import { link } from "../src/sim/network";
import { parseSave } from "../src/sim/save";
import { anchorBy } from "../test/helpers/game";
import { choose, goToTest, TEST } from "./test-game";

function start() {
  const game = embark("plinth", "sail", true);
  game.player = "Nell of the Long and Winding Way Home";
  game.memory.introduced = true;
  game.firstDrive = false;
  const shore = (name: string) => {
    const land = game.world.islands.find((i) => i.name === name);
    if (!land) throw Error(name);
    anchorBy(game, land);
    return land;
  };
  return { game, shore };
}
test("Enter turns the page and numbers choose only the answers on it", async ({ page }) => {
  const { game, shore } = start();
  shore("Arcadia");
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  await expect(panel.getByRole("button", { name: "Go on" })).toBeFocused();
  await page.keyboard.press("Digit1");
  await expect(panel).toContainText("I put your empire out of the rain.");
  await page.keyboard.press("Enter");
  const answer = panel.getByRole("button", { name: "Accept the surrender" });
  await expect(answer.locator("kbd")).toHaveText("1");
  await expect(answer).toHaveAttribute("aria-keyshortcuts", "1");
  await panel.evaluate((el) => el.appendChild(document.createElement("input")).focus());
  await page.keyboard.press("Digit1");
  await expect(panel.locator("input")).toHaveValue("1");
  await answer.focus();
  await page.keyboard.press("Digit9");
  await expect(answer).toBeVisible();
  await page.keyboard.press("Numpad1");
  await expect(panel).toContainText("People do like money");
});
test("Clara can surrender after lessons are turned down", async ({ page }) => {
  const { game, shore } = start();
  shore("Arcadia");
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  await expect(page.getByRole("dialog")).toContainText("I put your empire out of the rain.");
  await expect(page.getByRole("dialog")).not.toContainText("the good one");
  await page.getByRole("button", { name: "Go on" }).click();
  await expect(page.getByRole("dialog")).toContainText("the good one");
  await page.getByRole("button", { name: "Accept the surrender" }).click();
  await expect(page.getByRole("dialog")).toContainText("People do like money");
  await page.getByRole("button", { name: "Go on" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("the night is words only and the Docent asks in the morning", async ({ page }) => {
  const { game, shore } = start();
  const mine = shore("Lignite Mountain");
  takeIsland(game, mine.id, "outpost");
  expect(link(game, mine.id, game.home)).toEqual([]);
  // Above the test game's automatic refill so the meal is visible in the morning save.
  game.stores.provisions = TEST_GAME.goods + 1;
  shore("Monument Island");
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  await page.getByRole("button", { name: "Watch until morning" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("The lantern goes out");
  await expect(dialog.getByRole("img")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("Did anything happen?");
  await expect
    .poll(
      async () =>
        parseSave(await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST), true).stores
          .provisions,
    )
    .toBe(TEST_GAME.goods);
});
for (const carve of [true, false])
  test(`the plinth at 200% with motion off, carve ${carve}`, async ({ page }) => {
    const { game, shore } = start();
    const host = shore("Monument Island");
    for (const i of game.world.islands)
      if (i.region === host.region && i.id !== game.home) takeIsland(game, i.id, "agreement");
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => game, keys: ["KeyC"] });
    const panel = page.getByRole("dialog");
    const button = panel.getByRole("button", { name: "CARVE MY NAME ON IT", exact: true });
    await panel.getByRole("button", { name: "Go on" }).click();
    await expect(button).toBeVisible();
    await expect(button).toHaveCSS("animation-name", "none");
    await expect(panel.getByRole("button", { name: "Not now" }).locator("kbd")).toHaveText("0");
    expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    if (!carve) {
      await page.keyboard.press("Escape");
      await page.keyboard.press("KeyC");
      await panel.getByRole("button", { name: "Go on" }).click();
      await expect(button).toHaveCount(0);
      await expect(panel.getByRole("button", { name: "Leave it blank" })).toBeVisible();
      return;
    }
    await button.press("Enter");
    await panel.getByRole("button", { name: "Go on" }).click();
    await expect
      .poll(
        async () =>
          parseSave(await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST), true)
            .claims.conflicts[0]?.result,
      )
      .toBe("mine");
    await page.keyboard.press("KeyF");
    await expect(panel).toContainText(game.player ?? "");
    await expect(panel).toContainText("FREE FRUNKLE");
  });

test("a show of arms leaves a clean patch and no fight", async ({ page }) => {
  const { game, shore } = start();
  shore("Lignite Mountain");
  game.ship.gear.push("muskets");
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("A show of arms");
  await dialog.getByRole("button", { name: /^Take Lignite Mountain by force/ }).click();
  await page.keyboard.press("KeyF");
  await expect(dialog.getByRole("img", { name: /Herschel · A clean patch/ })).toBeVisible();
});
test("Lewis lets the tree answer and the tree has news", async ({ page }) => {
  const { game, shore } = start();
  shore("Island of the Old Man");
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("I wonder if the old man");
  await expect(dialog.getByRole("button", { name: "Say sorry" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("Twenty-two years");
  await dialog.getByRole("button", { name: "Say sorry" }).click();
  await expect(dialog).toContainText("I thought I was being helpful");
  await dialog.getByRole("button", { name: "Tell it to stop" }).click();
  await expect(dialog.getByRole("img", { name: /Lewis.*evening/ })).toBeVisible();
  await dialog.getByRole("button", { name: "Go on" }).click();
  await page.keyboard.press("KeyF");
  const gossip = dialog.locator("details").filter({ hasText: "Gossip" });
  await gossip.locator("summary").click();
  await expect(gossip.locator("p")).not.toBeEmpty();
});
