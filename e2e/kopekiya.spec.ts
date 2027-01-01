import { expect, test } from "@playwright/test";
import { testSeas } from "../src/app/testing";
import { TEST_WORDS } from "../src/content/test-games";
import { embarkInSea, obey } from "../src/sim/game";
import { parseSave } from "../src/sim/save";
import { gather } from "../src/sim/sites";
import { anchorBy } from "../test/helpers/game";
import { choose, claimAround, goToTest, TEST } from "./test-game";

function anchored(seaName: string, name: string) {
  const sea = testSeas().find((s) => s.name === seaName);
  if (!sea) throw Error("Missing sea");
  const g = embarkInSea("forms", sea.id);
  g.memory.introduced = true;
  const land = g.world.islands.find((i) => i.name === name);
  if (!land) throw Error(name);
  anchorBy(g, land);
  return g;
}

function begin(name: string) {
  const g = anchored("Kopekiya", name);
  obey(g, { type: "conversation", scene: "ashore" });
  obey(g, { type: "conversation", scene: "next" });
  return g;
}

for (const [sea, island, lines] of [
  ["Kopekiya", "Sapog", ["Kindly look at your feet."]],
  ["Greenwood", "Stumpage", ["I foresee terrible events!", "Kettle's on."]],
] as const) {
  test(`Claim hears the first landing at ${island} before business`, async ({ page }) => {
    await choose(page);
    await goToTest(page, { game: () => anchored(sea, island), keys: ["KeyC"] });
    const panel = page.getByRole("dialog");
    for (const line of lines) {
      await expect(panel).toContainText(line);
      await panel.getByRole("button", { name: "Go on" }).click();
    }
    await expect
      .poll(
        async () =>
          parseSave(await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST), true).seas[
            sea
          ]?.arrived,
      )
      .toBe(true);
  });
}

test("begin in Kopekiya and see Fenya before Tolko at Sapog", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.getByRole("button", { name: /Kopekiya/ }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const panel = page.getByRole("dialog");
  await panel.getByText(TEST_WORDS.visit).click();
  await panel.getByRole("button", { name: "Sapog", exact: true }).click();
  await page.keyboard.press("KeyE");
  await page.keyboard.press("KeyF");
  await expect(panel).toContainText("Kindly look at your feet.");
  await expect(panel.getByRole("img", { name: /Fenya/ })).toHaveAttribute(
    "src",
    /\/kopekiya\/fenya\.jpg$/,
  );
  await panel.getByRole("button", { name: "Go on" }).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyC");
  await expect(panel).toContainText("Forty thousand left boots.");
  await expect(panel.getByRole("img", { name: /Tolko/ })).toHaveAttribute(
    "src",
    /\/kopekiya\/tolko\.jpg$/,
  );
  await panel.getByRole("button", { name: "Go on" }).click();
  await expect(panel.getByRole("button", { name: "Fill in a correction" })).toBeVisible();
});

test("the stamp is legible at double text with motion off and leaves the ordinary choice", async ({
  page,
}) => {
  const g = begin("Nakhod");
  const site = g.world.sites.find((s) => s.region === g.region && s.kind === "fish");
  if (!site) throw Error("Missing fish");
  for (let n = 0; n < 3; n++) gather(g, { site: site.id, progress: 1 }, 1);
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => g, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const button = panel.getByRole("button", { name: "BURN IT DOWN", exact: true });
  await expect(button).toHaveCSS("animation-name", "none");
  await button.press("Enter");
  await expect(panel).toContainText("DENIED: SUBMIT IN TRIPLICATE");
  expect(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await panel.getByRole("button", { name: "Go on" }).click();
  await expect(button).toHaveCount(0);
  await panel.getByRole("button", { name: "Hand back SHOES" }).click();
  await expect(panel.locator('img[src$="outcomes/kopekiya/shoes.jpg"]')).toBeVisible();
  await panel.getByRole("button", { name: "Go on" }).click();
  await expect
    .poll(
      async () =>
        parseSave(await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST), true).seas
          .Kopekiya?.facts.shoes,
    )
    .toBe(true);
});
for (const choice of ["Organize it", "Forge the document"]) {
  test(`Odarka can wait before ${choice}`, async ({ page }) => {
    const g = begin("Blankograd");
    claimAround(g, "Blankograd");
    await choose(page);
    await goToTest(page, { game: () => g, keys: ["KeyC"] });
    const panel = page.getByRole("dialog");
    await expect(panel).toContainText("more files");
    await page.keyboard.press("Escape");
    await page.keyboard.press("KeyC");
    await panel.getByRole("button", { name: "Go on" }).click();
    await panel.getByRole("button", { name: choice }).click();
    await panel.getByRole("button", { name: "Go on" }).click();
    await expect(panel).toHaveCount(0);
    const saved = parseSave(
      await page.evaluate((key) => localStorage.getItem(key) ?? "", TEST),
      true,
    );
    expect(saved.claims.conflicts[0]?.result).toBeNull();
    expect(saved.seas.Kopekiya?.facts[choice === "Organize it" ? "organizing" : "forging"]).toBe(
      true,
    );
  });
}
