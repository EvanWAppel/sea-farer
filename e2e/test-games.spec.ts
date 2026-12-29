import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { HULLS } from "../src/content/hulls";
import { LEVEL_CARD, QUEUE, QUEUE_BARS, QUEUE_WORDS } from "../src/content/levels";
import { PLACE } from "../src/content/place-words";
import { TEST_GAME, TEST_WORDS } from "../src/content/test-games";
import { HUD, REFUSED, SEED_WORDS, TITLE } from "../src/content/text";
import { PLACES } from "../src/content/tuning";
import { newGame } from "../src/sim/game";
import { writeSave } from "../src/sim/save";
import { SCREENS } from "./screens";
import { choose, goToTest, REAL, TEST } from "./test-game";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const tests = (page: Page) => page.getByRole("region", { name: TEST_WORDS.title });
const mark = (page: Page) => page.getByTestId("test-game");
const home = (page: Page) => page.getByRole("dialog", { name: "Home port" });
const room = (page: Page) => home(page).getByTestId("queue").getByTestId("room");
const add = (page: Page, name: string) =>
  home(page).getByRole("button", { name: QUEUE_WORDS.addOne(name), exact: true });
const kind = (page: Page, name: string) =>
  home(page)
    .getByRole("tablist", { name: QUEUE_WORDS.recipes })
    .getByRole("tab", { name, exact: true });
const kept = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);
/** Past the moment in which presses are taken for the end of a double click. */
const settled = (page: Page) => page.waitForTimeout(450);
const file = (text: string) => ({
  name: "game.json",
  mimeType: "application/json",
  buffer: Buffer.from(text),
});

/** A real game, saved in the first place as the page would have saved it, before anything else. */
async function keepReal(page: Page): Promise<string> {
  const real = writeSave(newGame("Brim Major"), Date.UTC(2026, 11, 27, 17, 30));
  await page.goto("/");
  await page.evaluate(
    ([key, text]) => {
      localStorage.clear();
      localStorage.setItem(key, text);
      localStorage.setItem("sea-farer:last", "1");
    },
    [REAL, real] as const,
  );
  return real;
}

/** Every place taken by a real game, so that the title page has nowhere to name a new planet. */
async function fillPlaces(page: Page): Promise<void> {
  const game = newGame("Brim Major");
  const saves = Array.from({ length: PLACES }, (_, i) => {
    const key = i === 0 ? REAL : `${REAL}:${i + 1}`;
    return [key, writeSave(game, Date.UTC(2026, 11, 27, 17, i))] as const;
  });
  await page.goto("/?test");
  await page.evaluate((all) => {
    localStorage.clear();
    for (const [key, text] of all) localStorage.setItem(key, text);
  }, saves);
  await page.reload();
}

/** Begin a test game from the title page, on a planet with this name. */
async function begin(page: Page, planet = "Gasket Proper"): Promise<void> {
  await page.goto("/?test");
  await page.getByLabel(TITLE.seed).fill(planet);
  await tests(page).getByRole("button", { name: TEST_WORDS.begin }).click();
  await expect(page.getByTestId("status")).toHaveText(HUD.anchored);
}

async function toWorkshop(page: Page): Promise<void> {
  await page.keyboard.press("KeyF");
  await home(page)
    .getByRole("tab", { name: /^Workshop/ })
    .click();
}

test("the title offers test games with ?test on the address, and not without", async ({ page }) => {
  for (const address of ["/", "/?testing", "/?x=test"]) {
    await page.goto(address);
    await expect(button(page, TITLE.start)).toBeVisible();
    await expect(tests(page)).toHaveCount(0);
    await expect(button(page, TEST_WORDS.begin)).toHaveCount(0);
    await expect(page.getByText(/test game/i)).toHaveCount(0);
  }
  await page.goto("/?test");
  await expect(tests(page)).toBeVisible();
  await expect(tests(page)).toContainText(TEST_WORDS.about(true));
  await expect(button(page, TEST_WORDS.begin)).toBeVisible();
  // There is none to carry on with yet.
  await expect(button(page, new RegExp(`^${TEST_WORDS.resume}`))).toHaveCount(0);
  await page.screenshot({ path: "shots/test-games-title.png", animations: "disabled" });
});

