import { expect, type Page, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { embark, embarkInSea } from "../src/sim/game";
import { takeIsland } from "../src/sim/holdings";
import { parseSave } from "../src/sim/save";
import { anchorBy } from "../test/helpers/game";
import { choose, goToTest, TEST } from "./test-game";

test("Begin in another sea offers Greenwood and Gary greets the first landing", async ({
  page,
}) => {
  await choose(page);
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).press("Enter");
  await page
    .locator(".test-seas")
    .getByRole("button", { name: /Greenwood/ })
    .press("Enter");
  await expect(page.getByTestId("status")).toBeVisible();
  await page.waitForTimeout(600);
  await page.keyboard.press("Escape");
  await page.getByText(TEST_WORDS.visit).press("Enter");
  await page.getByRole("button", { name: "Twisted Pines Inn", exact: true }).press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.keyboard.press("KeyE");
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("I foresee terrible events!");
  await expect(dialog.getByRole("img")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("FREE FRUNKLE");
  await dialog.getByRole("button", { name: "Read the guest book" }).click();
  await expect(dialog).toContainText("Nobody has signed out");
});

function motel() {
  const g = embarkInSea("tea", embark("chart").region + 3);
  g.memory.introduced = true;
  const host = g.world.islands.find((i) => i.name === "Twisted Pines Inn");
  if (!host) throw Error("missing motel");
  for (const land of g.world.islands)
    if (land.region === host.region && land !== host) takeIsland(g, land.id, "agreement");
  const m = g.seas.Greenwood;
  if (!m) throw Error("missing claims");
  m.arrived = true;
  anchorBy(g, host);
  return g;
}
const saved = async (page: Page) =>
  parseSave(await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST), true);
for (const die of [false, true])
  test(`Room 6 at 200% with motion off, volunteer ${die}`, async ({ page }) => {
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: motel, keys: ["KeyC"] });
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Tingling Hands");
    await dialog.getByRole("button", { name: "Go on" }).click();
    await expect(dialog).toContainText("motor and a mattress");
    await page.reload();
    await page.getByRole("button", { name: /Carry on the test game/ }).click();
    const button = dialog.getByRole("button", { name: "I'M GOING FIRST!", exact: true });
    await expect(button).toBeVisible();
    await expect(button).toHaveCSS("animation-name", "none");
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    if (die) {
      await button.press("Enter");
      await expect.poll(async () => (await saved(page)).losses).toBe(1);
      expect((await saved(page)).claims.conflicts[0]?.result).toBeNull();
      return;
    }
    await page.keyboard.press("Escape");
    await page.keyboard.press("KeyC");
    await dialog.getByRole("button", { name: "Go on" }).click();
    await expect(button).toHaveCount(0);
    await dialog.getByRole("button", { name: "Skelly first" }).click();
    await expect(dialog).toContainText("A badge");
    await dialog.getByRole("button", { name: "Go on" }).click();
    await expect.poll(async () => (await saved(page)).seas.Greenwood?.facts.blessing).toBe(true);
  });

test("Claim hears Gary then Bev at Stumpage even with Plongar waiting", async ({ page }) => {
  const g = embarkInSea("two invitations", embark("chart").region + 3);
  g.memory.introduced = true;
  const port = g.world.islands.find((i) => i.name === "Stumpage");
  const host = g.world.islands.find((i) => i.name === "Well Away");
  if (!port || !host) throw Error("missing coast");
  for (const land of g.world.islands)
    if (land.region === host.region && land !== host) takeIsland(g, land.id, "agreement");
  anchorBy(g, port);
  await choose(page);
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("black olives");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("Kettle's on");
});
