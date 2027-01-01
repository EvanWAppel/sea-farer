import { expect, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { claimCards } from "../src/sim/claiming";
import { xpFor } from "../src/sim/experience";
import { thePlanet } from "../src/sim/frozen";
import { embarkInSea, obey } from "../src/sim/game";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest } from "./test-game";

const name = "Up to the Hilt";
test("the stopover is in the picker and Mrs. Oribe appears in her shop", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await menu.getByRole("button", { name: "Redeemable", exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  await page.keyboard.press("KeyF");
  const panel = page.getByRole("dialog", { name: "Mrs. Oribe" });
  await expect(panel).toContainText("UMBRELLAS, POTS, COMBS");
  await panel.getByRole("button", { name: "Go on" }).click();
  await expect(panel).toContainText("Nobody uses the front door");
  const oribe = panel.getByRole("img", { name: /Mrs. Oribe/ });
  await expect(oribe).toHaveAttribute("src", /\/contacts\/up-to-the-hilt\/oribe\.jpg$/);
  await expect(oribe).toHaveJSProperty("naturalWidth", 820);
});

function beach() {
  const region = thePlanet().world.regions.find((r) => r.name === name);
  if (!region) throw Error("missing stopover");
  const g = embarkInSea("by the back", region.id);
  g.memory.introduced = true;
  // Mrs. Oribe needs all three confidences as well as the claims.
  const shop = claimAround(g, "Redeemable", (land) => {
    anchorBy(g, land);
    for (let n = 0; n < 4; n++) {
      const c = claimCards(g).find((c) => c.island === land.id);
      if (!c) break;
      const cmd = { type: "respond", step: c.step, island: c.island, choice: 0 } as const;
      obey(g, cmd);
      if (g.claims.reply) obey(g, cmd);
    }
  });
  anchorBy(g, shop);
  const m = g.seas[name];
  if (!m) throw Error("missing stopover memory");
  m.facts[`met${shop.id}`] = true;
  g.xp = xpFor(5);
  return g;
}
for (const doors of [true, false])
  test(`DRAW! leaves the beach open at double text, doors ${doors}`, async ({ page }) => {
    const g = beach();
    const turns = claimCards(g)[0]?.card.turns;
    if (!turns) throw Error("missing storeroom");
    await choose(page, { text: 200, motion: "less" });
    await page.setViewportSize({ width: 390, height: 844 });
    await goToTest(page, { game: () => g, keys: ["KeyC"] });
    const dialog = page.getByRole("dialog");
    const button = (name: string) => dialog.getByRole("button", { name, exact: true });
    const go = button("Go on");
    await expect(dialog).toContainText("back door");
    await expect(dialog.getByRole("img")).toHaveAttribute(
      "src",
      /\/up-to-the-hilt\/storeroom\.jpg$/,
    );
    for (const _ of turns.slice(1)) await go.click();
    await expect(button("DRAW!")).toHaveCSS("animation-name", "none");
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
    await button("DRAW!").click();
    await expect(dialog).toContainText("nearly a chord");
    await go.click();
    await expect(dialog).toContainText("eyes screwed shut");
    await go.click();
    await expect(dialog).toContainText("Across the water, Tome has put down her knife to listen.");
    await go.click();
    await expect(button("DRAW!")).toHaveCount(0);
    await expect(button("Hold the battle")).toBeVisible();
    await expect(button("Open the doors")).toBeVisible();
    if (doors) {
      await button("Open the doors").click();
      await expect(dialog).toContainText("lock");
      await go.click();
    } else {
      await button("Hold the battle").click();
      await expect(dialog.getByRole("img")).toHaveAttribute("src", /\/battle\.jpg$/);
      for (const [wrong, right] of [
        ["Begin!", "Nobody may draw until the rain stops."],
        ["Was that it?", "I have never seen anything so fast."],
        ["Show him your sword.", "Mind his shadow."],
      ] as const) {
        await button(wrong).click();
        await expect(dialog).toContainText("nobody breathes");
        await go.click();
        await button(right).click();
        await go.click();
      }
    }
    await expect(dialog).toContainText(doors ? "buy me boots" : "at the back");
    const jiro = dialog.getByRole("img", { name: /Jiro/ });
    await expect(jiro).toHaveAttribute("src", /\/contacts\/up-to-the-hilt\/jiro\.jpg$/);
    await expect(jiro).toHaveJSProperty("naturalWidth", 820);
    await button("I don't know.").click();
    await expect(dialog).toContainText(doors ? "you haven't" : "my hand on my sword");
    await expect(jiro).toBeVisible();
  });
