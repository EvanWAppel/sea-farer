import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { thePlanet } from "../src/sim/frozen";
import { parseSave } from "../src/sim/save";
import { choose, TEST } from "./test-game";

const fits = (root: Element) =>
  [root, ...root.querySelectorAll("*")].every(
    (el) => el.scrollWidth <= el.clientWidth + 1 || getComputedStyle(el).display === "inline",
  );

test("begin in a chosen sea, go straight to an island, and start the sea again", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const choices = testSeas();
  const [sea] = choices;
  const land = thePlanet().world.islands.find((i) => i.region === sea?.id);
  if (!sea || !land) throw new Error("no sea to begin in");
  const kept = async () =>
    parseSave((await page.evaluate((key) => localStorage.getItem(key), TEST)) ?? "", true);

  await choose(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).press("Enter");
  const seas = page.locator(".test-seas");
  for (const name of [
    "The Place It Breathes Out",
    "Blue Murder",
    "Inherent Vice",
    "Over My Dead Body",
    "Pleasure",
    "Fixing To",
    "Much Obliged",
    "Finders Keepers",
    "Not Amused",
    "Up to the Hilt",
    "The Asylum",
    "The United",
  ])
    await expect(seas.getByRole("button", { name })).toHaveCount(1);
  await expect(seas.getByRole("button")).toHaveCount(choices.length);
  await expect(seas.getByRole("button")).toHaveText(
    choices.map(({ name, distance }) => `${name} ${distance}`),
  );
  await expect(seas.getByRole("button")).toContainText([
    "Fixing To The deep",
    "Finders Keepers Inner sea",
    "Much Obliged Inner sea",
    "Not Amused Stopover",
    "Up to the Hilt Stopover",
  ]);
  await page.screenshot({ path: "shots/test-sea-title.png", fullPage: true });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await seas.evaluate(fits)).toBe(true);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });
  await seas.getByRole("button", { name: sea.name }).press("Enter");
  await expect(page.getByTestId("status")).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: "shots/test-sea-start.png" });

  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await page.screenshot({ path: "shots/test-sea-menu.png" });
  expect(await menu.locator(".test-voyage").evaluate(fits)).toBe(true);
  await menu.getByRole("button", { name: land.name, exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "shots/test-sea-island.png" });

  await page.keyboard.press("Escape");
  await menu.getByRole("button", { name: TEST_WORDS.restart }).press("Enter");
  await menu.getByRole("button", { name: TEST_WORDS.restartYes }).press("Enter");
  await expect(menu).toBeHidden();
  await expect(page.getByTestId("status")).toBeVisible();
  await expect.poll(async () => (await kept()).region).toBe(sea.id);
  expect((await kept()).ship.anchored).toBe(false);
  expect(errors).toEqual([]);
});
