import { expect, type Page, test } from "@playwright/test";
import { TEST_WORDS } from "../src/content/test-games";
import { REFUSED } from "../src/content/text";
import { FIRE_LOG, SEA_PERKS } from "../src/content/ur-story";
import { losePassengers } from "../src/sim/claiming";
import { xpFor } from "../src/sim/experience";
import { embarkInSea, type Game } from "../src/sim/game";
import { takeIsland } from "../src/sim/holdings";
import { parseSave } from "../src/sim/save";
import { burnTemple } from "../src/sim/temples";
import { anchorBy } from "../test/helpers/game";
import { choose, goToTest, TEST } from "./test-game";

let errors: string[] = [];
test.beforeEach(async ({ page }, info) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await choose(page, info.title.includes("200%") ? { text: 200 } : {});
});
test.afterEach(() => expect(errors).toEqual([]));

function inUr(): Game {
  const rim = embarkInSea("altar", 1).world.regions.find((r) => r.name === "Ur-Gamesh");
  if (!rim) throw new Error("no Ur-Gamesh");
  return embarkInSea("altar", rim.id);
}
/** Nobody has drawn Ilku. His page is as tall as his words, and the button follows them. */
async function fitsWithoutPicture(page: Page) {
  const before = page.viewportSize();
  const dialog = page.getByRole("dialog");
  const turn = dialog.locator("#turn");
  const button = dialog.getByRole("button", { name: "Go on" });
  for (const size of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    for (const part of [dialog, dialog.locator("header.place"), turn, button]) {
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
  }
  if (before) await page.setViewportSize(before);
}
const isle = (game: Game, name: string) => {
  const found = game.world.islands.find((i) => i.name === name);
  if (!found) throw new Error(`no ${name}`);
  return found;
};
const press = async (page: Page, name: string | RegExp) => {
  const button = page.getByRole("button", { name, exact: true });
  await expect(button).toBeVisible();
  // Some pages, including the altar, guard against the second half of a double click.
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
  const priest = dialog.locator(".islander");
  await expect(priest).toBeInViewport({ ratio: 1 });
  const right = await priest.evaluate((el) => el.getBoundingClientRect().left);
  for (const answer of await dialog.getByRole("button").all())
    expect(await answer.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThan(right);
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
  await expect(dialog).toContainText(FIRE_LOG);
  await expect(dialog.locator(".islander img")).toHaveAttribute("src", /temple-fire\.jpg$/);
  await press(page, "Go on");
  await expect(page.locator("[data-notice]").filter({ hasText: FIRE_LOG })).toHaveCount(0);
  await expect(dialog).toBeHidden();
  await page.keyboard.press("KeyF");
  await expect(dialog).toContainText("You should have seen your face");
  await expect(dialog).toContainText("Do you know how long clay takes to dry?");
  await expect(dialog).not.toContainText("Somebody dropped it.");
  await press(page, "Go on");
  await expect(dialog).toContainText("Somebody dropped it.");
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
    // The king, both letters, the guest and Belet each wait for deliberate keypresses.
    test.slow();
    const game = inUr();
    game.player = "Jo / Ray";
    const { region } = isle(game, "Gamesh");
    burnTemple(game, isle(game, "Zamug").id);
    for (const i of game.world.islands)
      if (i.region === region && i.name !== "Gamesh")
        takeIsland(game, i.id, i.name === "Abna" ? "force" : "agreement");
    anchorBy(game, isle(game, "Gamesh"));
    await goToTest(page, { game: () => game });
    // Reaching its market earns a level, and the card for that comes first.
    await press(page, /^Carry on/);
    await press(page, /^Decide the fate of Gamesh/);
    await press(page, "The legs");
    await press(page, "Go on");
    await press(page, end === "burned" ? "Burn every temple" : "Keep the sacrifices");
    if (end === "kept") await press(page, "Travellers");
    else await expect(page.getByRole("dialog")).toContainText(FIRE_LOG);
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
    await page.keyboard.press("KeyI");
    await page.keyboard.press("Escape");
    await page.getByText(TEST_WORDS.visit).press("Enter");
    await press(page, "Arcadia");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAccessibleName("Bernard");
    await expect(dialog).toHaveAccessibleDescription(/There's fish/);
    await press(page, "Go on");
    await press(page, "Of course I knew.");
    await press(page, "Go on");
    await expect(dialog).toContainText("Can I ask you something?");
    await press(page, "Go on");
    await press(page, end === "kept" ? "I wanted the sea." : "I wanted the bitumen.");
    await press(page, "Go on");
    await expect(dialog).toHaveAccessibleName("Clara");
    await expect(dialog).toContainText("Dear Jo / Ray,");
    await expect(dialog.locator(".islander img")).toHaveAttribute("src", /clara\.jpg$/);
    await press(page, "Go on");
    await press(page, "It was nice.");
    await expect(dialog).toContainText(
      end === "kept" ? "a lady called Temmet" : "a man called Ilku",
    );
    await press(page, "Go on");
    await page.reload();
    await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).press("Enter");
    await expect(dialog).toContainText(end === "kept" ? "She looked at me" : "modest.");
    await press(page, "Go on");
    await page.keyboard.press("KeyE");
    await page.keyboard.press("KeyF");
    await expect(dialog).toHaveAccessibleName(end === "kept" ? "Temmet" : "Ilku");
    await expect(dialog.locator(".exchange #turn")).toBeVisible();
    await expect(dialog.locator(".islander")).toHaveCount(end === "kept" ? 1 : 0);
    if (end === "burned") await fitsWithoutPicture(page);
    await press(page, "Go on");
    await press(page, end === "kept" ? "I don't know where he is." : "What will you do now?");
    await press(page, "Go on");
    if (end === "kept") {
      await expect(dialog).toContainText("socks");
      await press(page, "Go on");
    } else await expect(dialog).toContainText("Ilku is in Clara's garden");
    await expect.poll(async () => (await kept(page)).memory.guest).toBe(end === "kept" ? 1 : 2);

    const back = await kept(page);
    const abna = isle(back, "Abna");
    anchorBy(back, abna);
    back.region = abna.region;
    back.ship.hold.provisions = 7;
    await goToTest(page, { game: () => back, keys: ["KeyF"] });
    await expect(dialog).toContainText("I've swept up");
    await expect(dialog.locator(".islander.bruised")).toBeInViewport({ ratio: 1 });
    await press(page, "Go on");
    await expect(dialog).toContainText("Pirrig was under the floor");
    await press(page, "Go on");
    await press(page, "Offer to help");
    await press(page, "Go on");
    await press(page, "Take it all.");
    await press(page, "Go on");
    await expect(dialog).toContainText("mustard");
    expect((await kept(page)).ship.hold.provisions).toBe(7);
    await press(page, "Go on");
    await expect.poll(async () => (await kept(page)).ship.hold.provisions).toBe(0);
    await page.keyboard.press("KeyF");
    await expect(dialog).toBeHidden();
    await page.keyboard.press("KeyF");
    await press(page, "Go on");
    await expect(dialog).toContainText(end === "kept" ? "Shut the door" : "through the floor");
  });

test("the contacts sell ashore, held or not, and say why they won't", async ({ page }) => {
  const game = inUr();
  const qarit = isle(game, "Qarit");
  burnTemple(game, isle(game, "Zamug").id);
  game.xp = xpFor(2);
  Object.assign(game.ship, { tarred: true });
  anchorBy(game, qarit);
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  await page.getByRole("button", { name: "Go ashore", exact: true }).press("Enter");
  await expect(page.getByTestId("welcome").locator(".islander")).toBeInViewport({ ratio: 1 });
  const tar = page.getByRole("button", { name: /^Tar this hull/ });
  await expect(tar).toBeDisabled();
  await expect(tar).toContainText("Costs 3 bitumen. Needs level 2. Adds one to crossing fitness.");
  await expect(tar).toContainText(REFUSED.fitted);
  const sloop = page.getByRole("button", { name: /^Buy a sailing sloop/ });
  await expect(sloop).toContainText("Costs 220 coin. Needs level 3.");
  await expect(sloop).toBeDisabled();
  takeIsland(game, qarit.id, "agreement");
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  await expect(page.getByRole("dialog")).toContainText("Have you told the heron?");
  await press(page, "Go on");
  await page.getByRole("button", { name: /^Buy bitumen/ }).press("Enter");
  await expect(page.getByRole("dialog")).toContainText("Bitumen aboard 1");
});

function beforeGuest() {
  const game = inUr();
  const king = isle(game, "Gamesh");
  burnTemple(game, isle(game, "Zamug").id);
  for (const i of game.world.islands)
    if (i.region === king.region && i !== king) takeIsland(game, i.id, "agreement");
  const conflict = game.claims.conflicts.find((c) => c.island === king.id);
  if (!conflict) throw Error("no invitation");
  conflict.result = "kept";
  game.claims.rites = "travellers";
  Object.assign(game.memory, {
    introduced: true,
    reason: 0,
    letter: 0,
    sent: game.tick,
    replied: true,
  });
  return game;
}

test("opens a stuck Gamesh autosave and lands without an empty speech", async ({ page }) => {
  const game = beforeGuest();
  const king = isle(game, "Gamesh");
  takeIsland(game, king.id, "force");
  anchorBy(game, king);
  game.visitedMarkets.push(king.id);
  game.memory.active = { scene: "force", turn: 0, choice: null };
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  await expect(page.getByRole("dialog")).toContainText("I pay the priests.");
  await expect.poll(async () => (await kept(page)).memory.active).toBeNull();
});

test("the heron's price board still offers a sloop without naming Temmet", async ({ page }) => {
  const game = beforeGuest();
  takeIsland(game, isle(game, "Gamesh").id, "agreement");
  anchorBy(game, isle(game, "Qarit"));
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  await expect(page.getByTestId("welcome")).toContainText("The heron");
  const sloop = page.getByRole("button", { name: /^Buy a sailing sloop/ });
  await expect(sloop).toBeEnabled();
  await expect(sloop).not.toContainText("Temmet");
  await sloop.press("Enter");
  await page.keyboard.press("KeyF");
  await expect.poll(async () => (await kept(page)).ship.kind).toBe("sloop");
});

test("Go on works again after Pirrig swims back to Abna", async ({ page }) => {
  const game = inUr();
  const abna = isle(game, "Abna");
  burnTemple(game, isle(game, "Gamesh").id);
  game.claims.problems.push({ island: abna.id, step: 1, since: game.tick, claimed: false });
  losePassengers(game);
  anchorBy(game, abna);
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  for (const line of [
    "SHE MEANS ME!",
    "He got off the altar at Erubat",
    "I've had a great many people",
  ]) {
    await press(page, "Go on");
    await expect(page.getByRole("dialog")).toContainText(line);
  }
  await press(page, "Take Pirrig aboard and sail out past the Gatherers");
  await expect(page.getByRole("dialog")).toContainText("I'M ESCAPING!");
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
  await press(page, "Go on");
  await press(page, "Blow bubbles through a reed");
  await press(page, "Ask what the debt is for");
  // Nobody reads it in under a frame.
  await page.waitForTimeout(450);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(ashore).toBeFocused();
});

test("the fourth answer at Gamesh leaves without deciding", async ({ page }) => {
  const game = inUr();
  const king = isle(game, "Gamesh");
  burnTemple(game, isle(game, "Zamug").id);
  for (const island of game.world.islands)
    if (island.region === king.region && island.id !== king.id)
      takeIsland(game, island.id, "agreement");
  anchorBy(game, king);
  await goToTest(page, { game: () => game });
  await press(page, /^Carry on/);
  await press(page, /^Decide the fate of Gamesh/);
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".responses kbd")).toHaveText(["1", "2", "3", "4"]);
  await expect(dialog.locator(".responses button").last()).toContainText("Not now");
  await page.keyboard.press("Digit4");
  await expect(dialog).toBeHidden();
});

