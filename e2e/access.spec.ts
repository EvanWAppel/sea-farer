import { expect, type Locator, type Page, test } from "@playwright/test";
import { BATTLE } from "../src/content/fight-words";
import { EPILOGUE } from "../src/content/hub-words";
import { HELP, LESSON_CARD, LESSONS } from "../src/content/lessons";
import { ACTIONS, SETTINGS } from "../src/content/settings-words";
import { HUD, SITE } from "../src/content/text";
import { newGame } from "../src/sim/game";
import { hubGame } from "../test/helpers/hub";
import { gameInPort } from "../test/helpers/ports";
import { open } from "./open";
import { goTo, SCREENS, type Screen } from "./screens";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 720 });
});
test.afterEach(() => expect(errors).toEqual([]));

const WORDS = SETTINGS.keys;
/** Settings stored by an earlier visit, unless this page has stored some since. */
const choose = (page: Page, some: object) =>
  page.addInitScript((text) => {
    if (!localStorage.getItem("sea-farer:settings"))
      localStorage.setItem("sea-farer:settings", text);
  }, JSON.stringify(some));
const dialog = (page: Page, name: string) => page.getByRole("dialog", { name });
const sheet = (page: Page) => dialog(page, SETTINGS.title);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const action = (page: Page, set: "sea" | "fight", code: string) =>
  sheet(page).locator(`[data-action="${set}-${code}"]`);
const said = (page: Page) => sheet(page).getByTestId("keys-said");
const status = (page: Page) => page.getByTestId("status");

