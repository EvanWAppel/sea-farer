import { expect, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { thePlanet } from "../src/sim/frozen";
import { embarkInSea } from "../src/sim/game";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { winRide } from "../test/helpers/warlords";
import { choose, claimAround, goToTest } from "./test-game";

const name = "The Neighbours";
test("four seas widdershins, the official and Magda's wall at 200%", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await menu.getByRole("button", { name: "Between", exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("Dwarf, elf, orc or goblin?");
  await expect(panel.getByRole("img")).toHaveCount(0);
  await panel.getByRole("button", { name: "I'm human." }).click();
  await expect(panel).toContainText("I don't know what that is");
  const next = panel.getByRole("button", { name: "Go on" });
  await next.click();
  await expect(panel).toContainText("It saves time.");
  await next.click();
  await page.keyboard.press("KeyF");
  await expect(panel).toContainText("FREE FRUNKLE");
  const magda = panel.getByRole("img", { name: /Magda/ });
  await expect(magda).toHaveAttribute("src", /\/contacts\/neighbours\/magda\.jpg$/);
  await expect(magda).toHaveJSProperty("naturalWidth", 820);
  await panel.getByRole("button", { name: "What are you?" }).click();
  await expect(panel).toContainText("Mostly what?");
  await expect(panel).not.toContainText("lamp");
  expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
});

for (const brawl of [true, false])
  test(`Magda's offer at 200% without motion, brawl ${brawl}`, async ({ page }) => {
    const sea = thePlanet().world.regions.find((r) => r.name === name);
    if (!sea) throw Error("missing sea");
    const game = embarkInSea("four doors", sea.id);
    game.memory.introduced = true;
    game.seas[name] = { ...blankSea(), arrived: true };
    anchorBy(game, claimAround(game, "Between"));
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => game, keys: ["KeyC"] });
    const dialog = page.getByRole("dialog");
    const next = dialog.getByRole("button", { name: "Go on" });
    const big = dialog.getByRole("button", { name: "YOU'RE ALL THE SAME", exact: true });
    await expect(big).toHaveCount(0);
    await next.click();
    await expect(big).toHaveCSS("animation-name", "none");
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
    if (brawl) {
      await big.click();
      await expect(dialog).toContainText("Nobody speaks.");
      await next.click();
    } else {
      await page.keyboard.press("Escape");
      await page.keyboard.press("KeyC");
    }
    await next.click();
    await expect(big).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Take Magda's job" })).toBeVisible();
    await dialog.getByRole("button", { name: "Make them share" }).click();
    await expect(dialog).toContainText("Show me.");
    await next.click();
    await expect(dialog).toContainText("You bought my island.");
  });

test("Magda waits for a signature after Loosi gets her rail", async ({ page }) => {
  const sea = thePlanet().world.regions.find((r) => r.name === name);
  if (!sea) throw Error("missing sea");
  const game = embarkInSea("paper", sea.id);
  game.memory.introduced = true;
  game.seas[name] = { ...blankSea(), arrived: true };
  winRide(game, 0);
  anchorBy(game, claimAround(game, "Between"));
  game.region = sea.id;
  await choose(page);
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await dialog.getByRole("button", { name: "Take Magda's job" }).click();
  await expect(dialog.getByRole("button", { name: "Make them share" })).toBeVisible();
  await dialog.getByRole("button", { name: "Sign for the job" }).click();
  await expect(dialog).toContainText("Here's your blessing");
  await expect(dialog.getByRole("img")).toHaveAttribute(
    "src",
    /\/outcomes\/neighbours\/bell\.jpg$/,
  );
});
