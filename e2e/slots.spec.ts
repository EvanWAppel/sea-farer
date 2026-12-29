import { expect, type Page, test } from "@playwright/test";
import { aboutOf } from "../src/app/storage";
import { DRIVES } from "../src/content/drives";
import { PLACE } from "../src/content/place-words";
import { PLANET } from "../src/content/planet";
import { HUD, NOTICE, TITLE } from "../src/content/text";
import { type Game, newGame } from "../src/sim/game";
import { SAVE_VERSION, writeSave } from "../src/sim/save";
import { ticksIn } from "../src/sim/state";
import { control } from "../test/helpers/hub";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const row = (page: Page, place: number) => page.locator(`li[data-place="${place}"]`);
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `shots/slots-${name}.png`, animations: "disabled" });
const key = (place: number) => (place === 1 ? "sea-farer:save" : `sea-farer:save:${place}`);
const textIn = (page: Page, place: number) =>
  page.evaluate((k) => localStorage.getItem(k), key(place));
/** Past the moment in which presses are taken for the end of a double click. */
const settled = (page: Page) => page.waitForTimeout(450);
const file = (text: string) => ({
  name: "game.json",
  mimeType: "application/json",
  buffer: Buffer.from(text),
});

function game(seed: string, days = 0, more: Partial<Game> = {}): Game {
  return { ...newGame(seed), tick: ticksIn(days), ...more };
}

/** Put these in the browser, a place each, and open the title page on them. */
async function keep(page: Page, texts: Record<number, string>, last?: number): Promise<void> {
  await page.goto("/");
  await page.evaluate(
    ([all, l]) => {
      localStorage.clear();
      for (const [k, text] of all) localStorage.setItem(k, text);
      if (l) localStorage.setItem("sea-farer:last", String(l));
    },
    [Object.entries(texts).map(([p, t]) => [key(Number(p)), t] as const), last] as const,
  );
  await page.reload();
}

/** One of everything a place can have in it. */
function mixed(): Record<number, string> {
  const late = game("Brim Major", 211);
  control(late, 14);
  Object.assign(late.ship, { kind: "leviathan", hands: 40 });
  Object.assign(late, { called: "Second Opinion" });
  late.hub = { ...late.hub, stage: "settled", cleared: true, answer: "keep", settled: late.tick };
  const bad = writeSave(game("Lost")).replace('"hull":', '"hulk":');
  const newer = writeSave(game("Later")).replace(`:${SAVE_VERSION},`, ":99,");
  return {
    1: writeSave(late, Date.UTC(2026, 11, 27, 17, 30)),
    2: writeSave(game("Saucer Regardless", 3)),
    4: bad,
    5: newer,
  };
}

/** Whatever is wider than what holds it, or can't be read for being cut off. */
const sticksOut = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("main, main *, dialog, dialog *")]
      .filter((el) => !el.matches("input") && el.scrollWidth > el.clientWidth + 1)
      .filter((el) => getComputedStyle(el).display !== "inline")
      .map((el) => el.outerHTML.slice(0, 90)),
  );

test("each place says what is in it", async ({ page }) => {
  await keep(page, mixed(), 1);
  await expect(row(page, 1)).toContainText("Brim Major");
  await expect(row(page, 1)).toContainText("Second Opinion");
  await expect(row(page, 1)).toContainText("Day 212 on Brim Major, leviathan, 14 regions");
  await expect(row(page, 1)).toContainText(PLACE.settled);
  await expect(row(page, 1)).toContainText(/Last played .*2026/);
  await expect(row(page, 2)).toContainText("no islands held yet");
  await expect(row(page, 2)).toContainText(PLACE.playedOnce);
  await expect(row(page, 2)).not.toContainText(PLACE.settled);
  await expect(row(page, 3)).toContainText(PLACE.empty);
  await expect(row(page, 4)).toContainText("damaged");
  await expect(row(page, 5)).toContainText("newer version");
  await expect(button(page, /^Play/)).toHaveCount(2);
  await shot(page, "title");
  await button(page, /^More.*Brim/).click();
  expect(await sticksOut(page)).toEqual([]);
  await shot(page, "more");
  await button(page, /^Delete.*Brim/).click();
  await shot(page, "delete");
  await settled(page);
  await button(page, PLACE.keep).click();
  await page.addStyleTag({ content: ":root { font-size: 200% !important }" });
  await shot(page, "large");
  await button(page, /^Delete.*Brim/).scrollIntoViewIfNeeded();
  await shot(page, "large-more");
  expect(await sticksOut(page)).toEqual([]);
  await page.getByRole("radio", { name: DRIVES.solar.name }).scrollIntoViewIfNeeded();
  await shot(page, "large-end");
});