/** Press Tab until the keyboard is there, as somebody without a mouse has to. */
async function tabTo(page: Page, to: Locator): Promise<void> {
  for (let i = 0; i < 90; i++) {
    if (await to.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab never gets there");
}
async function toSettings(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await tabTo(page, button(page, SETTINGS.title));
  await page.keyboard.press("Enter");
  await expect(sheet(page)).toBeVisible();
}

test("a key is moved by keyboard alone, and is the new one everywhere from then on", async ({
  page,
}) => {
  test.slow();
  const game = newGame("Trivet Major");
  await open(page, game);
  await expect(status(page)).toHaveText(HUD.anchored);
  await toSettings(page);

  // The anchor goes on Z, which did nothing.
  await tabTo(page, action(page, "sea", "KeyE"));
  await page.keyboard.press("Enter");
  await expect(said(page)).toHaveText(WORDS.asks(ACTIONS.sea.KeyE));
  await page.keyboard.press("KeyZ");
  await expect(said(page)).toHaveText(WORDS.moved(ACTIONS.sea.KeyE, "Z"));
  await expect(action(page, "sea", "KeyE")).toBeFocused();
  // And then on W, which had something to do. That goes to Z.
  await page.keyboard.press("Enter");
  await page.keyboard.press("KeyW");
  await expect(said(page)).toHaveText(WORDS.swapped(ACTIONS.sea.KeyE, "W", ACTIONS.sea.KeyW, "Z"));
  await expect(action(page, "sea", "KeyW")).toHaveAccessibleName(WORDS.move(ACTIONS.sea.KeyW, "Z"));
  await page.screenshot({ path: "shots/access-keys.png", animations: "disabled" });

  // The menu says so, and everything there is to press in it is in sight.
  await page.keyboard.press("Escape");
  const menu = dialog(page, HUD.menu);
  await expect(menu.locator("dt", { hasText: "Z / S" })).toBeVisible();
  for (const b of await menu.getByRole("button").all())
    await expect(b).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "shots/access-menu.png", animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  // E does nothing now, W weighs anchor and Z sets sail.
  await page.keyboard.press("KeyE");
  await page.waitForTimeout(250);
  await expect(status(page)).toHaveText(HUD.anchored);
  await page.keyboard.press("KeyW");
  await expect(status(page)).not.toHaveText(HUD.anchored);
  await page.keyboard.press("KeyZ");
  await expect(status(page)).toHaveText(new RegExp(`${HUD.sails[1]}|${HUD.slack}`));

  // A new visit remembers.
  await page.reload();
  await page.getByRole("button", { name: SETTINGS.title }).click();
  await expect(action(page, "sea", "KeyE")).toContainText("W");
});

test("Escape gets out of moving a key, and keys that can't be used are refused", async ({
  page,
}) => {
  await open(page, newGame("Trivet Major"));
  await toSettings(page);
  await action(page, "sea", "KeyE").click();
  for (const key of ["Space", "ArrowUp"]) {
    await page.keyboard.press(key);
    await expect(said(page)).toHaveText(WORDS.fixed);
  }
  await page.keyboard.press("F7");
  await expect(said(page)).toHaveText(WORDS.unfit);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeVisible();
  await expect(said(page)).toHaveText(WORDS.left(ACTIONS.sea.KeyE, "E"));
  await expect(action(page, "sea", "KeyE")).toContainText("E");
  // The next Escape is an ordinary one again.
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toBeHidden();
  await expect(dialog(page, HUD.menu)).toBeVisible();
});

test("every key goes back once that is asked twice", async ({ page }) => {
  const swapped = { KeyE: "KeyR", KeyR: "KeyE" };
  await choose(page, { keys: { sea: swapped, fight: swapped } });
  await page.goto("/");
  await button(page, SETTINGS.title).click();
  await expect(action(page, "sea", "KeyE")).toContainText("R");
  await button(page, WORDS.reset.name).click();
  await button(page, WORDS.reset.keep).click();
  await expect(action(page, "sea", "KeyE")).toContainText("R");
  await button(page, WORDS.reset.name).click();
  await button(page, WORDS.reset.sure).click();
  await expect(action(page, "sea", "KeyE").locator("kbd")).toHaveText("E");
  await expect(action(page, "fight", "KeyE").locator("kbd")).toHaveText("E");
  await expect(said(page)).toHaveText(WORDS.reset.done);
});

/** The anchor on R, and the first choice of a card on J. */
const MOVED = {
  keys: { sea: { KeyE: "KeyR", KeyR: "KeyE", Digit1: "KeyJ", KeyJ: "Digit1" }, fight: {} },
};
test("a button at sea shows the key that has been moved, and it works", async ({ page }) => {
  await choose(page, MOVED);
  // Alongside the hub, under sail.
  const hub = SCREENS["sea-hub"].game();
  hub.ship.anchored = false;
  await open(page, hub);
  await expect(button(page, `${SITE.anchor} (R)`).first()).toBeVisible();
  await page.keyboard.press("KeyR");
  await expect(status(page)).toHaveText(HUD.anchored);
});

test("a choice on a card shows the key that has been moved, and takes it", async ({ page }) => {
  await choose(page, MOVED);
  await goTo(page, SCREENS.tale);
  const first = page.getByRole("dialog").locator(".choice").first();
  await expect(first.locator("kbd")).toHaveText("J");
  await expect(first).toHaveAttribute("aria-keyshortcuts", "J");
  // The old one does nothing any more.
  await page.keyboard.press("Digit1");
  await page.waitForTimeout(150);
  await expect(first).toBeVisible();
  await page.keyboard.press("KeyJ");
  await expect(page.getByTestId("came")).toBeVisible();
});

test("a fight has keys of its own to move", async ({ page }) => {
  const fight = { Digit4: "KeyB", KeyB: "Digit4" };
  await choose(page, { keys: { sea: { KeyQ: "KeyE", KeyE: "KeyQ" }, fight } });
  await goTo(page, SCREENS.duel);
  const brace = button(page, /^Brace/);
  await expect(brace.locator("kbd")).toHaveText("B");
  // What is moved at sea stays put here.
  await expect(button(page, /^Left/).locator("kbd")).toHaveText("Q");
  await page.keyboard.press("Digit4");
  await expect(page.getByTestId("turn")).toContainText(BATTLE.ready);
  await page.keyboard.press("KeyB");
  await expect(page.getByTestId("turn")).toContainText(BATTLE.acted);
});

test("whatever is opened over a fight goes by the fight's keys", async ({ page }) => {
  const sea = { KeyJ: "KeyX", KeyX: "KeyJ", KeyQ: "KeyZ", KeyZ: "KeyQ" };
  const fight = { KeyJ: "KeyR", KeyR: "KeyJ", KeyQ: "KeyB", KeyB: "KeyQ" };
  await choose(page, { keys: { sea, fight } });
  await goTo(page, SCREENS.duel);
  await page.keyboard.press("Escape");
  const menu = dialog(page, HUD.menu);
  await expect(menu.locator("dt", { hasText: "B / E" })).toBeVisible();
  await expect(menu.locator("dt", { hasText: /^R$/ })).toBeVisible();
  await button(page, SETTINGS.title).click();
  await expect(sheet(page)).toContainText(SETTINGS.sound.muted.replace("(J)", "(R)"));
  await page.keyboard.press("Escape");
  await button(page, HELP.title).click();
  const help = dialog(page, HELP.title);
  await help.getByRole("checkbox", { name: HELP.showAll }).check();
  await expect(help).toContainText(LESSONS.moving.text.replace("(Q)", "(B)"));
});

test("asking for a key ends when the keyboard or the mouse goes elsewhere", async ({ page }) => {
  await open(page, newGame("Trivet Major"));
  await toSettings(page);
  const waiting = sheet(page).locator("[data-waiting]");
  // Whichever is asked for next, the first click on it counts.
  const codes = Object.keys(ACTIONS.sea).slice(0, 12);
  for (const code of codes) {
    await action(page, "sea", code).click();
    await expect(waiting).toHaveCount(1);
    await expect(action(page, "sea", code)).toHaveAttribute("data-waiting", "true");
  }
  // Shift is on the way to something else, and not an answer.
  const before = await said(page).textContent();
  await page.keyboard.press("Shift");
  await expect(waiting).toHaveCount(1);
  expect(await said(page).textContent()).toBe(before);
  await page.keyboard.press("Tab");
  await expect(waiting).toHaveCount(0);
  await page.keyboard.press("KeyR");
  await expect(action(page, "sea", codes.at(-1) as string).locator("kbd")).not.toHaveText("R");
});

/** The names of everything animated or with a transition, where that takes any time. */
const moving = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("*")].flatMap((el) => {
      const { animationName, transitionDuration } = getComputedStyle(el);
      const slides = transitionDuration.split(",").some((d) => Number.parseFloat(d) > 0);
      return animationName !== "none" || slides
        ? [`${el.tagName}.${el.getAttribute("class")}`]
        : [];
    }),
  );

