import { expect, type Page, test } from "@playwright/test";
import { LESSON_IDS } from "../src/content/lessons";
import { TEST_WORDS } from "../src/content/test-games";
import { HUD } from "../src/content/text";
import { writeSave } from "../src/sim/save";
import { ticksIn } from "../src/sim/state";
import { goTo, SCREENS, type Screen } from "./screens";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const TEST = "sea-farer:test:save";
const label = (page: Page) => page.getByTestId("test-game");

/** Settings from an earlier visit: no lessons, which a test of something else can do without. */
const choose = (page: Page, some: object = {}) =>
  page.addInitScript(
    (text) => localStorage.setItem("sea-farer:settings", text),
    JSON.stringify({ lessons: false, ...some }),
  );

/**
 * The same screen in a test game. A test game's file opens nowhere, so it is put where the test
 * game is kept and carried on with from the title page.
 */
async function goToTest(page: Page, { game, waitFor = "status", keys = [], settle = 0 }: Screen) {
  const made = game();
  const nextEvent = Math.max(made.nextEvent, made.tick + ticksIn(5));
  const text = writeSave({ ...made, testing: true, taught: LESSON_IDS, nextEvent });
  await page.goto("/?test");
  await page.evaluate(([key, save]) => localStorage.setItem(key, save), [TEST, text] as const);
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`^${TEST_WORDS.resume}`) }).click();
  await expect(page.getByTestId(waitFor)).toBeVisible();
  // What comes up by itself takes no answer at first.
  await page.waitForTimeout(450);
  for (const key of keys) await page.keyboard.press(key);
  await page.waitForTimeout(settle);
}

/** How the label sits on the page, and what with words on it, or to be pressed, is under it. */
const sits = (page: Page) =>
  label(page).evaluate((el: HTMLElement) => {
    const box = el.getBoundingClientRect();
    const crosses = (o: DOMRect) =>
      o.width > 0 &&
      o.height > 0 &&
      o.left < box.right - 0.5 &&
      box.left < o.right - 0.5 &&
      o.top < box.bottom - 0.5 &&
      box.top < o.bottom - 0.5;
    /** What can be seen of a box, once whatever scrolls it has cut it off. */
    const inSight = (of: Element, o: DOMRect): DOMRect => {
      let { left, top, right, bottom } = o;
      for (let up = of.parentElement; up; up = up.parentElement) {
        if (getComputedStyle(up).overflow === "visible") continue;
        const cut = up.getBoundingClientRect();
        left = Math.max(left, cut.left);
        top = Math.max(top, cut.top);
        right = Math.min(right, cut.right);
        bottom = Math.min(bottom, cut.bottom);
      }
      return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
    };
    const shown = (other: Element) =>
      !el.contains(other) &&
      other.checkVisibility({ visibilityProperty: true, opacityProperty: true });

    // Whatever can be pressed or filled in, and every word on the page.
    const under: string[] = [];
    const controls = "button, a, input, select, textarea, summary, label, [role='tab'], [tabindex]";
    for (const control of document.querySelectorAll(controls))
      if (shown(control) && crosses(inSight(control, control.getBoundingClientRect())))
        under.push(control.outerHTML.slice(0, 80));
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = words.nextNode(); node; node = words.nextNode()) {
      const parent = node.parentElement;
      if (!parent || !node.textContent?.trim() || !shown(parent)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some((rect) => crosses(inSight(parent, rect))))
        under.push(`"${node.textContent.trim().slice(0, 60)}"`);
    }

    const middle = [box.x + box.width / 2, box.y + box.height / 2] as const;
    return {
      lines: el.getClientRects().length,
      cut: el.scrollWidth > el.clientWidth + 1,
      takesClicks:
        document.elementFromPoint(...middle) === el ||
        getComputedStyle(el).pointerEvents !== "none",
      under,
    };
  });

/** The colour of one point of the page as it is drawn, whatever would take a click there. */
async function colourAt(page: Page, x: number, y: number): Promise<string> {
  const clip = { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 };
  const shot = await page.screenshot({ clip, animations: "disabled" });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext(
      "2d",
    );
    if (!pen) throw new Error("no canvas to read a picture with");
    pen.drawImage(image, 0, 0);
    const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  }, shot.toString("base64"));
}

/**
 * Whether the label is drawn over everything else. Under a dialog it would be the dialog's colour,
 * and under the shade behind one it would be darker. Asking what is at a point can't tell: behind
 * an open dialog nothing answers, and the label never does.
 */