test("an unopenable game can be saved as it is, and deleted, and nothing else happens to it", async ({
  page,
}) => {
  const texts = mixed();
  await keep(page, texts, 4);
  // The last one played won't open, so there is another to go on with.
  await expect(button(page, TITLE.resume)).toContainText("Brim Major");
  await expect(row(page, 4).getByRole("button", { name: /^(Play|Copy|More)/ })).toHaveCount(0);
  const download = page.waitForEvent("download");
  await row(page, 4).getByRole("button", { name: PLACE.export }).click();
  const saved = await (await (await download).createReadStream()).toArray();
  expect(Buffer.concat(saved).toString()).toBe(texts[4]);

  await button(page, TITLE.start).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await page.goto("/");
  expect(await textIn(page, 4)).toBe(texts[4]);
  expect(await textIn(page, 5)).toBe(texts[5]);
  await expect(row(page, 3)).toContainText(PLANET.name);

  await row(page, 4).getByRole("button", { name: PLACE.delete }).click();
  await expect(row(page, 4)).toContainText("Delete what is in place 4?");
  await settled(page);
  await button(page, PLACE.deleteYes).click();
  await expect(row(page, 4)).toContainText(PLACE.empty);
  expect(await textIn(page, 4)).toBeNull();
});

test("by keyboard alone: go on, leave, copy, delete", async ({ page }) => {
  await keep(page, { 1: writeSave(game("One")), 2: writeSave(game("Two", 4)) }, 2);
  await expect(button(page, TITLE.resume)).toBeFocused();
  await expect(button(page, TITLE.resume)).toContainText("day 5, on Two");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("status")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toContainText("Two");
  await expect(page.getByRole("dialog")).toContainText(PLACE.of(2, 5));
  await shot(page, "menu");
  await button(page, HUD.quit).press("Enter");

  // Back where that game is, with it ready to go on with.
  await expect(button(page, /^Play.*Two/)).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(button(page, /^Copy to place 3.*Two/)).toBeFocused();
  // A key held down makes one copy, however long.
  await page.keyboard.down("Enter");
  await settled(page);
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(page.getByRole("status")).toHaveText(PLACE.copied(2, 3));
  expect(await textIn(page, 3)).toBe(await textIn(page, 2));
  expect(await textIn(page, 4)).toBeNull();
  await expect(button(page, /^Copy to place 4.*Two/)).toBeFocused();
  await settled(page);

  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
  await expect(button(page, /^Delete.*Two/)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, PLACE.keep)).toBeFocused();
  await settled(page);
  await page.keyboard.press("Enter");
  await expect(button(page, /^Delete.*Two/)).toBeFocused();
  expect(await textIn(page, 2)).not.toBeNull();
  await settled(page);
  await page.keyboard.press("Enter");
  await settled(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText(PLACE.deleted(2));
  expect(await textIn(page, 2)).toBeNull();
  await expect(button(page, TITLE.resume)).toBeFocused();
});

test("a double click never deletes or replaces anything, or copies it twice", async ({ page }) => {
  await keep(page, { 1: writeSave(game("One")), 2: writeSave(game("Two")) }, 1);
  const before = await textIn(page, 1);
  await button(page, /^More.*One/).click();
  await button(page, /^Copy.*One/).dblclick();
  await expect(row(page, 3)).toContainText("One");
  await expect(row(page, 4)).toContainText(PLACE.empty);
  await settled(page);
  await button(page, /^Delete.*One/)
    .first()
    .dblclick();
  await expect(button(page, PLACE.deleteYes)).toBeVisible();
  // Nor does one on the answer do anything to what comes up in its place.
  await settled(page);
  await button(page, PLACE.keep).dblclick();
  await expect(button(page, PLACE.deleteYes)).toHaveCount(0);
  expect(await textIn(page, 1)).toBe(before);
});