test("a real game never says it is a test game, nor has the button that raises a level", async ({
  page,
}) => {
  await choose(page);
  await page.goto("/?test");
  await button(page, TITLE.start).click();
  await expect(page.getByTestId("status")).toHaveText(HUD.anchored);
  await expect(mark(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await expect(menu).toContainText(PLACE.of(1, 5));
  await expect(menu.getByRole("button", { name: /level/i })).toHaveCount(0);
  await menu.getByRole("button", { name: HUD.quit }).click();
  expect(JSON.parse((await kept(page, REAL)) ?? "").game.testing).toBe(false);
  expect(await kept(page, TEST)).toBeNull();
});

test("begin one, fill the queue with nothing gathered, and go up a level for more room", async ({
  page,
}) => {
  test.slow();
  await choose(page);
  const real = await keepReal(page);
  await begin(page);
  await expect(mark(page)).toHaveText(TEST_WORDS.mark);
  await expect(page.getByTestId("player-level")).toContainText("Level 1");
  await expect(page.getByTestId("food")).toHaveText(TEST_WORDS.noFood);

  // Everything is there to make things with, and making them takes none of it.
  await toWorkshop(page);
  const stores = (good: string) => home(page).getByTestId(`stores-${good}`);
  await expect(room(page)).toHaveText(`0 of ${QUEUE.room(1)} spaces`);
  await expect(stores("timber")).toHaveText(String(TEST_GAME.goods));
  await expect(home(page).getByTestId("recipe-planks")).toContainText(
    `Timber ${TEST_GAME.goods}/6`,
  );
  await add(page, "Saw planks").click();
  await add(page, "Saw planks").click();
  await add(page, "Weave canvas").click();
  await add(page, "Smelt metal").click();
  await kind(page, "Weapons").click();
  await add(page, "Muskets").click();
  await expect(room(page)).toHaveText(`${QUEUE.room(1)} of ${QUEUE.room(1)} spaces`);
  for (const good of ["timber", "fibre", "ore", "planks", "metal"])
    await expect(stores(good)).toHaveText(String(TEST_GAME.goods));
  // The queue's room goes by the rules: a first level has six spaces, and they are taken.
  await expect(home(page).getByTestId("recipe-muskets").getByTestId("bar")).toHaveText(
    QUEUE_BARS["queue-full"],
  );
  await expect(add(page, "Muskets")).toHaveAttribute("aria-disabled", "true");
  // Nor is what the second level opens on offer yet.
  await expect(home(page).getByTestId("recipe-guns").getByTestId("locked")).toHaveText(
    QUEUE_WORDS.locked(2),
  );
  await page.screenshot({ path: "shots/test-games-workshop.png", animations: "disabled" });
  await page.keyboard.press("KeyF");
  await expect(home(page)).toBeHidden();

  // The menu says where it is kept, and raises the level one at a time.
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await expect(menu).toContainText(TEST_WORDS.kept);
  await page.screenshot({ path: "shots/test-games-menu.png", animations: "disabled" });
  await menu.getByRole("button", { name: TEST_WORDS.levelUp(2) }).click();
  await expect(menu.getByRole("button", { name: TEST_WORDS.levelUp(3) })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  // It is told as a level that was earned is told.
  const card = page.getByRole("dialog", { name: LEVEL_CARD.title(2) });
  await expect(card.getByTestId("level-room")).toHaveText(
    LEVEL_CARD.room(QUEUE.room(2), QUEUE.room(2) - QUEUE.room(1)),
  );
  await settled(page);
  await card.getByRole("button", { name: new RegExp(`^${LEVEL_CARD.close}`) }).click();
  await expect(card).toBeHidden();
  await expect(page.getByTestId("player-level")).toContainText("Level 2");

  // Two more spaces, and what the level opens. With one more thing on it, a brig's worth is queued.
  await toWorkshop(page);
  await expect(room(page)).toHaveText(`${QUEUE.room(1)} of ${QUEUE.room(2)} spaces`);
  await add(page, "Saw planks").click();
  expect(HULLS.brig.spaces).toBe(QUEUE.room(1) + 1);
  await expect(room(page)).toHaveText(`${HULLS.brig.spaces} of ${QUEUE.room(2)} spaces`);
  await kind(page, "Weapons").click();
  await expect(home(page).getByTestId("recipe-guns").getByTestId("locked")).toHaveCount(0);
  await page.keyboard.press("KeyF");
  await expect(home(page)).toBeHidden();

  // Come back to the page, and it is there to carry on with: the same game, where it was left.
  await page.reload();
  await expect(tests(page)).toBeVisible();
  const resume = tests(page).getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) });
  await expect(resume).toContainText(PLACE.game("Gasket Proper", 1));
  await page.screenshot({ path: "shots/test-games-title-kept.png", animations: "disabled" });
  await resume.click();
  await expect(page.getByTestId("status")).toHaveText(HUD.anchored);
  await expect(mark(page)).toHaveText(TEST_WORDS.mark);
  await expect(page.getByTestId("player-level")).toContainText("Level 2");
  await expect(page.getByTestId("coin")).toContainText(String(TEST_GAME.coin));
  await toWorkshop(page);
  await expect(room(page)).toHaveText(`${HULLS.brig.spaces} of ${QUEUE.room(2)} spaces`);
  await page.keyboard.press("KeyF");

  // The real game is as it was, to the letter, and is still the one to go on with.
  expect(await kept(page, REAL)).toBe(real);
  expect(await kept(page, "sea-farer:last")).toBe("1");
  const saved = JSON.parse((await kept(page, TEST)) ?? "");
  expect(saved.game).toMatchObject({ seed: "Gasket Proper", testing: true });
  for (const place of [2, 3, 4, 5]) expect(await kept(page, `${REAL}:${place}`)).toBeNull();
  await page.keyboard.press("Escape");
  await menu.getByRole("button", { name: HUD.quit }).click();
  await expect(button(page, new RegExp(`^${TITLE.resume}`))).toContainText("Brim Major");
  await expect(resume).toBeFocused();
  expect(await kept(page, REAL)).toBe(real);
});