test("lessons, help and the sound go by the keys that have been moved", async ({ page }) => {
  const sea = {
    KeyW: "KeyR",
    KeyR: "KeyW",
    KeyL: "KeyX",
    KeyX: "KeyL",
    KeyJ: "KeyZ",
    KeyZ: "KeyJ",
  };
  await choose(page, { keys: { sea, fight: {} } });
  await open(page, newGame("Trivet Major"), "status", []);
  const lesson = page.getByTestId("lesson");
  await expect(lesson).toContainText("(R) puts up more sail, (S) takes some in");
  await expect(lesson.getByRole("button", { name: `${LESSON_CARD.done} (X)` })).toBeVisible();
  await page.keyboard.press("KeyL");
  await expect(lesson).toBeVisible();
  await page.keyboard.press("KeyX");
  await expect(lesson).toHaveCount(0);

  const off = page.getByText(SETTINGS.sound.isOff, { exact: true });
  await page.keyboard.press("KeyJ");
  await expect(off).toHaveCount(0);
  await page.keyboard.press("KeyZ");
  await expect(off).toBeVisible();

  await page.keyboard.press("Escape");
  await button(page, HELP.title).click();
  const help = dialog(page, HELP.title);
  await expect(help).toContainText("(R) puts up more sail");
  await expect(help.locator("dl.keys").first().locator("dt", { hasText: /^Z$/ })).toBeVisible();
  // In a fight they are where they were.
  await expect(help.locator("dl.keys").last().locator("dt", { hasText: /^J$/ })).toBeVisible();
});

test("the key for the sound can be moved, and given away, without turning it off", async ({
  page,
}) => {
  await open(page, newGame("Trivet Major"));
  await toSettings(page);
  await expect(sheet(page).getByLabel(SETTINGS.sound.muted)).not.toBeChecked();
  await action(page, "sea", "KeyE").click();
  await page.keyboard.press("KeyJ");
  await expect(said(page)).toHaveText(WORDS.swapped(ACTIONS.sea.KeyE, "J", ACTIONS.sea.KeyJ, "E"));
  await expect(
    sheet(page).getByRole("checkbox", { name: "No sound at all (E)" }),
  ).not.toBeChecked();
  await page.keyboard.press("KeyE");
  await expect(sheet(page).getByRole("checkbox", { name: "No sound at all (E)" })).toBeChecked();
});

