import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { embarkInSea } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest, TEST } from "./test-game";

function start() {
  const sea = testSeas().find((s) => s.name === "The Small Hours");
  if (!sea) throw Error("Missing test start");
  const g = embarkInSea("quay", sea.id);
  g.memory.introduced = true;
  const lintel = g.world.islands.find((i) => i.name === "Lintel");
  if (!lintel) throw Error("Missing Lintel");
  anchorBy(g, lintel);
  return g;
}
for (const key of ["KeyF", "KeyC"])
  test(`the quay opens once on ${key} and saves its place at 200%`, async ({ page }) => {
    const game = start();
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => game, keys: [key] });
    const panel = page.getByRole("dialog", { name: "On the quay" });
    await expect(panel).toContainText("somebody *awful*");
    const quay = panel.getByRole("img", { name: /Switch.*Grug/ });
    await expect(quay).toHaveAttribute("src", /\/contacts\/small-hours\/quay\.jpg$/);
    await expect(quay).toHaveJSProperty("naturalWidth", 820);
    await panel.getByRole("button", { name: "Go on" }).click();
    await page.reload();
    await page.getByRole("button", { name: /Carry on the test game/ }).click();
    await expect(panel).toContainText("round the corner");
    await expect(quay).toBeVisible();
    for (let turn = 0; turn < 6; turn++) await panel.getByRole("button", { name: "Go on" }).click();
    await expect(panel).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.keyboard.press("KeyC");
    await expect(page.getByRole("dialog")).toContainText("FREE FRUNKLE");
    const peg = page.getByRole("dialog").getByRole("img", { name: /Peg/ });
    await expect(peg).toHaveAttribute("src", /\/contacts\/small-hours\/peg\.jpg$/);
    await expect(peg).toHaveJSProperty("naturalWidth", 820);
  });
test("the quay still opens on Claim with Plongar's invitation waiting", async ({ page }) => {
  const game = start();
  const host = claimAround(game, "Well Away");
  await choose(page, { text: 200, motion: "less" });
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  await expect(page.getByRole("dialog", { name: "On the quay" })).toContainText("somebody *awful*");
  const saved = parseSave(
    await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST),
    true,
  );
  expect(saved.memory.active?.scene).toBe("ashore");
  expect(saved.claims.conflicts).toContainEqual({ island: host.id, result: null });
});

for (const burn of [true, false])
  test(`Flue with motion off, burning the goat ${burn}`, async ({ page }) => {
    const game = start();
    claimAround(game, "Flue");
    const memory = game.seas["The Small Hours"];
    if (!memory) throw Error("No sea record");
    memory.arrived = true;
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => game, keys: ["KeyC"] });
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Go on" }).click();
    const button = dialog.getByRole("button", { name: "BURN THE GOAT" });
    await expect(button).toBeVisible();
    await expect(button).toHaveCSS("animation-name", "none");
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    if (burn) {
      await button.click();
      await expect(dialog).toContainText("one breath");
      await expect(dialog.locator(".islander img")).toHaveAttribute("src", /goat\.jpg$/);
      await dialog.getByRole("button", { name: "Go on" }).click();
      await expect
        .poll(
          async () =>
            parseSave(
              await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST),
              true,
            ).claims.conflicts.at(-1)?.result,
        )
        .toBe("goat");
    } else {
      await page.keyboard.press("Escape");
      await page.keyboard.press("KeyC");
      await dialog.getByRole("button", { name: "Go on" }).click();
      await expect(button).toHaveCount(0);
      await dialog.getByRole("button", { name: "Help him apologise" }).click();
      await dialog.getByRole("button", { name: "Grug took.", exact: true }).click();
      await expect(dialog).toContainText("Put it in");
    }
  });