test("a new test game takes the old one's place once that is asked twice, and no place of a real game", async ({
  page,
}) => {
  await choose(page);
  const real = await keepReal(page);
  await begin(page, "Tilt Minor");
  await page.keyboard.press("Escape");
  await button(page, HUD.quit).click();
  const first = await kept(page, TEST);
  expect(JSON.parse(first ?? "").game.seed).toBe("Tilt Minor");

  await page.getByLabel(TITLE.seed).fill("Ladle Pending");
  await settled(page);
  await tests(page).getByRole("button", { name: TEST_WORDS.begin }).click();
  const ask = tests(page).getByRole("group", {
    name: TEST_WORDS.replaceAsk(PLACE.game("Tilt Minor", 1)),
  });
  await expect(ask).toBeVisible();
  await expect(ask.getByRole("button", { name: PLACE.keep })).toBeFocused();
  await settled(page);
  await ask.getByRole("button", { name: PLACE.keep }).click();
  expect(await kept(page, TEST)).toBe(first);
  await settled(page);
  await tests(page).getByRole("button", { name: TEST_WORDS.begin }).click();
  await settled(page);
  await ask.getByRole("button", { name: TEST_WORDS.replaceYes }).click();
  await expect(page.getByTestId("status")).toHaveText(HUD.anchored);
  await expect(mark(page)).toBeVisible();
  expect(JSON.parse((await kept(page, TEST)) ?? "").game.seed).toBe("Ladle Pending");
  expect(await kept(page, REAL)).toBe(real);
  expect(await kept(page, `${REAL}:2`)).toBeNull();
});

test("the panel says whose planet it will be: the one named above, or one picked when there is nowhere to name it", async ({
  page,
}) => {
  await choose(page);
  await page.goto("/?test");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByLabel(TITLE.seed)).toBeVisible();
  await expect(tests(page)).toContainText("on the planet named above");

  // With every place taken there is no name to give, and the panel doesn't point at one.
  await fillPlaces(page);
  await expect(page.getByText(PLACE.full(PLACES))).toBeVisible();
  await expect(page.getByLabel(TITLE.seed)).toHaveCount(0);
  await expect(tests(page)).not.toContainText("named above");
  await expect(tests(page)).toContainText("on a planet picked for you");
  await expect(tests(page)).toContainText(TEST_WORDS.about(false));
  expect(TEST_WORDS.about(true)).toContain("on the planet named above");
  await page.screenshot({ path: "shots/test-games-title-full.png", animations: "disabled" });
  // And it is picked: one of the names the page makes up.
  await tests(page).getByRole("button", { name: TEST_WORDS.begin }).click();
  await expect(page.getByTestId("status")).toHaveText(HUD.anchored);
  const { seed } = JSON.parse((await kept(page, TEST)) ?? "").game;
  const made = SEED_WORDS.first.flatMap((a) => SEED_WORDS.last.map((b) => `${a} ${b}`));
  expect(made).toContain(seed);
});