test("with less motion nothing on the page moves by itself, whatever the computer says", async ({
  page,
}) => {
  await goTo(page, SCREENS.machine);
  expect(await moving(page)).not.toEqual([]);
  // By the computer, for as long as the game is set to go by that.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => moving(page)).toEqual([]);
  const motion = async (name: string) => {
    await toSettings(page);
    await sheet(page).getByRole("radio", { name }).check();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
  };
  await motion(SETTINGS.looks.motions.all);
  expect(await moving(page)).not.toEqual([]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await motion(SETTINGS.looks.motions.less);
  expect(await moving(page)).toEqual([]);
});

/**
 * Whatever can't be got to on this page: words cut off where nothing scrolls, words in something that
 * only a mouse could scroll, and buttons under something else.
 */
const outOfReach = (page: Page) =>
  page.evaluate(() => {
    const root =
      document.querySelector("dialog[open]") ?? document.querySelector("#app") ?? document;
    const trouble: string[] = [];
    const nameOf = (el: Element) => `${el.tagName}.${el.getAttribute("class")}`;
    const canStop = "button, a, input, select, summary, [tabindex]";
    for (const el of root.querySelectorAll<HTMLElement>("*")) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
      if (el.closest("svg, .unseen, .file input, option") || !(own || el.matches("button")))
        continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      const what = `${nameOf(el)} “${el.textContent?.trim().slice(0, 30)}”`;
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
      const box = el.getBoundingClientRect();
      const tall = Math.min(box.height, 40);
      if (
        box.left < -1 ||
        box.right > innerWidth + 1 ||
        box.top < -1 ||
        box.top + tall > innerHeight + 1
      )
        trouble.push(`${what} is off the screen`);
      for (let up = el.parentElement; up; up = up.parentElement) {
        const { overflowY, overflowX } = getComputedStyle(up);
        const isTall = up.scrollHeight > up.clientHeight + 1 && up.clientHeight > 0;
        if (isTall && /auto|scroll/.test(overflowY)) {
          const reaches = up.matches("[tabindex]") || up.querySelector(canStop) !== null;
          if (!reaches) trouble.push(`${what} can't be scrolled to by keyboard, in ${nameOf(up)}`);
        }
        if (
          isTall &&
          overflowY === "hidden" &&
          up.matches("html, body, #app, dialog, .card, .battle")
        )
          trouble.push(`${what} is cut off in ${nameOf(up)}`);
        if (
          up.scrollWidth > up.clientWidth + 1 &&
          up.clientWidth > 0 &&
          overflowX !== "visible" &&
          !up.matches(".map")
        )
          trouble.push(`${what} makes ${nameOf(up)} too wide`);
      }
      if (el.matches("button")) {
        const [x, y] = [box.x + box.width / 2, box.y + Math.min(box.height / 2, 20)];
        const top = document.elementFromPoint(x, y);
        if (top && !el.contains(top) && !top.contains(el))
          trouble.push(`${what} is under ${nameOf(top)}`);
      }
    }
    return [...new Set(trouble)];
  });

/** Whatever the keyboard can stop on, or that is only a picture, that says nothing to a screen reader. */
const unnamed = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, input, select, canvas, [tabindex='0']")]
      .filter(
        (el) =>
          el.checkVisibility({ visibilityProperty: true }) && !el.closest("[aria-hidden='true']"),
      )
      .filter((el) => {
        const labels = (el as HTMLInputElement).labels ?? [];
        const isControl = el.matches(
          "button, input, select, summary, [role='option'], [role='tab']",
        );
        const says = el.getAttribute("aria-label") || labels.length > 0;
        // The words in a group are its content, and not its name.
        return !says && !(isControl && el.textContent?.trim());
      })
      .map((el) => el.outerHTML.slice(0, 120)),
  );

for (const [name, screen] of Object.entries(SCREENS) as [string, Screen][]) {
  test(`everything on the page can be got to at twice the size: ${name}`, async ({ page }) => {
    await choose(page, { text: 200 });
    await goTo(page, screen);
    await page.waitForTimeout(300);
    expect(await outOfReach(page)).toEqual([]);
    expect(await unnamed(page)).toEqual([]);
  });
}

