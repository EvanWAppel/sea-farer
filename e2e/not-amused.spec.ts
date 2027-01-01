import { expect, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { thePlanet } from "../src/sim/frozen";
import { embarkInSea } from "../src/sim/game";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest } from "./test-game";

const sea = "Not Amused";
test("start in the gap, crack at the organ and come straight back", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name: sea }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await menu.getByRole("button", { name: "Composure", exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("dialog");
  const press = (name: string) => panel.getByRole("button", { name, exact: true }).click();
  for (const crack of [true, false]) {
    await page.keyboard.press("KeyF");
    await expect(panel).toContainText("LAUGHTER IS PROHIBITED");
    await expect(panel.getByRole("img")).toHaveCount(0);
    await press("Go on");
    await press("He bears it well.");
    if (crack) {
      await press("That's a duck.");
      await expect(panel).toContainText("tall hats");
      await press("Go on");
      await expect(panel).toHaveCount(0);
    } else {
      await press("A moving piece.");
      await press("Amen.");
      await expect(panel).toContainText("cut onions");
      await press("Go on");
      await expect(panel).toContainText("the dog's");
      const queen = panel.getByRole("img", { name: /Honoria.*Gravy/ });
      await expect(queen).toHaveAttribute("src", /\/contacts\/not-amused\/honoria\.jpg$/);
      await expect(queen).toHaveJSProperty("naturalWidth", 820);
    }
  }
});
for (const open of [true, false])
  test(`Gravy at 200% text with reduced motion, public ${open}`, async ({ page }) => {
    const r = thePlanet().world.regions.find((r) => r.name === sea);
    if (!r) throw Error(sea);
    const g = embarkInSea("Wilf", r.id);
    const palace = claimAround(g, "Composure");
    const m = g.seas[sea];
    if (!m) throw Error(sea);
    m.facts.funeral = 3;
    m.facts[`met${palace.id}`] = true;
    g.memory.introduced = true;
    anchorBy(g, palace);
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => g, keys: ["KeyC"] });
    const panel = page.getByRole("dialog");
    const press = (name: string) => panel.getByRole("button", { name, exact: true }).click();
    const button = panel.getByRole("button", { name: "LET OFF THE OTHER ONE" });
    await expect(panel).toContainText("The choir had stopped");
    await expect(button).toHaveCount(0);
    await press("Go on");
    await press("Go on");
    await press("Low, and rather hurt.");
    await press("the tall one");
    await press("It wasn't me.");
    await expect(button).toHaveCSS("animation-name", "none");
    expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
    if (open) {
      await button.click();
      await expect(panel).toContainText("eleven seconds");
      await expect(panel.getByRole("img")).toHaveAttribute(
        "src",
        /\/outcomes\/not-amused\/anthem\.jpg$/,
      );
      await press("Go on");
    } else {
      await page.keyboard.press("Escape");
      await page.keyboard.press("KeyC");
    }
    await expect(button).toHaveCount(0);
    await press(open ? "At the anniversary service" : "Behind a closed door");
    await expect(panel).toContainText("I gave up jam!");
    await press("Go on");
    await expect(page.getByRole("dialog", { name: "Pip" })).toContainText(
      open ? "She went all red" : "The Queen's different",
    );
    const pip = panel.getByRole("img", { name: /Pip/ });
    await expect(pip).toHaveAttribute("src", /\/contacts\/not-amused\/pip\.jpg$/);
    await expect(pip).toHaveJSProperty("naturalWidth", 820);
  });