test("a file goes in an empty place, or in place of a game once that is agreed", async ({
  page,
}) => {
  const [one, another] = [game("One", 2), game("Other")];
  await keep(page, { 1: writeSave(one) });
  const before = await textIn(page, 1);
  await button(page, /^More/).click();
  const over = page.getByLabel(new RegExp(`^${PLACE.replace}`));
  await over.setInputFiles(file("{}"));
  await expect(page.getByRole("alert")).toHaveText("That file isn't a Sea Farer save.");
  await over.setInputFiles(file(writeSave(another)));
  await expect(
    page.getByText(PLACE.replaceAsk(PLACE.game(aboutOf(one)), PLACE.game(aboutOf(another)))),
  ).toBeVisible();
  await expect(button(page, PLACE.keep)).toBeFocused();
  await shot(page, "replace");
  await settled(page);
  await button(page, PLACE.keep).click();
  await expect(over).toBeFocused();
  expect(await textIn(page, 1)).toBe(before);

  await page.getByLabel(TITLE.open).setInputFiles(file(writeSave(game("Third"))));
  await expect(page.getByTestId("status")).toBeVisible();
  await page.goto("/");
  await expect(row(page, 2)).toContainText("Third");
  expect(await textIn(page, 1)).toBe(before);

  await settled(page);
  await button(page, /^More.*One/).click();
  await over.setInputFiles(file(writeSave(game("Other"))));
  await settled(page);
  await button(page, PLACE.replaceYes).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toContainText("Other");
  await expect(page.getByRole("dialog")).toContainText(PLACE.of(1, 5));
  await button(page, HUD.quit).click();
  await expect(row(page, 1)).toContainText("Other");
});

test("with every place taken it says so, and what to do", async ({ page }) => {
  const texts = Object.fromEntries([1, 2, 3, 4, 5].map((p) => [p, writeSave(game(`Game ${p}`))]));
  await keep(page, texts, 3);
  await expect(page.getByText(PLACE.full(5))).toBeVisible();
  await expect(button(page, TITLE.start)).toHaveCount(0);
  await expect(page.getByLabel(TITLE.open)).toHaveCount(0);
  await button(page, /^More.*Game 2/).click();
  await expect(button(page, new RegExp(`^${PLACE.copyNowhere}`))).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await shot(page, "full");
  await button(page, /^Delete.*Game 2/).click();
  await settled(page);
  await button(page, PLACE.deleteYes).click();
  await expect(button(page, TITLE.start)).toBeVisible();
  await expect(page.getByText(PLACE.goesIn(2))).toBeVisible();
});

test("different games in two tabs both go on being saved", async ({ page, context }) => {
  await keep(page, { 1: writeSave(game("One")), 2: writeSave(game("Two")) });
  const other = await context.newPage();
  await other.goto("/");
  await button(page, /^Play.*One/).click();
  await button(other, /^Play.*Two/).click();
  for (const [tab, place] of [
    [page, 1],
    [other, 2],
  ] as const) {
    await expect(tab.getByTestId("status")).toBeVisible();
    const before = await textIn(tab, place);
    await tab.keyboard.press("Escape");
    await expect.poll(() => textIn(tab, place)).not.toBe(before);
    await expect(tab.getByRole("alert")).toHaveCount(0);
  }
});

test("a tab is told at once when its game is deleted in another, and doesn't bring it back", async ({
  page,
  context,
}) => {
  await keep(page, { 1: writeSave(game("One")), 2: writeSave(game("Two")) });
  const other = await context.newPage();
  await other.goto("/");
  await button(page, /^Play.*Two/).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await button(other, /^More.*Two/).click();
  await button(other, /^Delete.*Two/).click();
  await settled(other);
  await button(other, PLACE.deleteYes).click();

  await expect(page.getByText(NOTICE.savedDeleted)).toBeVisible();
  await shot(page, "deleted-elsewhere");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alert")).toHaveText(NOTICE.savedDeleted);
  await expect(button(page, HUD.save)).toBeVisible();
  await button(page, HUD.abandon).click();
  await expect(button(page, TITLE.resume)).toBeFocused();
  await expect(row(page, 2)).toContainText(PLACE.empty);
  expect(await textIn(page, 2)).toBeNull();
});