test("the title and the settings can be got to at twice the size", async ({ page }) => {
  await choose(page, { text: 200 });
  await page.goto("/");
  expect(await outOfReach(page)).toEqual([]);
  await button(page, SETTINGS.title).click();
  await expect(sheet(page)).toBeVisible();
  expect(await outOfReach(page)).toEqual([]);
});

test("at twice the size a stack of notices can be dismissed by keyboard and mouse without scrolling", async ({
  page,
}) => {
  await choose(page, { text: 200 });
  // A cutter can't follow through the deep water round the middle, so its captain says so and turns back.
  const game = hubGame(1);
  for (const { ship } of [...game.captains, ...game.boats]) ship.kind = "cutter";
  // Or a boat asks where to trade first.
  for (const held of game.holdings) Object.assign(held, { link: game.home, linkedAt: held.since });
  await open(page, game);
  const notices = page.getByRole("group", { name: HUD.notices });
  await expect(notices).toContainText("has turned for home");
  await page.getByTestId("pause").click();
  // Ask about the weather while the captain's message is still waiting.
  await page.keyboard.press("KeyX");
  const cards = notices.locator(".notice-tag");
  const shown = notices.locator(".notice-tag:visible");
  await expect(cards.nth(1)).toBeAttached();
  const total = await cards.count();
  const hidden = total - (await shown.count());
  if (hidden > 0)
    await expect(notices.locator(".notice-count")).toHaveText(HUD.waitingNotices(hidden));
  expect(await outOfReach(page)).toEqual([]);
  await expect(notices).toHaveCSS("overflow-y", "visible");
  const close = notices.getByRole("button", { name: HUD.dismiss }).first();
  await tabTo(page, close);
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.hover();
  await page.mouse.wheel(0, 200);
  expect(await notices.evaluate((el) => el.scrollTop)).toBe(0);
  await page.keyboard.press("Enter");
  await expect(cards).toHaveCount(total - 1);
  const next = shown.first().locator("label");
  await expect(next).toBeInViewport({ ratio: 1 });
  await next.click();
  await expect(cards).toHaveCount(total - 2);
  await expect(page.getByTestId("pause")).toHaveAttribute("aria-pressed", "true");
  await expect(status(page)).toHaveText(HUD.anchored);
});

test("a card at sea too tall for its place scrolls by wheel and by keyboard", async ({ page }) => {
  await choose(page, { text: 200 });
  await goTo(page, SCREENS["sea-hub"]);
  const side = page.getByRole("group", { name: HUD.side });
  const go = button(page, /^Go down/);
  const at = () => side.evaluate((el) => el.scrollTop);
  // The first notice takes room from the card, which moves down for it.
  await expect(page.locator(".notices p")).not.toHaveCount(0);
  await expect(go).not.toBeInViewport({ ratio: 1 });
  const { width = 0 } = (await side.boundingBox()) ?? {};
  await side.hover({ position: { x: width / 2, y: 40 } });
  await page.mouse.wheel(0, 200);
  await expect.poll(at).toBeGreaterThan(100);
  await page.mouse.wheel(0, -500);
  await expect.poll(at).toBe(0);

  await tabTo(page, side);
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
  await expect.poll(at).toBeGreaterThan(100);
  // Those were for the card, and not for the sails.
  await expect(status(page)).toHaveText(HUD.anchored);
  // Tab goes to what is in it, and brings that into view.
  await tabTo(page, go);
  await expect(go).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
});

for (const text of [100, 200]) {
  test(`the epilogue can be read to the end by keyboard, at ${text}%`, async ({ page }) => {
    await choose(page, { text });
    await goTo(page, SCREENS.epilogue);
    const epilogue = dialog(page, EPILOGUE.titles.slow);
    await expect(epilogue.getByRole("heading").first()).toBeFocused();
    const last = epilogue.getByTestId("account").locator("dd").last();
    const at = () => epilogue.evaluate((el) => el.scrollTop);
    const toGo = () => epilogue.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
    while ((await toGo()) > 1) {
      const before = await at();
      await page.keyboard.press("PageDown");
      await expect.poll(async () => (await at()) > before || (await toGo()) <= 1).toBe(true);
    }
    await expect(last).toBeInViewport({ ratio: 1 });
    await tabTo(page, epilogue.locator(".choice"));
    await expect(epilogue.locator(".choice")).toBeInViewport({ ratio: 1 });
  });
}

