import { expect, type Page, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { REFUSED } from "../src/content/text";
import { SEA_PERKS } from "../src/content/ur-story";
import { embarkInSea, type Game } from "../src/sim/game";
import { takeIsland } from "../src/sim/holdings";
import { parseSave } from "../src/sim/save";
import { burnTemple } from "../src/sim/temples";
import { anchorBy } from "../test/helpers/game";
import { choose, goToTest, TEST } from "./test-game";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await choose(page);
});
test.afterEach(() => expect(errors).toEqual([]));

function inUr(): Game {
  const rim = embarkInSea("altar", 1).world.regions.find((r) => r.name === "Ur-Gamesh");
  if (!rim) throw new Error("no Ur-Gamesh");
  return embarkInSea("altar", rim.id);
}
const isle = (game: Game, name: string) => {
  const found = game.world.islands.find((i) => i.name === name);
  if (!found) throw new Error(`no ${name}`);
  return found;
};
const press = async (page: Page, name: string | RegExp) => {
  const button = page.getByRole("button", { name, exact: true });
  await expect(button).toBeVisible();
  // A page takes no answer at first, in case it was meant for what came before.
  await page.waitForTimeout(450);
  await button.press("Enter");
};
const kept = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key) ?? "", TEST).then((s) => parseSave(s, true));

test("the first landing burns the temple, and the contact has something to say", async ({
  page,
}) => {
  const game = inUr();
  anchorBy(game, isle(game, "Dubbar"));
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("You have been chosen from everybody on the beach.");
  await press(page, "Accept your fate");
  // There is no leaving it, no buying the island instead, and no getting out of it by reloading.
  for (const key of ["Escape", "Control+Escape", "Control+Escape", "Escape", "KeyC", "KeyF"])
    await page.keyboard.press(key);
  const fire = page.getByRole("button", { name: "Burn the fucker to the ground!" });
  await expect(fire).toBeVisible();
  await expect(dialog.getByRole("button")).toHaveCount(1);
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).click();
  await page.waitForTimeout(450);
  await page.keyboard.press("KeyF");
  await press(page, "Burn the fucker to the ground!");
  // Back aboard, while it burns.
  await expect(dialog).toBeHidden();
  await page.keyboard.press("KeyF");
  await expect(dialog).toContainText("You should have seen your face");
  await expect(dialog).toContainText("Do you know how long clay takes to dry?");
  await press(page, "File it as a soup recipe");
  await expect(dialog).toContainText("I shall inform the choir of the change.");
  await press(page, "Go on");
  await expect(dialog).toBeHidden();
  await expect.poll(async () => (await kept(page)).holdings.length).toBe(1);
});

for (const [end, says] of [
  ["burned", "My legs are cold."],
  ["kept", "I pay the priests."],
] as const)
  test(`King Shumeb's question, and every temple ${end}`, async ({ page }) => {
    const game = inUr();
    const { region } = isle(game, "Gamesh");
    burnTemple(game, isle(game, "Zamug").id);
    for (const i of game.world.islands)
      if (i.region === region && i.name !== "Gamesh") takeIsland(game, i.id, "agreement");
    anchorBy(game, isle(game, "Gamesh"));
    await goToTest(page, { game: () => game });
    // Reaching its market earns a level, and the card for that comes first.
    await press(page, /^Carry on/);
    await press(page, /^Decide the fate of Gamesh/);
    await press(page, "The legs");
    await press(page, "Go on");
    await press(page, end === "burned" ? "Burn every temple" : "Keep the sacrifices");
    if (end === "kept") await press(page, "Travellers");
    await press(page, "Go on");
    await expect
      .poll(async () => (await kept(page)).claims)
      .toMatchObject({
        conflicts: [{ result: end }],
        rites: end === "kept" ? "travellers" : null,
      });
    await expect(page.getByRole("dialog")).toBeHidden();
    const perk = SEA_PERKS[end];
    await expect(page.getByText(`${perk.name}. ${perk.does}`).first()).toBeVisible();
    await page.keyboard.press("KeyF");
    await expect(page.getByRole("dialog")).toContainText(says);
    await page.keyboard.press("KeyF");
    await page.keyboard.press("KeyI");
    await expect(page.getByRole("dialog")).toContainText(perk.name);
  });

test("the contacts sell ashore, held or not, and say why they won't", async ({ page }) => {
  const game = inUr();
  const qarit = isle(game, "Qarit");
  burnTemple(game, isle(game, "Zamug").id);
  Object.assign(game.ship, { tarred: true });
  anchorBy(game, qarit);
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  await page.getByRole("button", { name: "Go ashore", exact: true }).press("Enter");
  const tar = page.getByRole("button", { name: /^Tar this hull/ });
  await expect(tar).toBeDisabled();
  await expect(tar).toContainText("Costs 3 bitumen. Adds one to crossing fitness.");
  await expect(tar).toContainText(REFUSED.fitted);
  takeIsland(game, qarit.id, "agreement");
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  await page.getByRole("button", { name: /^Buy bitumen/ }).press("Enter");
  await expect(page.getByRole("dialog")).toContainText("Bitumen aboard 1");
});

test("the keyboard goes back to what opened the page, however many answers that took", async ({
  page,
}) => {
  const game = inUr();
  burnTemple(game, isle(game, "Gamesh").id);
  anchorBy(game, isle(game, "Zamug"));
  await goToTest(page, { game: () => game });
  const ashore = page.getByRole("button", { name: /^Go ashore/ });
  await ashore.press("Enter");
  await press(page, "Blow bubbles through a reed");
  await press(page, "Ask what the debt is for");
  // Nobody reads it in under a frame.
  await page.waitForTimeout(450);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(ashore).toBeFocused();
});