test("the test game is deleted once that is asked twice, and no real game with it", async ({
  page,
}) => {
  await choose(page);
  const real = await keepReal(page);
  await begin(page, "Tilt Minor");
  await page.keyboard.press("Escape");
  await button(page, HUD.quit).click();
  const first = await kept(page, TEST);
  expect(JSON.parse(first ?? "").game.seed).toBe("Tilt Minor");
  const others = () =>
    page.evaluate(() =>
      Object.entries(localStorage).filter(([key]) => !key.startsWith("sea-farer:test:")),
    );
  const before = await others();

  const remove = tests(page).getByRole("button", { name: TEST_WORDS.delete, exact: true });
  const twice = tests(page).getByRole("region", { name: TEST_WORDS.delete });
  await settled(page);
  await remove.click();
  await expect(twice).toContainText(TEST_WORDS.deleteAsk(PLACE.game("Tilt Minor", 1)));
  await expect(twice.getByRole("button", { name: PLACE.keep })).toBeFocused();
  await page.screenshot({ path: "shots/test-games-delete.png", animations: "disabled" });
  // The safe answer keeps it, and the keyboard goes back to what asked.
  await settled(page);
  await page.keyboard.press("Enter");
  await expect(remove).toBeFocused();
  expect(await kept(page, TEST)).toBe(first);

  await settled(page);
  await remove.click();
  await settled(page);
  await twice.getByRole("button", { name: PLACE.deleteYes }).click();
  await expect(page.getByRole("status")).toHaveText(TEST_WORDS.deleted);
  expect(await kept(page, TEST)).toBeNull();
  expect(await kept(page, "sea-farer:test:owner")).toBeNull();
  // The panel has nothing to carry on with or delete, and the keyboard is on what is left.
  await expect(button(page, new RegExp(`^${TEST_WORDS.resume}`))).toHaveCount(0);
  await expect(remove).toHaveCount(0);
  await expect(tests(page).getByRole("button", { name: TEST_WORDS.begin })).toBeFocused();
  // The second half of a double click on the answer begins nothing.
  await tests(page).getByRole("button", { name: TEST_WORDS.begin }).click();
  await expect(page.getByTestId("status")).toHaveCount(0);
  expect(await kept(page, TEST)).toBeNull();

  // Every real game, its claim and which was played last are as they were, to the letter.
  expect(await others()).toEqual(before);
  expect(await kept(page, REAL)).toBe(real);
  expect(await kept(page, "sea-farer:last")).toBe("1");
  await expect(button(page, new RegExp(`^${TITLE.resume}`))).toContainText("Brim Major");
  // It stays deleted.
  await page.reload();
  await expect(tests(page)).toBeVisible();
  await expect(button(page, new RegExp(`^${TEST_WORDS.resume}`))).toHaveCount(0);
  await expect(remove).toHaveCount(0);
});

test("a save file opens only as what it is, and a test game's file nowhere", async ({ page }) => {
  await choose(page);
  await page.goto("/?test");
  await page.evaluate(() => localStorage.clear());
  // A test game's file is no real game, wherever a real one is asked for. The refusal doesn't send
  // anybody looking for somewhere that takes it: there is nowhere, the test panel included.
  await page
    .getByLabel(TITLE.open)
    .setInputFiles(file(writeSave(newGame("Tilt Minor", "sail", true))));
  await expect(page.getByRole("alert")).toHaveText(TEST_WORDS.isTest);
  await expect(page.getByRole("alert")).toContainText("can't be opened");
  await expect(page.getByRole("alert")).not.toContainText("where test games are offered");
  await expect(tests(page).locator("input")).toHaveCount(0);
  await expect(page.getByTestId("status")).toHaveCount(0);
  expect(await kept(page, REAL)).toBeNull();
  expect(await kept(page, TEST)).toBeNull();
  // And a real game put where the test game is kept is not carried on with as one.
  await page.evaluate(([key, text]) => localStorage.setItem(key, text), [
    TEST,
    writeSave(newGame("Brim Major")),
  ] as const);
  await page.reload();
  await expect(tests(page)).toContainText(TEST_WORDS.bad(TEST_WORDS.isReal));
  await expect(button(page, new RegExp(`^${TEST_WORDS.resume}`))).toHaveCount(0);
  // What won't open can be deleted like any other.
  await tests(page).getByRole("button", { name: TEST_WORDS.delete, exact: true }).click();
  const twice = tests(page).getByRole("region", { name: TEST_WORDS.delete });
  await expect(twice).toContainText(TEST_WORDS.deleteAsk(TEST_WORDS.whatever));
  await settled(page);
  await twice.getByRole("button", { name: PLACE.deleteYes }).click();
  await expect(page.getByRole("status")).toHaveText(TEST_WORDS.deleted);
  expect(await kept(page, TEST)).toBeNull();
  await expect(tests(page)).not.toContainText(TEST_WORDS.isReal);
});