test("Belet's turns keep focus and survive reload at 200% text", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const game = inUr();
  burnTemple(game, isle(game, "Gamesh").id);
  anchorBy(game, isle(game, "Abna"));
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  const dialog = page.getByRole("dialog");
  const go = page.getByRole("button", { name: "Go on", exact: true });
  await expect(dialog).toContainText("Nobody must know");
  await expect(go).toBeFocused();
  const face = dialog.locator(".islander");
  await expect(face).toBeInViewport({ ratio: 1 });
  const bottom = await face.evaluate((el) => el.getBoundingClientRect().bottom);
  const speech = dialog.locator(".turn-body");
  expect(await speech.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThan(bottom);
  await page.keyboard.press("Enter");
  await expect(dialog).toContainText("SHE MEANS ME!");
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).press("Enter");
  await expect(dialog).toHaveAccessibleDescription(/SHE MEANS ME!/);
  await expect(dialog).not.toContainText("Nobody must know");
  for (const words of ["He got off the altar at Erubat", "I've had a great many people"]) {
    await expect(go).toBeFocused();
    await page.waitForTimeout(450);
    await page.keyboard.press("Enter");
    await expect(dialog).toContainText(words);
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
    await speech.evaluate((el) => el.scrollTo(0, 0));
    expect(await speech.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    const last = dialog.locator(".speech button").last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect(face).toBeInViewport({ ratio: 1 });
  }
  await press(page, "Take Pirrig aboard and sail out past the Gatherers");
  await expect(dialog).toContainText("I'M ESCAPING!");
  await expect(face.locator("img")).toHaveAttribute("src", /outcomes\/ur-gamesh\/barrel\.jpg$/);
});