async function isOnTop(page: Page): Promise<boolean> {
  const box = await label(page).boundingBox();
  if (!box) return false;
  const own = await label(page).evaluate((el) => getComputedStyle(el).backgroundColor);
  // Either end, in the space beside the words.
  const ends = [box.x + 3, box.x + box.width - 3];
  const seen = await Promise.all(ends.map((x) => colourAt(page, x, box.y + box.height / 2)));
  return seen.every((colour) => colour === own);
}

/** The screens a test game is played on. The title is no part of one. */
const PLAYED = {
  sea: SCREENS.sea,
  "sea-busy": SCREENS["sea-busy"],
  chart: SCREENS.chart,
  harbour: { game: SCREENS["home-ship"].game, keys: ["KeyF"] },
  market: { game: SCREENS.market.game, keys: ["KeyF"] },
  fight: SCREENS.duel,
  "fight-of-several": SCREENS.company,
  spoils: SCREENS.spoils,
  meeting: SCREENS.meeting,
  tale: SCREENS.tale,
  "level-card": SCREENS["level-card"],
  menu: SCREENS.menu,
  "menu-in-a-fight": { ...SCREENS.duel, keys: ["Escape"] },
  islands: SCREENS.empire,
  // Pages that fill the window, edge to edge.
  question: SCREENS.question,
  epilogue: SCREENS.epilogue,
} as const satisfies Record<string, Screen>;

const SIZES = [
  ["1280x800", 1280, 800, 100],
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 720, 200],
] as const;

for (const [name, screen] of Object.entries(PLAYED) as [string, Screen][])
  for (const [size, width, height, text] of SIZES)
    test(`a test game says so over everything: ${name}, ${size}`, async ({ page }) => {
      // A planet a hundred days on takes a while to make.
      if (name === "chart") test.slow();
      await page.setViewportSize({ width, height });
      await choose(page, { text });
      await goToTest(page, screen);
      await page.screenshot({
        path: `shots/test-label-${name}-${size}.png`,
        animations: "disabled",
      });
      await expect(label(page)).toHaveCount(1);
      await expect(label(page)).toHaveText(TEST_WORDS.mark);
      await expect(label(page)).toBeVisible();
      await expect(label(page)).toBeInViewport({ ratio: 1 });
      expect(await sits(page)).toEqual({ lines: 1, cut: false, takesClicks: false, under: [] });
      expect(await isOnTop(page)).toBe(true);
    });

for (const name of ["sea", "fight"] as const)
  test(`the label is words to a screen reader, there once and never announced: ${name}`, async ({
    page,
  }) => {
    await choose(page);
    await goToTest(page, PLAYED[name]);
    // What a screen reader is given of the page has the words in it, as words, and once.
    const told = await page.locator("body").ariaSnapshot();
    expect(told.match(/test game/gi)).toHaveLength(1);
    expect(told).toMatch(/^- paragraph: test game$/im);
    const how = await label(page).evaluate((el) => ({
      hidden: el.closest("[aria-hidden='true'], [inert]") !== null,
      live: el.closest("[aria-live], [role='status'], [role='alert'], [role='log']") !== null,
      named: el.getAttribute("aria-label"),
      focus: el.tabIndex,
    }));
    expect(how).toEqual({ hidden: false, live: false, named: null, focus: -1 });
    // The keyboard never stops on it, from the first thing on the page to the last.
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      expect(await label(page).evaluate((el) => el.contains(document.activeElement))).toBe(false);
    }
  });

test("what is under the label can still be pressed", async ({ page }) => {
  await choose(page);
  await goToTest(page, SCREENS.sea);
  const box = await label(page).boundingBox();
  if (!box) throw new Error("no label");
  // A click on it goes to the sea underneath, and puts nothing else in the keyboard's way.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: HUD.menu })).toBeVisible();
});

for (const name of [
  "sea",
  "chart",
  "harbour",
  "fight",
  "meeting",
  "tale",
  "level-card",
  "menu",
] as const)
  test(`a real game never says it is a test game: ${name}`, async ({ page }) => {
    if (name === "chart") test.slow();
    await choose(page);
    await goTo(page, PLAYED[name]);
    await expect(label(page)).toHaveCount(0);
    await expect(page.getByText(TEST_WORDS.mark)).toHaveCount(0);
  });

test("nor does the title page, on the way out of a test game", async ({ page }) => {
  await choose(page);
  await goToTest(page, SCREENS.menu);
  await page.getByRole("button", { name: HUD.quit }).click();
  await expect(page.getByRole("button", { name: TEST_WORDS.begin })).toBeVisible();
  await expect(label(page)).toHaveCount(0);
});