/** Save the game being played to a file, from the menu, and say what the browser was handed. */
async function saveToFile(page: Page): Promise<{ name: string; text: string }> {
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await expect(menu.locator("[data-first]")).toBeFocused();
  const coming = page.waitForEvent("download");
  await menu.getByRole("button", { name: HUD.save }).click();
  const download = await coming;
  const text = readFileSync(await download.path(), "utf8");
  await menu.getByRole("button", { name: HUD.quit }).click();
  return { name: download.suggestedFilename(), text };
}

test("a test game saved to a file is named as one and carries the mark, and a real game's is neither", async ({
  page,
}) => {
  await choose(page);
  await page.goto("/?test");
  await page.evaluate(() => localStorage.clear());
  await begin(page, "Gasket Proper");
  const trial = await saveToFile(page);
  expect(trial.name).toBe(`sea-farer-${TEST_WORDS.fileMark}Gasket-Proper-day-1.json`);
  expect(trial.name).toContain("test");
  expect(JSON.parse(trial.text).game).toMatchObject({ seed: "Gasket Proper", testing: true });
  // So it is refused as a real game, whatever it is called by the time it comes back.
  await page.getByLabel(TITLE.open).setInputFiles({ ...file(trial.text), name: "sea-farer.json" });
  await expect(page.getByRole("alert")).toHaveText(TEST_WORDS.isTest);
  await expect(page.getByTestId("status")).toHaveCount(0);

  await page.getByLabel(TITLE.seed).fill("Gasket Proper");
  await settled(page);
  await button(page, TITLE.start).click();
  await expect(page.getByTestId("status")).toHaveText(HUD.anchored);
  const real = await saveToFile(page);
  expect(real.name).toBe("sea-farer-Gasket-Proper-day-1.json");
  expect(JSON.parse(real.text).game).toMatchObject({ seed: "Gasket Proper", testing: false });
});

test("the title's test panel is told when another tab changes or removes the test game", async ({
  page,
  context,
}) => {
  await page.goto("/?test");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const resume = button(page, new RegExp(`^${TEST_WORDS.resume}`));
  const remove = tests(page).getByRole("button", { name: TEST_WORDS.delete, exact: true });
  await expect(tests(page)).toBeVisible();
  await expect(resume).toHaveCount(0);

  // Another tab begins one, begins another in its place, and deletes that.
  const other = await context.newPage();
  await other.goto("/?test");
  const put = (text: string) =>
    other.evaluate(([key, save]) => localStorage.setItem(key, save), [TEST, text] as const);
  await put(writeSave(newGame("Tilt Minor", "sail", true)));
  await expect(resume).toContainText(PLACE.game("Tilt Minor", 1));
  await expect(remove).toBeVisible();
  await put(writeSave(newGame("Ladle Pending", "sail", true)));
  await expect(resume).toContainText(PLACE.game("Ladle Pending", 1));
  await other.evaluate((key) => localStorage.removeItem(key), TEST);
  await expect(resume).toHaveCount(0);
  await expect(remove).toHaveCount(0);
  // And one that won't open is said to be that.
  await put(writeSave(newGame("Brim Major")));
  await expect(tests(page)).toContainText(TEST_WORDS.bad(TEST_WORDS.isReal));
});