test("Dakku waits for Go on at 200% text on a phone, even after a reload", async ({ page }) => {
  const game = inUr();
  anchorBy(game, isle(game, "Hursan"));
  await goToTest(page, { game: () => game });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog");
  const take = dialog.getByRole("button", { name: "Take the trousers to sea" });
  await press(page, "Kick over a brazier");
  await expect(dialog).toContainText(FIRE_LOG);
  await expect.poll(async () => (await kept(page)).claims.reply?.step).toBe("welcome");
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).click();
  await expect(dialog).toContainText(FIRE_LOG);
  const picture = dialog.locator(".islander img");
  await expect(picture).toHaveAttribute("src", /temple-fire\.jpg$/);
  await expect(picture).toHaveAccessibleName(/temple/i);
  await expect
    .poll(() => picture.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
  await expect(dialog.getByRole("button")).toHaveCount(1);
  await press(page, "Go on");
  await expect.poll(async () => (await kept(page)).claims.burned).toHaveLength(1);
  await expect(page.locator("[data-notice]").filter({ hasText: FIRE_LOG })).toHaveCount(0);
  await expect(dialog).toBeHidden();
  await page.keyboard.press("KeyF");
  await expect(dialog).toContainText("You should have seen your face");
  await expect(dialog).toContainText("You ran like a deer.");
  await expect(dialog).not.toContainText("I used to run with the deer.");
  const words = async () =>
    (await dialog.locator("#request p").allTextContents()).join(" ").trim().split(/\s+/).length;
  expect(await words()).toBeLessThanOrEqual(62);
  await press(page, "Go on");
  await expect(dialog).toContainText("I used to run with the deer.");
  expect(await words()).toBeLessThanOrEqual(62);
  const opening = dialog.getByText(/I used to run with the deer/);
  expect(await opening.evaluate((p) => p.clientWidth >= window.innerWidth / 2)).toBe(true);
  expect(await dialog.evaluate((d) => d.scrollTop)).toBe(0);
  await expect(dialog).not.toContainText("Deep water. Please.");
  await expect(take).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(take).toBeFocused();
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).press("Enter");
  await expect(dialog).toContainText("Deep water. Please.");
  await expect(dialog).not.toContainText("fucking ironed");
  await expect(take).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toContainText("Still in the shallows");
});

