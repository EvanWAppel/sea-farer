import { expect, type Locator, type Page, test } from "@playwright/test";
import { buildVersion } from "../scripts/releases";
import { HUD, TITLE } from "../src/content/text";
import { newGame } from "../src/sim/game";
import { writeSave } from "../src/sim/save";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const WORDS = TITLE.version(buildVersion());
const version = (page: Page) => page.getByText(WORDS, { exact: true });
const menu = (page: Page) => page.getByRole("dialog", { name: HUD.menu });
const key = (place: number) => (place === 1 ? "sea-farer:save" : `sea-farer:save:${place}`);

/** The title page with this many games kept, at this size of text. */
async function title(page: Page, games: number, text: number): Promise<void> {
  const saves = Array.from(
    { length: games },
    (_, i) =>
      [key(i + 1), writeSave(newGame(`Game ${i + 1}`), Date.UTC(2026, 11, 28, 9, i))] as const,
  );
  await page.goto("/");
  await page.evaluate(
    ([all, settings]) => {
      localStorage.clear();
      for (const [k, save] of all) localStorage.setItem(k, save);
      localStorage.setItem("sea-farer:settings", settings);
    },
    [saves, JSON.stringify({ text })] as const,
  );
  await page.reload();
}

/** What is wrong with how the version is set out, if anything is. */
const trouble = (line: Locator) =>
  line.evaluate((el) => {
    const wrong: string[] = [];
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
    const box = el.getBoundingClientRect();
    // Scrolled to, it can be a part of a pixel out.
    const [wide, tall] = [innerWidth + 1, innerHeight + 1];
    if (box.left < -1 || box.right > wide || box.top < -1 || box.bottom > tall)
      wrong.push("it is off the screen");
    if (el.scrollWidth > el.clientWidth + 1) wrong.push("it is cut short");
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    if (top !== el) wrong.push(`it is under ${top?.tagName}.${top?.getAttribute("class")}`);
    const size = Number.parseFloat(getComputedStyle(el).fontSize);
    const usual = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (size >= usual) wrong.push(`it isn't small: ${size}px of ${usual}px`);
    if (size < 12) wrong.push(`it is too small to read: ${size}px`);
    if (Number(getComputedStyle(el).opacity) < 1) wrong.push("it is faint");
    if (el.closest("[aria-hidden=true]")) wrong.push("it is kept from a screen reader");
    for (let up: Element | null = el; up; up = up.parentElement)
      if (up.scrollWidth > up.clientWidth + 1 && getComputedStyle(up).display !== "inline")
        wrong.push(`${up.tagName}.${up.getAttribute("class")} is too wide`);
    return wrong;
  });

/** How much of this has to be scrolled to. */
const hidden = (box: Locator) => box.evaluate((el) => el.scrollHeight - el.clientHeight);

test("the title page says which build this is, and so does the menu", async ({ page }) => {
  // Whatever the number is, so that a new one is changed in two places and not three.
  expect(WORDS).toMatch(/^Version \d+\.\d+\.\d+$/);
  await page.goto("/");
  await expect(version(page)).toBeVisible();
  await open(page, newGame("Trivet Major"));
  await expect(version(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu(page).getByText(WORDS, { exact: true })).toBeVisible();
});

test("the menu says which build this is in a fight as well", async ({ page }) => {
  const game = newGame("Trivet Major");
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, gear: ["muskets"], hands: 4 });
  joinBattle(game, addBoat(game, "pirate"), { at: { q: -8, r: 3 }, facing: 3 });
  await open(page, game, "turn");
  await page.keyboard.press("Escape");
  await expect(menu(page).getByText(WORDS, { exact: true })).toBeVisible();
});

for (const [name, width, height, text] of [
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 720, 200],
  // What the page is told when the browser is zoomed to 200%.
  ["zoom-200", 640, 360, 100],
] as const) {
  for (const games of [0, 1, 5]) {
    test(`the version fits on the title page with ${games} games kept: ${name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await title(page, games, text);
      await expect(version(page)).toBeVisible();
      // The whole page could be seen at once at this size before, and still can.
      if (name === "1024x700") expect(await hidden(page.locator(".title"))).toBe(0);
      expect(await trouble(version(page))).toEqual([]);
      await page.screenshot({ path: `shots/version-title-${games}-${name}.png` });
    });
  }

  test(`the version fits in the menu: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(
      (settings) => localStorage.setItem("sea-farer:settings", settings),
      JSON.stringify({ text }),
    );
    await open(page, newGame("Trivet Major"));
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeVisible();
    // The command page ends its action column with the version, beside the key guide.
    if (name === "1024x700")
      for (const button of await menu(page).getByRole("button").all())
        await expect(button).toBeInViewport({ ratio: 1 });
    expect(await trouble(menu(page).getByText(WORDS, { exact: true }))).toEqual([]);
    await expect(menu(page).locator(".menu-actions > :last-child")).toHaveText(WORDS);
    await page.screenshot({ path: `shots/version-menu-${name}.png` });
  });
}
