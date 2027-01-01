import { expect, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { thePlanet } from "../src/sim/frozen";
import { embarkInSea } from "../src/sim/game";
import { blankSea } from "../src/sim/sea-memory";
import { anchorBy } from "../test/helpers/game";
import { respondAt } from "../test/helpers/warlords";
import { choose, claimAround, goToTest } from "./test-game";

const name = "The Asylum";
test("admission from the inner sea picker and the prescription", async ({ page }) => {
  await choose(page, { text: 200, motion: "less" });
  await page.goto("/?test");
  await page.getByRole("button", { name: TEST_WORDS.choose }).click();
  await page.locator(".test-seas").getByRole("button", { name }).click();
  await expect(page.getByTestId("status")).toBeAttached();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await menu.getByText(TEST_WORDS.visit).press("Enter");
  await menu.getByRole("button", { name: "Nothing Wrong", exact: true }).press("Enter");
  await expect(menu).toBeHidden();
  await page.keyboard.press("KeyE");
  const panel = page.getByRole("dialog");
  const go = panel.getByRole("button", { name: "Go on", exact: true });
  await expect(panel).toContainText("nice blanket");
  await expect(panel.getByRole("img")).toHaveAttribute("src", /contacts\/asylum\/attendants\.jpg$/);
  await go.click();
  await panel.getByRole("button", { name: "Say nothing" }).click();
  await expect(panel).toContainText("Withdrawn");
  for (let i = 0; i < 3; i++) await go.click();
  await expect(panel).toContainText("Good morning, Doctor.");
  await go.click();
  await expect(panel).toContainText("clipboard");
  await go.click();
  await page.keyboard.press("KeyC");
  await expect(panel).toContainText("FRUNKLE. FREE. Three times daily, with food.");
});

function begin(facts = {}) {
  const sea = thePlanet().world.regions.find((r) => r.name === name);
  if (!sea) throw Error(name);
  const game = embarkInSea("the review", sea.id);
  game.memory.introduced = true;
  game.seas[name] = { ...blankSea(), arrived: true, facts };
  return game;
}
test("the one-time plug at 200% with portraits and reduced motion", async ({ page }) => {
  test.setTimeout(40_000); // a speech of some thirty turns
  const game = begin();
  const land = game.world.islands.find((i) => i.name === "Welcome");
  if (!land) throw Error("Welcome");
  anchorBy(game, land);
  await choose(page, { text: 200, motion: "less" });
  await page.setViewportSize({ width: 390, height: 844 });
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  const go = panel.getByRole("button", { name: "Go on", exact: true });
  const inside = panel.getByRole("button", { name: "Go inside", exact: true });
  const kill = panel.getByRole("button", { name: "KILL shit", exact: true });
  for (let i = 0; i < 5 && !(await inside.count()); i++) await go.click();
  await expect(panel.getByRole("img")).toHaveAttribute("src", /contacts\/asylum\/amble\.jpg$/);
  await inside.click();
  await expect(kill).toHaveCount(0);
  for (let i = 0; i < 30 && !(await kill.count()); i++) await go.click();
  await expect(panel).toContainText("Has the patient offered");
  await expect(kill).toHaveCSS("animation-name", "none");
  await expect(panel.getByRole("img")).toHaveAttribute("src", /contacts\/asylum\/shit\.jpg$/);
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await kill.click();
  await expect(panel).toContainText("Thank you");
  await go.click();
  await expect(kill).toHaveCount(0);
});

test("an eighth claim opens Lull's invitation and lets it wait", async ({ page }) => {
  const game = begin();
  anchorBy(game, claimAround(game, "Observation"));
  await choose(page, { text: 200, motion: "less" });
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("collecting");
  await panel.getByRole("button", { name: "Not yet" }).click();
  await expect(panel).toContainText("our own time");
  await panel.getByRole("button", { name: "Go on" }).click();
  await expect(panel.getByRole("button", { name: "Get everybody out" })).toBeVisible();
});

test("Open House shows Lull at the harbour", async ({ page }) => {
  const game = begin({ clear: true, read: true });
  anchorBy(game, claimAround(game, "Observation"));
  await choose(page, { motion: "less" });
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Open House" }).click();
  await expect(panel.getByRole("img")).toHaveAttribute("src", /outcomes\/asylum\/open-house\.jpg$/);
});

test("the keys show the captain behind bars and walking away", async ({ page }) => {
  const game = begin({ clear: true, read: true });
  const host = claimAround(game, "Observation");
  respondAt(game, host.name, 1);
  const m = game.seas[name];
  if (!m?.facts.keys) throw Error("Visiting Hours");
  Object.assign(m.facts, { "offer:1": "One", "offer:2": "Two" });
  game.ship.anchored = false;
  await choose(page, { motion: "less" });
  await goToTest(page, { game: () => game, keys: ["KeyC"] });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Go on" }).click();
  for (const [label, file] of [
    ["Lock up the captain of One", "locked"],
    ["Let the captain of Two go", "free"],
    ["Release the captain of One", "free"],
  ] as const) {
    await dialog.getByRole("button", { name: label }).click();
    await expect(dialog.getByRole("img", { name: /The captain/ })).toHaveAttribute(
      "src",
      new RegExp(`outcomes/asylum/captain-${file}\\.jpg$`),
    );
    await expect(dialog).toHaveAccessibleDescription(/The captain/);
    const go = dialog.getByRole("button", { name: "Go on" });
    await expect(go).toBeFocused();
    await go.click();
  }
  await expect(dialog).toHaveCount(0);
});
