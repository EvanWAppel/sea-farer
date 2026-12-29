import { expect, type Page, test } from "@playwright/test";
import { HULLS } from "../src/content/hulls";
import { LEVEL_CARD, QUEUE, QUEUE_BARS, QUEUE_WORDS } from "../src/content/levels";
import { PLACE } from "../src/content/place-words";
import { TEST_GAME, TEST_WORDS } from "../src/content/test-games";
import { HUD, TITLE } from "../src/content/text";
import { newGame } from "../src/sim/game";
import { writeSave } from "../src/sim/save";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

const REAL = "sea-farer:save";
const TEST = "sea-farer:test:save";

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

/** Settings from an earlier visit: no lessons, which a test of something else can do without. */
const choose = (page: Page, some: object = {}) =>
  page.addInitScript(
    (text) => localStorage.setItem("sea-farer:settings", text),
    JSON.stringify({ lessons: false, ...some }),
  );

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
  await expect(tests(page)).toContainText(TEST_WORDS.about);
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
  await expect(page.getByTestId("player-level")).toHaveText("Level 1");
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
  await expect(page.getByTestId("player-level")).toHaveText("Level 2");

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
  await expect(page.getByTestId("player-level")).toHaveText("Level 2");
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

test("a save file opens only as what it is", async ({ page }) => {
  await choose(page);
  await page.goto("/?test");
  await page.evaluate(() => localStorage.clear());
  // A test game's file is no real game, wherever a real one is asked for.
  await page.getByLabel(TITLE.open).setInputFiles(file(writeSave(newGame("Tilt Minor", true))));
  await expect(page.getByRole("alert")).toHaveText(TEST_WORDS.isTest);
  await expect(page.getByTestId("status")).toHaveCount(0);
  expect(await kept(page, REAL)).toBeNull();
  // And a real game put where the test game is kept is not carried on with as one.
  await page.evaluate(([key, text]) => localStorage.setItem(key, text), [
    TEST,
    writeSave(newGame("Brim Major")),
  ] as const);
  await page.reload();
  await expect(tests(page)).toContainText(TEST_WORDS.bad(TEST_WORDS.isReal));
  await expect(button(page, new RegExp(`^${TEST_WORDS.resume}`))).toHaveCount(0);
});

for (const [name, width, height, text] of [
  ["1024x700", 1024, 700, 100],
  ["text-200", 1280, 720, 200],
] as const)
  test(`the mark is on the HUD, on one line, covering nothing and covered by nothing: ${name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await choose(page, { text });
    await begin(page);
    const label = mark(page);
    await expect(label).toHaveText(TEST_WORDS.mark);
    await expect(label).toBeInViewport({ ratio: 1 });
    const seen = await label.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      const others = [
        ...document.querySelectorAll(
          ".hud header > .card:first-child > *, .hud header nav, .notices > *",
        ),
      ].filter((other) => !other.contains(el) && other.getBoundingClientRect().width > 0);
      const overlaps = others.filter((other) => {
        const o = other.getBoundingClientRect();
        return o.x < box.right && box.x < o.right && o.y < box.bottom && box.y < o.bottom;
      });
      return {
        lines: el.getClientRects().length,
        tall: box.height / Number.parseFloat(getComputedStyle(el).fontSize),
        uncovered: top === el,
        overlaps: overlaps.map((other) => other.outerHTML.slice(0, 60)),
        cut: el.scrollWidth > el.clientWidth + 1,
      };
    });
    expect(seen.lines).toBe(1);
    // One line of text is about one and a fifth times as tall as its letters; two would be twice that.
    expect(seen.tall).toBeLessThan(1.8);
    expect(seen).toMatchObject({ uncovered: true, overlaps: [], cut: false });
    // The card it is on is not cut off, and the toolbar is still on one row, all of it in sight.
    const card = page.locator(".hud header > .card").first();
    expect(
      await card.evaluate(
        (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
      ),
    ).toBe(false);
    await expect(card).toBeInViewport({ ratio: 1 });
    const rows = await page.evaluate(() => {
      const tops = [...document.querySelectorAll(".hud header nav button")].map((b) =>
        Math.round(b.getBoundingClientRect().top),
      );
      return new Set(tops).size;
    });
    expect(rows).toBe(1);
    const nav = await page.locator(".hud header nav").boundingBox();
    expect((nav?.x ?? -1) >= 0 && (nav?.x ?? 0) + (nav?.width ?? 0) <= width).toBe(true);
    // The mark makes the card no wider, so the toolbar is beside it where a real game has it there.
    const first = await card.boundingBox();
    if (text === 100) expect(Math.abs((nav?.y ?? 0) - (first?.y ?? 99))).toBeLessThanOrEqual(1);
    await expect(page.getByTestId("player-level")).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("region")).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `shots/test-games-hud-${name}.png`, animations: "disabled" });

    // The menu's button for a level can be brought into sight whole, and makes the menu no wider.
    await page.keyboard.press("Escape");
    const menu = page.getByRole("dialog", { name: HUD.menu });
    const up = menu.getByRole("button", { name: TEST_WORDS.levelUp(2) });
    await up.scrollIntoViewIfNeeded();
    await expect(up).toBeInViewport({ ratio: 1 });
    expect(await menu.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `shots/test-games-menu-${name}.png`, animations: "disabled" });
  });
