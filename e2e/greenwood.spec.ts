import { expect, type Page, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { embark, embarkInSea } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest, TEST } from "./test-game";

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
  await page.getByRole("button", { name: /^Menu/ }).press("Enter");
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
  const lines = dialog.locator(".greeting .story-line");
  const mulch = lines.filter({ hasText: "You came by sea" });
  const skelly = lines.filter({ hasText: "I'm told you are a sea captain" });
  await expect(mulch.locator("strong")).toHaveText("Mulch");
  await expect(skelly.locator("strong")).toHaveText("Skelly");
  await expect(lines.filter({ hasText: "FREE FRUNKLE" })).toHaveText(
    "Twisted Pines Inn · FREE FRUNKLE",
  );
  expect(await skelly.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(
    await mulch.evaluate((el) => el.getBoundingClientRect().bottom),
  );
  await dialog.getByRole("button", { name: "Read the guest book" }).click();
  await expect(dialog).toContainText("Nobody has signed out");
});

function motel() {
  const g = embarkInSea("tea", embark("chart").region + 3);
  g.memory.introduced = true;
  const host = claimAround(g, "Twisted Pines Inn");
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
  if (!port) throw Error("missing coast");
  claimAround(g, "Well Away");
  anchorBy(g, port);
  await choose(page);
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("black olives");
  await dialog.getByRole("button", { name: "Go on" }).click();
  await expect(dialog).toContainText("Kettle's on");
});

for (const size of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
])
  test(`Gary's words fit without a picture at ${size.width}×${size.height}`, async ({ page }) => {
    await choose(page);
    await page.setViewportSize(size);
    const game = embarkInSea("lamp", embark("chart").region + 3);
    const inn = game.world.islands.find((i) => i.name === "Twisted Pines Inn");
    if (!inn) throw Error("missing inn");
    anchorBy(game, inn);
    await goToTest(page, { game: () => game, keys: ["KeyF"] });
    const dialog = page.getByRole("dialog");
    const header = dialog.locator("header.place");
    await expect(header).toContainText(inn.name);
    await expect(header).toContainText("Greenwood");
    await expect(header).toContainText(inn.nick);
    await expect(dialog.getByRole("img")).toHaveCount(0);
    const turn = dialog.locator("#turn");
    const button = dialog.getByRole("button", { name: "Go on" });
    await expect(turn).toContainText("black olives");
    for (const part of [dialog, header, turn, button]) {
      await expect(part).toBeInViewport({ ratio: 1 });
      expect(
        await part.evaluate(
          (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1,
        ),
      ).toBe(true);
    }
    const gap =
      (await button.evaluate((el) => el.getBoundingClientRect().top)) -
      (await turn.evaluate((el) => el.getBoundingClientRect().bottom));
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(gap).toBeLessThan(40);
  });