function beletsAccount() {
  const game = inUr();
  const abna = isle(game, "Abna");
  burnTemple(game, isle(game, "Gamesh").id);
  anchorBy(game, abna);
  for (const island of game.world.islands)
    if (island.region === abna.region && island.name !== "Gamesh")
      takeIsland(game, island.id, "agreement");
  const passage = game.claims.problems.find((p) => p.island === abna.id);
  const conflict = game.claims.conflicts[0];
  if (!passage || !conflict) throw Error("missing passage or king");
  passage.step = null;
  game.memory.bought = game.memory.bought.filter((id) => id !== abna.id);
  conflict.result = "kept";
  game.claims.rites = "travellers";
  takeIsland(game, conflict.island, "agreement");
  Object.assign(game.memory, {
    introduced: true,
    reason: 0,
    letter: 0,
    sent: game.tick,
    replied: true,
    guest: 0,
  });
  return game;
}

test("Belet accepts the third answer by number and ignores a fourth", async ({ page }) => {
  await goToTest(page, { game: beletsAccount, keys: ["KeyF"] });
  const dialog = page.getByRole("dialog");
  for (let turn = 0; turn < 5; turn++) await press(page, "Go on");
  const keys = dialog.locator(".responses kbd");
  await expect(keys).toHaveText(["1", "2", "3"]);
  await page.keyboard.press("Digit4");
  await expect(keys).toHaveCount(3);
  await page.keyboard.press("Digit3");
  await expect(dialog).toContainText("HELLO! Sorry. Hello.");
});

