import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { TEST_WORDS } from "../src/content/test-games";
import { embarkInSea } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest, TEST } from "./test-game";

function start(at: string) {
  const sea = testSeas().find((s) => s.name === "Tena");
  if (!sea) throw Error("missing Tena");
  const g = embarkInSea("felt", sea.id);
  const i = g.world.islands.find((i) => i.name === at);
  if (!i) throw Error(at);
  anchorBy(g, i);
  g.memory.introduced = true;
  g.player = "Nell";
  g.gender = "neither";
  return g;
}
test("begin in Tena at 200% with motion off", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name: /Tena/ }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await expect(page.locator("canvas").first()).toBeVisible();
  const g = parseSave(await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST), true);
  expect(g.world.regions[g.region]?.name).toBe("Tena");
});
test("Oyuna takes Sarnai's place in the portrait at Gants", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => start("Gants"), keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("God Throne Nell!");
  await expect(dialog.getByRole("img", { name: /Sarnai/ })).toHaveAttribute(
    "src",
    /\/tena\/sarnai\.jpg$/,
  );
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Go on" }).click();
  await dialog.getByRole("button", { name: "Take Sarnai on" }).click();
  await expect(dialog.getByRole("img", { name: /Sarnai stands/ })).toHaveAttribute(
    "src",
    /outcomes\/tena\/sarnai\.jpg$/,
  );
  await expect(dialog).toHaveAccessibleDescription(/Sarnai stands/);
  await expect(dialog).not.toContainText("God Throne Nell!");
  await page.reload();
  await page.getByRole("button", { name: new RegExp(TEST_WORDS.resume) }).click();
  const go = dialog.getByRole("button", { name: "Go on" });
  await expect(go).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(go).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toContainText("Oyuna");
  await expect(dialog.getByRole("img", { name: /Oyuna/ })).toHaveAttribute(
    "src",
    /\/tena\/oyuna\.jpg$/,
  );
  await dialog.getByRole("button", { name: "Go on" }).click();
  await dialog.getByRole("button", { name: "Find out" }).click();
  await expect(dialog).toContainText("birthday cake for Oyuna");
});
test("Saruul's second turn survives a reload", async ({ page }) => {
  await choose(page);
  await goToTest(page, { game: () => start("Dzuun"), keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("only got the one direction");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog.getByRole("button", { name: /^Race clockwise/ })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: new RegExp(TEST_WORDS.resume) }).click();
  await expect(dialog).toContainText("wrong side of me");
  await dialog.getByRole("button", { name: "Race clockwise round Dzuun" }).click();
  await expect(dialog).toHaveCount(0);
});
test("the sons get one button and leave both choices open", async ({ page }) => {
  const g = start("Ordan");
  claimAround(g, "Ordan");
  if (!g.seas.Tena) throw Error("missing sea");
  g.seas.Tena.facts.victory = true;
  await choose(page, { text: 200, motion: "less" });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  const button = dialog.getByRole("button", { name: "I AM TENGIS", exact: true });
  await expect(button).toHaveCSS("animation-name", "none");
  await button.click();
  await expect(dialog).toContainText("No you're not.");
  const next = dialog.getByRole("button", { name: "Go on" });
  await next.click();
  await expect(dialog).toContainText("Dad?");
  await next.click();
  await expect(dialog).toContainText("slippers");
  await next.click();
  await expect(button).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Declare them conquered" })).toBeVisible();
  await dialog.getByRole("button", { name: "Inherit the mandate of God" }).click();
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /\/outcomes\/tena\/mandate\.jpg$/);
  await next.click();
  await expect(dialog).toHaveCount(0);
});