test("beginning a test game goes by what is there now, not by what the panel was drawn with", async ({
  page,
}) => {
  await choose(page);
  await page.goto("/?test");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const resume = button(page, new RegExp(`^${TEST_WORDS.resume}`));
  const start = tests(page).getByRole("button", { name: TEST_WORDS.begin });
  await expect(start).toBeVisible();
  await expect(resume).toHaveCount(0);

  // Written since by another tab, with this one not told yet. A page isn't told of its own writes,
  // so the panel goes on showing nothing to replace.
  const theirs = writeSave(newGame("Tilt Minor", "sail", true));
  const put = (text: string) =>
    page.evaluate(([key, save]) => localStorage.setItem(key, save), [TEST, text] as const);
  await put(theirs);
  await page.getByLabel(TITLE.seed).fill("Ladle Pending");
  await expect(resume).toHaveCount(0);
  await start.click();
  // Nothing is begun and nothing replaced. The panel says what happened and shows what is there.
  await expect(page.getByRole("alert")).toHaveText(TEST_WORDS.changed);
  await expect(page.getByTestId("status")).toHaveCount(0);
  expect(await kept(page, TEST)).toBe(theirs);
  await expect(resume).toContainText(PLACE.game("Tilt Minor", 1));

  // From here it asks, as for any test game there is. One that takes that one's place while the
  // question is up is not replaced on the strength of an answer about the other.
  await settled(page);
  await start.click();
  const ask = tests(page).getByRole("group", {
    name: TEST_WORDS.replaceAsk(PLACE.game("Tilt Minor", 1)),
  });
  await expect(ask).toBeVisible();
  const third = writeSave(newGame("Brim Major", "sail", true));
  await put(third);
  await settled(page);
  await ask.getByRole("button", { name: TEST_WORDS.replaceYes }).click();
  await expect(page.getByRole("alert")).toHaveText(TEST_WORDS.changed);
  await expect(page.getByTestId("status")).toHaveCount(0);
  expect(await kept(page, TEST)).toBe(third);
  await expect(resume).toContainText(PLACE.game("Brim Major", 1));
});

for (const name of ["duel", "question"] as const)
  test(`the menu's button for a level is out of use where the rules refuse it, and says why: ${name}`, async ({
    page,
  }) => {
    await choose(page);
    await goToTest(page, SCREENS[name]);
    const before = JSON.parse((await kept(page, TEST)) ?? "").game.xp;
    await page.keyboard.press("Escape");
    const menu = page.getByRole("dialog", { name: HUD.menu });
    const up = menu.getByRole("button", { name: TEST_WORDS.levelWaits });
    await expect(up).toHaveAttribute("aria-disabled", "true");
    await expect(menu.getByRole("button", { name: /^Go up to level/ })).toHaveCount(0);
    // Pressed all the same, it does nothing, and nothing is said about a refusal. The menu puts
    // the keyboard on its first button a moment after it opens, so wait for that.
    await expect(menu.locator("[data-first]")).toBeFocused();
    await up.focus();
    await expect(up).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(up).toBeFocused();
    await expect(page.getByText(REFUSED.engaged)).toHaveCount(0);
    await menu.getByRole("button", { name: HUD.quit }).click();
    await expect(tests(page)).toBeVisible();
    expect(JSON.parse((await kept(page, TEST)) ?? "").game.xp).toBe(before);
  });

// The label that says a test game is one has tests of its own, in test-label.spec.ts.
for (const [name, width, height, text] of [
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 720, 200],
] as const)
  test(`the menu's button for a level can be brought into sight whole, and makes it no wider: ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await choose(page, { text });
    await begin(page);
    await expect(mark(page)).toHaveText(TEST_WORDS.mark);
    // The toolbar is on one row, all of it in sight, as it is in any other game.
    const rows = await page.evaluate(() => {
      const tops = [...document.querySelectorAll(".hud header nav button")].map((b) =>
        Math.round(b.getBoundingClientRect().top),
      );
      return new Set(tops).size;
    });
    expect(rows).toBe(1);
    await page.keyboard.press("Escape");
    const menu = page.getByRole("dialog", { name: HUD.menu });
    const up = menu.getByRole("button", { name: TEST_WORDS.levelUp(2) });
    await up.scrollIntoViewIfNeeded();
    await expect(up).toBeInViewport({ ratio: 1 });
    expect(await menu.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `shots/test-games-menu-${name}.png`, animations: "disabled" });
  });
