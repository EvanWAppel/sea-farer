import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { OPPOSITE } from "../src/content/names";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { embarkInSea } from "../src/sim/game";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest } from "./test-game";

test("begin opposite home and see the coat before meeting the ghosts", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page
    .locator(".test-seas")
    .getByRole("button", { name: new RegExp(OPPOSITE) })
    .click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await menu.getByRole("button", { name: "The Light", exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("dialog");
  const go = panel.getByRole("button", { name: "Go on", exact: true });
  await expect(panel).toBeVisible();
  for (let turn = 0; turn < 3 && !(await panel.getByText(/They are waving/).count()); turn++)
    await go.click();
  await expect(panel).toContainText("They are waving");
  await go.click();
  await expect(panel).toContainText("wearing your coat");
  await go.click();
  await expect(panel).toContainText("Captain. Are you...");
  await go.click();
  await page.keyboard.press("KeyC");
  await expect(panel.getByRole("img", { name: /ghost/i })).toHaveAttribute(
    "src",
    /contacts\/breathes-out\/ghosts\.jpg$/,
  );
  await expect(panel).toContainText("Is that what we look like");
  await go.click();
  await panel.getByRole("button", { name: "Spend the night" }).click();
  await expect(panel).toContainText("early");
});
for (const press of [true, false])
  test(`Agnes offers BOO once at double size without motion, press ${press}`, async ({ page }) => {
    const sea = testSeas().find((s) => s.name === OPPOSITE);
    if (!sea) throw Error(OPPOSITE);
    const game = embarkInSea("slippers", sea.id);
    game.memory.introduced = true;
    game.seas[OPPOSITE] = { ...blankSea(), arrived: true };
    anchorBy(game, claimAround(game, "Bated"));
    await page.setViewportSize({ width: 390, height: 844 });
    await choose(page, { text: 200, motion: "less" });
    await goToTest(page, { game: () => game, keys: ["KeyC"] });
    const panel = page.getByRole("dialog");
    const next = panel.getByRole("button", { name: "Go on", exact: true });
    const boo = panel.getByRole("button", { name: "BOO", exact: true });
    const offer = async () => {
      await expect(panel).toContainText("You hold eight islands");
      for (let turn = 0; turn < 4; turn++) await next.click();
      await expect(panel).toContainText("Once the Light goes in");
      expect(await panel.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    };
    await offer();
    await expect(boo).toHaveCSS("animation-name", "none");
    if (press) {
      await boo.click();
      await expect(panel).toContainText("There is a gasp");
      await next.click();
    } else {
      await page.keyboard.press("Escape");
      await page.keyboard.press("KeyC");
    }
    await offer();
    await expect(boo).toHaveCount(0);
    await expect(panel.getByRole("button", { name: "Refuse and fight" })).toBeVisible();
    await panel.getByRole("button", { name: "Tow the Light" }).click();
    await expect(panel).toContainText("Take the line at The Light");
    await next.click();
    await offer();
    await panel.getByRole("button", { name: "Refuse and fight" }).click();
    await expect(panel.locator(".islander img")).toHaveAttribute(
      "src",
      /outcomes\/breathes-out\/fight\.jpg$/,
    );
  });

test("Moll's note has its own button at Tideline", async ({ page }) => {
  const region = testSeas().find((s) => s.name === OPPOSITE);
  if (!region) throw Error(OPPOSITE);
  const g = embarkInSea("Mitten", region.id);
  g.memory.introduced = true;
  g.seas[OPPOSITE] = { ...blankSea(), arrived: true };
  const beach = g.world.islands.find((i) => i.name === "Tideline");
  if (!beach) throw Error("Tideline");
  anchorBy(g, beach);
  await choose(page, { text: 200, motion: "less" });
  await goToTest(page, { game: () => g, keys: ["KeyF"] });
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Go ashore", exact: true }).click();
  const note = page.getByRole("button", { name: "Take the note", exact: true });
  await note.click();
  await expect(panel).toContainText("sixty-one years old");
  await panel.getByRole("button", { name: "Go on" }).click();
  await expect(panel).toContainText("Back in five minutes.");
});