test("on the whole chart nothing that is alongside covers the planet, or is cut off", async ({
  page,
}) => {
  await open(page, gameInPort().game);
  await page.keyboard.press("KeyM");
  await expect(page.locator(".hud[data-chart]")).toBeVisible();
  for (const card of await page.locator(".here > .card").all()) {
    const box = await card.boundingBox();
    // The planet is as wide as the window is tall, and in the middle.
    expect(box?.x).toBeGreaterThan(640 + 340);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(1280);
  }
  for (const b of await page.locator(".here button").all())
    await expect(b).toBeInViewport({ ratio: 1 });
  expect(await outOfReach(page)).toEqual([]);
});

test("the colours and patterns chosen are on the page at once", async ({ page }) => {
  await page.goto("/");
  await button(page, SETTINGS.title).click();
  const inks = () =>
    page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return ["--red", "--glow"].map((name) => style.getPropertyValue(name));
    });
  const [red, glow] = await inks();
  await sheet(page).getByRole("radio", { name: SETTINGS.looks.palettes.clear }).check();
  await expect.poll(async () => (await inks())[0]).not.toBe(red);
  expect((await inks())[1]).not.toBe(glow);
  await sheet(page).getByRole("checkbox", { name: SETTINGS.looks.strong }).check();
  await expect(page.locator("html")).toHaveAttribute("data-patterns", "strong");
  // The browser's own size counts as well.
  const pixels = () =>
    page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
  const before = await pixels();
  await sheet(page).getByRole("radio", { name: "150%" }).check();
  await expect.poll(pixels).toBeCloseTo(before * 1.5);
});

test("at twice the size, the buttons to tick grow too, and asking for a key fits its box", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("sea-farer:settings", '{"text":200}'));
  await page.goto("/");
  await page.getByRole("button", { name: "Settings" }).click();
  const tick = await page.getByRole("checkbox").first().boundingBox();
  expect(tick?.width).toBeGreaterThanOrEqual(24);
  await page.getByRole("button", { name: /Anchor, and get to work/ }).click();
  const spills = await page.locator("[data-waiting] kbd").evaluate((el) => {
    const words = document.createRange();
    words.selectNodeContents(el);
    return words.getBoundingClientRect().right - el.getBoundingClientRect().right;
  });
  expect(spills).toBeLessThanOrEqual(0);
});

test("with stronger patterns a warning has a mark as well as a colour", async ({ page }) => {
  await choose(page, { strong: true });
  const game = newGame("Trivet Major");
  Object.assign(game.ship, { kind: "cutter", hands: 1 });
  await open(page, game);
  const mark = page
    .getByTestId("short")
    .evaluate((el) => getComputedStyle(el, "::before").content.includes("\u25b2"));
  expect(await mark).toBe(true);
});

test("less motion reaches the chart, which opens at once", async ({ page }) => {
  /** How light it is off to the side of the planet, a few frames after the whole chart is asked for. */
  const beyond = async (motion: string) => {
    await page.goto("/");
    await page.evaluate(
      (m) => localStorage.setItem("sea-farer:settings", `{"motion":"${m}"}`),
      motion,
    );
    await open(page, newGame("Trivet Major"));
    return page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM" }));
      for (let i = 0; i < 3; i++) await frame();
      const canvas = document.querySelector("canvas") as HTMLCanvasElement;
      const at = [canvas.width * 0.22, canvas.height * 0.2] as const;
      return canvas.getContext("2d")?.getImageData(...at, 1, 1).data[0] ?? 0;
    });
  };
  expect(await beyond("less")).toBeLessThan(60);
  expect(await beyond("all")).toBeGreaterThan(120);
});

test("a choice in one tab is not undone by another", async ({ page, context }) => {
  await page.goto("/");
  const other = await context.newPage();
  await other.goto("/");
  for (const p of [page, other]) await button(p, SETTINGS.title).click();
  await sheet(page).getByRole("radio", { name: "150%" }).check();
  await expect(sheet(other).getByRole("radio", { name: "150%" })).toBeChecked();
  await sheet(other).getByRole("radio", { name: SETTINGS.looks.palettes.clear }).check();
  await page.reload();
  await button(page, SETTINGS.title).click();
  await expect(sheet(page).getByRole("radio", { name: "150%" })).toBeChecked();
  const clear = sheet(page).getByRole("radio", { name: SETTINGS.looks.palettes.clear });
  await expect(clear).toBeChecked();
});