test("a tab is told when another game takes the place of its own", async ({ page, context }) => {
  await keep(page, { 1: writeSave(game("One")) });
  const other = await context.newPage();
  await other.goto("/");
  await button(page, TITLE.resume).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await button(other, /^More/).click();
  await other
    .getByLabel(new RegExp(`^${PLACE.replace}`))
    .setInputFiles(file(writeSave(game("Other"))));
  await settled(other);
  await button(other, PLACE.replaceYes).click();
  await expect(page.getByText(NOTICE.savedReplaced)).toBeVisible();
  await page.goto("/");
  await expect(row(page, 1)).toContainText("Other");
});

test("the title page keeps up with other tabs, and never acts on what has changed", async ({
  page,
  context,
}) => {
  await keep(page, { 1: writeSave(game("One")) });
  const other = await context.newPage();
  await other.goto("/");
  await button(page, /^More/).click();
  await button(page, /^Delete/).click();
  await settled(page);
  await other.evaluate(([k, t]) => localStorage.setItem(k, t), [
    key(1),
    writeSave(game("Precious")),
  ] as const);
  await expect(row(page, 1)).toContainText("Precious");
  await button(page, PLACE.deleteYes).click();
  await expect(page.getByRole("alert")).toHaveText(PLACE.changed);
  expect(await textIn(page, 1)).toContain("Precious");
  await settled(page);
  // The same game, further on, is not the one that was asked about either.
  await button(page, /^Delete/).click();
  await settled(page);
  await other.evaluate(([k, t]) => localStorage.setItem(k, t), [
    key(1),
    writeSave({ ...game("Precious"), tick: ticksIn(89) }),
  ] as const);
  await expect(row(page, 1)).toContainText("Day 90");
  await button(page, PLACE.deleteYes).click();
  await expect(page.getByRole("alert")).toHaveText(PLACE.changed);
  expect(await textIn(page, 1)).toContain("Precious");
  // And all of it can go at once.
  await settled(page);
  await other.evaluate((k) => {
    sessionStorage.setItem("kept", localStorage.getItem(k) ?? "");
    localStorage.clear();
  }, key(1));
  await expect(row(page, 1)).toHaveCount(0);
  await other.evaluate(
    (k) => localStorage.setItem(k, sessionStorage.getItem("kept") ?? ""),
    key(1),
  );
  await expect(row(page, 1)).toContainText("Precious");
  await settled(page);
  // A new one goes round whatever has turned up meanwhile.
  await other.evaluate(([k, t]) => localStorage.setItem(k, t), [
    key(2),
    writeSave(game("Second")),
  ] as const);
  await button(page, TITLE.start).click();
  await expect(page.getByTestId("status")).toBeVisible();
  expect(await textIn(page, 2)).toContain("Second");
  expect(await textIn(page, 3)).not.toBeNull();
});

test("when the browser is full it says so, and every game is as it was", async ({ page }) => {
  await keep(page, { 1: writeSave(game("One")) });
  const free = await page.evaluate(() => {
    // Fill what is left, by halves, and leave room for a word or two.
    let n = 0;
    for (let size = 2 ** 24; size >= 256; size /= 2) {
      try {
        localStorage.setItem(`fill:${size}`, "x".repeat(size));
        n += size;
      } catch {}
    }
    return n;
  });
  expect(free).toBeGreaterThan(1_000_000);
  const before = await textIn(page, 1);
  await button(page, /^More/).click();
  await button(page, /^Copy/).click();
  await expect(page.getByRole("alert")).toHaveText(PLACE.noRoom);
  await expect(row(page, 2)).toContainText(PLACE.empty);
  await shot(page, "no-room");
  await settled(page);
  await button(page, TITLE.start).click();
  await expect(page.getByText(NOTICE.saveFull)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alert")).toHaveText(NOTICE.saveFull);
  await expect(button(page, HUD.abandon)).toBeVisible();
  expect(await textIn(page, 1)).toBe(before);
  expect(await textIn(page, 2)).toBeNull();
});

test("somebody new sees only what they need", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(PLACE.allEmpty(5))).toBeVisible();
  await expect(page.getByRole("list")).toHaveCount(0);
  await expect(button(page, TITLE.resume)).toHaveCount(0);
  await shot(page, "new");
});