test("Belet's long account and all three answers fit a phone at 200% text", async ({ page }) => {
  await goToTest(page, { game: beletsAccount });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.keyboard.press("KeyF");
  const dialog = page.getByRole("dialog");
  const go = dialog.getByRole("button", { name: "Go on", exact: true });
  const answers = dialog.locator(".choice");
  let words = 0;
  for (const start of [
    "There's another runaway",
    "Shut the door",
    "Under the floorboards",
    "That's Pirrig",
    "He walked up",
    "I got him through",
  ]) {
    const speech = dialog.locator("#turn p").last();
    await expect(speech).toContainText(start);
    expect(await dialog.evaluate((d) => d.scrollTop)).toBe(0);
    const count = (await speech.innerText()).trim().split(/\s+/).length;
    expect(count).toBeLessThanOrEqual(62);
    words += count;
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1)).toBe(true);
    if (start === "I got him through") break;
    await expect(answers).toHaveCount(0);
    await expect(go).toBeFocused();
    await page.keyboard.press("Enter");
  }
  expect(words).toBeGreaterThanOrEqual(120);
  await expect(answers).toHaveCount(3);
  for (const button of await answers.all()) {
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport();
  }
  await answers.last().click();
  await expect(dialog).toContainText("HELLO! Sorry. Hello.");
  await expect(go).toBeFocused();
  expect(await dialog.evaluate((d) => d.scrollTop)).toBe(0);
});

test("Ennan shows the level with the price before fitting steam", async ({ page }) => {
  const game = inUr();
  burnTemple(game, isle(game, "Zamug").id);
  anchorBy(game, isle(game, "Erubat"));
  for (const level of [1, 2]) {
    game.xp = xpFor(level);
    await goToTest(page, { game: () => game, keys: ["KeyF"] });
    await page.getByRole("button", { name: "Go ashore", exact: true }).press("Enter");
    const steam = page.getByRole("button", { name: /^Fit a steam engine/ });
    await expect(steam).toContainText("Costs 200 coin. Needs level 2.");
    if (level === 1) await expect(steam).toBeDisabled();
    else {
      await expect(steam).toBeEnabled();
      await steam.press("Enter");
      await expect(steam).toBeDisabled();
      await expect(steam).toContainText(REFUSED.fitted);
      // The shop fits it at once. Closing the page saves the new drive.
      await page.keyboard.press("KeyF");
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect.poll(async () => (await kept(page)).ship.drive).toBe("steam");
    }
  }
});

test("Abna fits eighty words and four answers, and a longer turn scrolls alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const game = inUr();
  burnTemple(game, isle(game, "Gamesh").id);
  anchorBy(game, isle(game, "Abna"));
  await goToTest(page, { game: () => game, keys: ["KeyF"] });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Nobody must know");
  await press(page, "Go on");
  await expect(dialog.locator(".previous")).toContainText("Nobody must know");
  await expect(dialog.locator(".previous")).toHaveAttribute("aria-hidden", "true");
  // Exercise the layout with a longer turn without changing a character's lines in the game.
  await dialog.evaluate((el) => {
    const body = el.querySelector(".turn-body");
    const answers = el.querySelector(".responses");
    const go = answers?.querySelector("button");
    if (!body || !answers || !go) throw Error("Missing turn");
    const line = document.createElement("p");
    line.textContent = "We sailed around the island before coming into the harbour. ".repeat(8);
    body.replaceChildren(line);
    answers.replaceChildren(...Array.from({ length: 4 }, () => go.cloneNode(true)));
  });
  const body = dialog.locator(".turn-body");
  const answers = dialog.locator(".responses");
  for (const part of [body, answers]) {
    await expect(part).toBeInViewport({ ratio: 1 });
    expect(await part.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  }
  const before = await answers.boundingBox();
  await body.evaluate((el) => {
    el.textContent = (el.textContent ?? "").repeat(3);
    el.scrollTop = el.scrollHeight;
  });
  expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await answers.boundingBox()).toEqual(before);
  await body.evaluate((el) => {
    el.textContent = el.textContent?.trim().split(/\s+/).slice(0, 110).join(" ") ?? "";
  });
  await answers.evaluate((el) => {
    el.lastChild?.remove();
    el.lastChild?.remove();
  });
  await expect(answers.locator("button")).toHaveCount(2);
  expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await expect(answers).toBeInViewport({ ratio: 1 });
});
