import { expect, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { xpFor } from "../src/sim/experience";
import { thePlanet } from "../src/sim/frozen";
import { embarkInSea, obey } from "../src/sim/game";
import { takeIsland } from "../src/sim/holdings";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { choose, goToTest } from "./test-game";

const name = "The United";
test("the inner sea, a short round of applause and Nadia at 200%", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await menu.getByRole("button", { name: "Overtime", exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("Everybody is clapping");
  await expect(panel.getByRole("img")).toHaveCount(0);
  await panel.getByRole("button", { name: "Skip applause" }).click();
  await page.keyboard.press("KeyF");
  await expect(panel.getByRole("button", { name: "Buy a submarine" })).toBeVisible();
  await panel.getByRole("button", { name: "At the hatch" }).click();
  await panel.getByRole("button", { name: "Go on" }).click();
  await expect(panel).toContainText("Lovely flag");
  expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
});
function ashore(island: string) {
  const sea = thePlanet().world.regions.find((r) => r.name === name);
  if (!sea) throw Error(name);
  const game = embarkInSea("forty feet", sea.id);
  game.memory.introduced = true;
  game.seas[name] = { ...blankSea(), arrived: true };
  const land = game.world.islands.find((i) => i.name === island);
  if (!land) throw Error(island);
  anchorBy(game, land);
  return game;
}
test("the chairs keep going through the vote at 200%", async ({ page }) => {
  const game = ashore("Vacancies");
  for (const i of game.world.islands)
    if (i.region === game.region && i.name !== "Datum" && i.name !== "Vacancies")
      takeIsland(game, i.id, "agreement");
  game.xp = xpFor(9);
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  const next = dialog.getByRole("button", { name: "Go on" });
  const chair = dialog.getByRole("button", { name: "THERE'S ONLY ONE CHAIR", exact: true });
  const vote = dialog.getByRole("button", { name: "Hold an election" });
  const read = async () => {
    for (let i = 0; i < 3 && !(await vote.isVisible()); i++) await next.click();
  };
  await read();
  await expect(chair).toHaveCSS("animation-name", "none");
  await chair.click();
  await expect(dialog).toContainText("still going round");
  await next.click();
  await read();
  await expect(chair).toHaveCount(0);
  await vote.click();
  await expect(dialog).toContainText("FREE FRUNKLE");
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
});
test("a dive from the flagship and back", async ({ page }) => {
  const game = ashore("Overtime");
  game.xp = xpFor(9);
  obey(game, { type: "sea-buy", item: "submarine" });
  await goToTest(page, { game: () => game });
  await page.getByRole("button", { name: "Dive", exact: true }).click();
  await expect(page.getByRole("progressbar", { name: "Air" })).toBeVisible();
  await page.getByRole("button", { name: "Return to ship" }).click();
  await expect(page.getByRole("button", { name: "Dive", exact: true })).toBeVisible();
});
