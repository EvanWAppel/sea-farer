import { expect, type Locator, type Page, test } from "@playwright/test";
import { DRAWING } from "../src/content/drawing";
import { HARBOUR_LEVELS } from "../src/content/harbour";
import { KEYS } from "../src/content/text";
import { DISC } from "../src/content/tuning";
import { VIEW, VIEW_WORDS } from "../src/content/view";
import { discZoom } from "../src/render/camera";
import { homeRooms } from "../src/render/home";
import { type Game, newGame } from "../src/sim/game";
import { dist, polar, TAU, type Vec } from "../src/sim/geometry";
import { freshStock } from "../src/sim/market";
import { islandById, regionAt } from "../src/sim/world";
import { empireOf } from "../test/helpers/empire";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { noPowers } from "../test/helpers/game";
import { open } from "./open";
import { goTo, SCREENS } from "./screens";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await watchView(page);
});
test.afterEach(() => expect(errors).toEqual([]));

const SCREEN = { width: 1280, height: 800 };
const MIDDLE = { x: SCREEN.width / 2, y: SCREEN.height / 2 };
const WHOLE = discZoom(SCREEN.width, SCREEN.height);
const { start, free, max } = VIEW.zoom;

/** The middle of what the chart shows, in the world's own measure, and how big it shows it. */
interface Seen {
  x: number;
  y: number;
  zoom: number;
}

/** Remember where the chart is looking, a frame at a time. Only the sea itself is drawn to scale. */
const watchView = (page: Page) =>
  page.addInitScript(() => {
    const { setTransform } = CanvasRenderingContext2D.prototype;
    function watched(this: CanvasRenderingContext2D, ...args: number[]) {
      const [a = 1, , , , e = 0, f = 0] = args;
      if (e !== 0 || f !== 0) {
        const { clientWidth, clientHeight } = this.canvas;
        const zoom = a / devicePixelRatio;
        const x = (clientWidth / 2 - e / devicePixelRatio) / zoom;
        const y = (clientHeight / 2 - f / devicePixelRatio) / zoom;
        document.documentElement.dataset.view = JSON.stringify({ x, y, zoom });
      }
      Reflect.apply(setTransform, this, args);
    }
    CanvasRenderingContext2D.prototype.setTransform = watched as typeof setTransform;
  });
const seen = (page: Page) =>
  page.evaluate(() => JSON.parse(document.documentElement.dataset.view ?? "null") as Seen | null);

/**
 * How far the view is from this, in world units, or in thousandths of the zoom if that is further.
 * The chart is drawn to the nearest whole pixel, so a pixel either way is nothing.
 */
const off = (view: Seen | null, want: Seen) =>
  view
    ? Math.max(
        Math.abs(view.x - want.x) - 1 / view.zoom,
        Math.abs(view.y - want.y) - 1 / view.zoom,
        Math.abs(view.zoom / want.zoom - 1) * 1000,
      )
    : Number.POSITIVE_INFINITY;
/** Wait for the view to come to this, and give what it then is. */
async function arrive(page: Page, want: Seen): Promise<Seen> {
  await expect.poll(async () => off(await seen(page), want)).toBeLessThan(0.5);
  return (await seen(page)) as Seen;
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function inMenu(page: Page, check: () => Promise<void>) {
  await page.keyboard.press("Escape");
  await check();
  await page.keyboard.press("Escape");
}
const zoomOut = (page: Page) => button(page, VIEW_WORDS.zoomOut.label);
const zoomIn = (page: Page) => button(page, VIEW_WORDS.zoomIn.label);
const toShip = (page: Page) => button(page, VIEW_WORDS.toShip.label);
/**
 * Out of use, the way the game's buttons are: said to be, and still a button the keyboard can be
 * on. One that was disabled outright would drop the keyboard's place the moment it was.
 */
const expectSpent = async (it: Locator) => {
  await expect(it).toHaveAttribute("aria-disabled", "true");
  await expect(it).not.toHaveAttribute("disabled");
};
const expectReady = (it: Locator) => expect(it).toHaveAttribute("aria-disabled", "false");
const isReady = async (it: Locator) => (await it.getAttribute("aria-disabled")) === "false";

async function drag(page: Page, from: { x: number; y: number }, dx: number, dy: number) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 });
  await page.mouse.up();
}
/** Turn the wheel here, a notch at a time, until the view is as it should be. */
async function wheel(
  page: Page,
  at: { x: number; y: number },
  by: number,
  until: (v: Seen) => boolean,
) {
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < 40; i++) {
    const view = await seen(page);
    if (view && until(view)) return;
    await page.mouse.wheel(0, by);
    await page.waitForTimeout(60);
  }
  throw new Error("the wheel never got there");
}

/** At anchor off home, where nothing moves the ship. */
async function atHome(page: Page): Promise<{ game: Game; ship: Seen }> {
  const game = newGame("Brim Major");
  await open(page, game);
  await expect(page.getByTestId("status")).toHaveText("At anchor");
  const { x, y } = game.ship;
  return { game, ship: await arrive(page, { x, y, zoom: start }) };
}

test("the wheel zooms out to the whole disc, and back in to wherever it points", async ({
  page,
}) => {
  test.slow();
  const { ship } = await atHome(page);
  await expect(page.locator("canvas")).not.toHaveClass(/loose/);
  await inMenu(page, () => expectSpent(toShip(page)));

  // Close in, the ship stays in the middle wherever the pointer is.
  // The taller compass now covers the old point in the lower left. Use open water beside it.
  const water = { x: 420, y: 650 };
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, water)).toBe(
    "CANVAS",
  );
  await wheel(page, water, 30, (v) => v.zoom < (start + free) / 2);
  const close = (await seen(page)) as Seen;
  expect(close.zoom).toBeLessThan(start);
  expect(close.zoom).toBeGreaterThan(free);
  expect(off(close, { ...ship, zoom: close.zoom })).toBeLessThan(0.5);

  await wheel(page, MIDDLE, 400, (v) => v.zoom <= WHOLE * 1.0001);
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
  await expect(button(page, "Close chart")).toBeVisible();
  await inMenu(page, async () => {
    await expectSpent(zoomOut(page));
    await expectReady(toShip(page));
  });
  await page.screenshot({ path: "shots/zoom-whole.png" });

  // Zoomed out, what is under the pointer stays under it.
  const pointer = { x: 900, y: 300 };
  const [dx, dy] = [pointer.x - MIDDLE.x, pointer.y - MIDDLE.y];
  const under = { x: dx / WHOLE, y: dy / WHOLE };
  await wheel(page, pointer, -150, (v) => v.zoom > WHOLE * 2);
  const part = (await seen(page)) as Seen;
  expect(part.zoom).toBeLessThan(free);
  // To the pixel, which this far out is a good many world units.
  expect(Math.abs(part.x + dx / part.zoom - under.x)).toBeLessThan(1 / part.zoom + 0.5);
  expect(Math.abs(part.y + dy / part.zoom - under.y)).toBeLessThan(1 / part.zoom + 0.5);
  await inMenu(page, () => expect(button(page, "Chart")).toBeVisible());
  await expect(page.locator("canvas")).toHaveClass(/loose/);
  await page.screenshot({ path: "shots/zoom-loose.png" });

  // Stay over that same point at deck scale until Ship is requested.
  await wheel(page, pointer, -150, (v) => v.zoom >= free);
  const back = (await seen(page)) as Seen;
  await arrive(page, { x: under.x - dx / back.zoom, y: under.y - dy / back.zoom, zoom: back.zoom });
  await page.keyboard.press("Escape");
  await expectReady(toShip(page));
  await expect(page.locator("canvas")).toHaveClass(/loose/);
  await toShip(page).click();
  await arrive(page, ship);
  await expectSpent(toShip(page));
  await page.keyboard.press("Escape");
  await expect(page.locator("canvas")).not.toHaveClass(/loose/);
});

test("zoomed out, the chart is dragged about, and a key brings the view back", async ({ page }) => {
  test.slow();
  const { ship } = await atHome(page);
  // The two clicks now select and dispatch the flagship. Hold time still so R can
  // return to its exact starting coordinates even after the course is set.
  await page.getByTestId("pause").click();
  await page.evaluate(() => {
    const { dataset } = document.documentElement;
    dataset.clicks = "0";
    const count = () => {
      dataset.clicks = String(Number(dataset.clicks) + 1);
    };
    document.querySelector(".sea")?.addEventListener("click", count);
  });
  const clicks = () => page.evaluate(() => Number(document.documentElement.dataset.clicks));

  // Close in there is nothing to drag, and a drag is still not a click.
  await drag(page, MIDDLE, 150, -80);
  await page.waitForTimeout(150);
  expect(off(await seen(page), ship)).toBeLessThan(0.5);
  expect(await clicks()).toBe(0);
  await page.mouse.click(MIDDLE.x, MIDDLE.y);
  expect(await clicks()).toBe(1);

  // The keys zoom out and leave the view on the ship.
  for (let i = 0; i < 8; i++) await page.keyboard.press("Minus");
  const zoom = start / VIEW.step ** 8;
  expect(zoom).toBeLessThan(free);
  await arrive(page, { ...ship, zoom });
  await expect(page.locator("canvas")).toHaveClass(/loose/);

  // To water that a skiff can get to, or the click there would set no course.
  await drag(page, MIDDLE, 150, 80);
  const moved = { x: ship.x - 150 / zoom, y: ship.y - 80 / zoom, zoom };
  await arrive(page, moved);
  expect(await clicks()).toBe(1);
  await page.mouse.click(MIDDLE.x, MIDDLE.y);
  expect(await clicks()).toBe(2);
  await expect(page.getByTestId("course")).toContainText("Half ahead");
  // Nothing takes it back while it is left alone.
  await page.waitForTimeout(400);
  expect(off(await seen(page), moved)).toBeLessThan(0.5);
  await page.screenshot({ path: "shots/zoom-dragged.png" });

  // However far it is dragged, the disc is still under the middle of the screen.
  for (let i = 0; i < 5; i++) await drag(page, { x: 1200, y: 400 }, -1100, 0);
  await page.waitForTimeout(150);
  const edge = (await seen(page)) as Seen;
  expect(Math.hypot(edge.x, edge.y)).toBeGreaterThan(Math.hypot(ship.x, ship.y));
  expect(Math.hypot(edge.x, edge.y)).toBeLessThanOrEqual(DISC.radius);
  await page.screenshot({ path: "shots/zoom-edge.png" });

  // The key that feeds whatever is alongside has that to do, and nothing else.
  await page.keyboard.press("KeyB");
  await page.waitForTimeout(250);
  expect(off(await seen(page), edge)).toBeLessThan(0.5);
  await expect(page.locator("canvas")).toHaveClass(/loose/);

  await page.keyboard.press("KeyR");
  await arrive(page, ship);
  await expect(page.locator("canvas")).not.toHaveClass(/loose/);
});

test("M goes to the whole disc and back to the view there was", async ({ page }) => {
  test.slow();
  const { ship } = await atHome(page);
  await page.keyboard.press("Equal");
  await page.keyboard.press("Equal");
  const helm = await arrive(page, { ...ship, zoom: start * VIEW.step ** 2 });

  await page.keyboard.press("KeyM");
  await expect(button(page, "Close chart")).toBeVisible();
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
  await page.keyboard.press("KeyM");
  await inMenu(page, () => expect(button(page, "Chart")).toBeVisible());
  await arrive(page, helm);

  // The same from a view left loose.
  for (let i = 0; i < 10; i++) await page.keyboard.press("Minus");
  await arrive(page, { ...ship, zoom: start / VIEW.step ** 8 });
  await drag(page, MIDDLE, -200, 120);
  await page.waitForTimeout(150);
  const loose = (await seen(page)) as Seen;
  expect(off(loose, { ...ship, zoom: loose.zoom })).toBeGreaterThan(500);
  await page.keyboard.press("KeyM");
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
  await page.keyboard.press("KeyM");
  await arrive(page, loose);

  // Zoomed in from, the whole chart is an ordinary view again, and M opens it afresh.
  await page.keyboard.press("KeyM");
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
  await wheel(page, MIDDLE, -150, (v) => v.zoom > WHOLE * 1.5);
  await inMenu(page, () => expect(button(page, "Chart")).toBeVisible());
  await page.keyboard.press("KeyM");
  await expect(button(page, "Close chart")).toBeVisible();
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
});

test("the buttons zoom all the way out and in, and go back to the ship", async ({ page }) => {
  test.slow();
  const { ship } = await atHome(page);
  const steps = (near: number, far: number) =>
    Math.ceil(Math.log(near / far) / Math.log(VIEW.step));
  // Send the repeated clicks together so each one needn't wait for two stable frames.
  // Check the button on both sides of the last step.
  const toLimit = async (control: Locator, count: number) => {
    await control.click({ clickCount: count - 1 });
    await expectReady(control);
    await control.click();
    await expectSpent(control);
  };
  await page.keyboard.press("Escape");
  await toLimit(zoomOut(page), steps(start, WHOLE));
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Close chart", exact: true }),
  ).toBeVisible();

  await toShip(page).click();
  await arrive(page, ship);
  await expectSpent(toShip(page));
  await expect(button(page, "Chart")).toBeVisible();

  await toLimit(zoomIn(page), steps(max, start));
  await arrive(page, { ...ship, zoom: max });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.screenshot({ path: "shots/zoom-deck.png" });
  await page.keyboard.press("Escape");
  await expectReady(zoomOut(page));
  await zoomOut(page).click();
  await arrive(page, { ...ship, zoom: max / VIEW.step });
  await expectReady(zoomIn(page));

  // A key held down goes on zooming.
  await page.keyboard.press("Escape");
  const repeats = steps(max / VIEW.step, WHOLE);
  for (let i = 0; i < repeats; i++) await page.keyboard.down("Minus");
  await page.keyboard.up("Minus");
  await expect(button(page, "Close chart")).toBeVisible();
  await page.keyboard.press("Escape");
  await expectSpent(zoomOut(page));
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });

  const menu = page.getByRole("dialog");
  for (const key of ["+ / −", "R", "M"]) {
    const does = KEYS.find(([k]) => k === key)?.[1];
    expect(does).toBeDefined();
    await expect(menu).toContainText(does ?? "");
  }
});

test("a button pressed at its limit by keyboard keeps the keyboard's place", async ({ page }) => {
  test.slow();
  const { ship } = await atHome(page);
  await page.keyboard.press("Escape");
  // All the way in, a press at a time, and then once more for luck.
  await zoomIn(page).focus();
  for (let i = 0; i < 40 && (await isReady(zoomIn(page))); i++) {
    await page.keyboard.press("Enter");
    await expect(zoomIn(page)).toBeFocused();
  }
  await expectSpent(zoomIn(page));
  await arrive(page, { ...ship, zoom: max });
  await page.keyboard.press("Enter");
  await expect(zoomIn(page)).toBeFocused();
  await arrive(page, { ...ship, zoom: max });
  // From there the keyboard goes on to the next button, and doesn't start again at the top.
  await page.keyboard.press("Tab");
  await expect(toShip(page)).toBeFocused();
  // Which has nothing to do, with the view on the ship already, and keeps the keyboard too.
  await expectSpent(toShip(page));
  await page.keyboard.press("Enter");
  await expect(toShip(page)).toBeFocused();
  await arrive(page, { ...ship, zoom: max });

  // All the way out the same.
  await zoomOut(page).focus();
  for (let i = 0; i < 40 && (await isReady(zoomOut(page))); i++) await page.keyboard.press("Enter");
  await expectSpent(zoomOut(page));
  await expect(zoomOut(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(zoomOut(page)).toBeFocused();
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
  // Back to the ship by keyboard, which uses that button up, and leaves the keyboard on it.
  await toShip(page).focus();
  await page.keyboard.press("Enter");
  await arrive(page, ship);
  await expectSpent(toShip(page));
  await expect(toShip(page)).toBeFocused();
});

test("the wheel over the chart is the chart's alone, and so is a finger on it", async ({
  page,
}) => {
  const { ship } = await atHome(page);
  // Whatever the chart does with a turn of the wheel, the page is not to scroll or zoom as well.
  await page.evaluate(() => {
    const { dataset } = document.documentElement;
    dataset.wheels = "";
    window.addEventListener("wheel", (e) => {
      dataset.wheels += e.defaultPrevented ? "kept " : "passed ";
    });
  });
  const wheels = () => page.evaluate(() => document.documentElement.dataset.wheels?.trim());
  await page.mouse.move(MIDDLE.x, MIDDLE.y);
  await page.mouse.wheel(0, 100);
  await expect.poll(wheels).toBe("kept");
  await arrive(page, { ...ship, zoom: start * Math.exp(-100 * VIEW.wheel) });
  // A pinch on a trackpad comes as a wheel with Ctrl held, which would zoom the whole page.
  const pinched = await page.evaluate(() => {
    const pinch = { deltaY: -40, ctrlKey: true, bubbles: true, cancelable: true };
    const canvas = document.querySelector("canvas") as HTMLCanvasElement;
    const box = canvas.getBoundingClientRect();
    const at = { clientX: box.width / 2, clientY: box.height / 2 };
    return canvas.dispatchEvent(new WheelEvent("wheel", { ...pinch, ...at }));
  });
  expect(pinched).toBe(false);
  expect(await wheels()).toBe("kept kept");
  await arrive(page, { ...ship, zoom: start * Math.exp(-60 * VIEW.wheel) });
  // And a drag with a finger or a pen is not the browser's to pan or zoom the page with.
  expect(await page.locator("canvas").evaluate((el) => getComputedStyle(el).touchAction)).toBe(
    "none",
  );
});

/** Press a key the way some other keyboard would: where it is, and what it types. */
const type = (page: Page, code: string, key: string) =>
  page.evaluate(
    ([code, key]) => {
      const press = { code, key, bubbles: true, cancelable: true };
      window.dispatchEvent(new KeyboardEvent("keydown", press));
      window.dispatchEvent(new KeyboardEvent("keyup", press));
    },
    [code, key] as const,
  );

test("a zoom that has been put on another key is on that one, and not on its old one as well", async ({
  page,
}) => {
  test.slow();
  // Zoom in is on Z, and Z's work, which is none, on the key beside the numbers.
  const moved = { keys: { sea: { Equal: "KeyZ", KeyZ: "Equal" }, fight: {} } };
  await page.addInitScript((text) => {
    if (!localStorage.getItem("sea-farer:settings"))
      localStorage.setItem("sea-farer:settings", text);
  }, JSON.stringify(moved));
  const { ship } = await atHome(page);
  const closer = { ...ship, zoom: start * VIEW.step };
  await page.keyboard.press("KeyZ");
  await arrive(page, closer);
  // Not from where it was, nor from wherever else a plus is typed.
  await page.keyboard.press("Equal");
  await type(page, "Equal", "+");
  await type(page, "BracketRight", "+");
  await page.waitForTimeout(250);
  expect(off(await seen(page), closer)).toBeLessThan(0.5);
  // Zoom out hasn't been moved, and goes on as it did.
  await page.keyboard.press("Minus");
  await arrive(page, ship);
  await type(page, "Slash", "-");
  await arrive(page, { ...ship, zoom: start / VIEW.step });
});

test("plus and minus zoom wherever the keyboard has them", async ({ page }) => {
  test.slow();
  const { ship } = await atHome(page);
  let zoom = start;
  const step = async (by: 1 | -1, press: () => Promise<void>) => {
    await press();
    zoom *= VIEW.step ** by;
    await arrive(page, { ...ship, zoom });
  };
  // On the number pad.
  await step(1, () => page.keyboard.press("NumpadAdd"));
  await step(-1, () => page.keyboard.press("NumpadSubtract"));
  await step(-1, () => page.keyboard.press("NumpadSubtract"));
  await step(1, () => page.keyboard.press("NumpadAdd"));
  // By what the key types: a German keyboard has + and - beside Enter and the right Shift, a
  // French one has - on the 6, and = and _ are what the same keys type with or without Shift.
  await step(1, () => type(page, "BracketRight", "+"));
  await step(-1, () => type(page, "Slash", "-"));
  await step(-1, () => type(page, "Digit6", "-"));
  await step(1, () => type(page, "Digit0", "="));
  await step(-1, () => type(page, "Slash", "_"));
  await step(1, () => type(page, "Backquote", "+"));
  // And still by where they are on this one, whatever they type there.
  await step(1, () => type(page, "Equal", "´"));
  await step(-1, () => type(page, "Minus", "ß"));
  expect(zoom).toBeCloseTo(start);

  // A key with a job of its own keeps it. On a Czech keyboard the 1 types a plus.
  await page.keyboard.press("Digit2");
  await expect(page.getByTestId("clock-speed")).toHaveText("2×");
  await expect(page.getByTestId("pause")).toHaveAttribute("aria-pressed", "false");
  await type(page, "Digit1", "+");
  await expect(page.getByTestId("clock-speed")).toHaveText("1×");
  await expect(page.getByTestId("pause")).toHaveAttribute("aria-pressed", "false");
  await type(page, "Space", "-");
  await expect(page.getByTestId("pause")).toHaveAttribute("aria-pressed", "true");
  await type(page, "Space", "_");
  await expect(page.getByTestId("pause")).toHaveAttribute("aria-pressed", "false");
  await page.waitForTimeout(200);
  expect(off(await seen(page), { ...ship, zoom })).toBeLessThan(0.5);
  // Nor are they the browser's own zoom, which is the same keys with Ctrl or ⌘ held.
  await page.keyboard.press("Control+NumpadAdd");
  await page.keyboard.press("Control+Equal");
  await page.waitForTimeout(200);
  expect(off(await seen(page), { ...ship, zoom })).toBeLessThan(0.5);
});

/** Every way there is to ask for a zoom by key. */
async function pressZoomKeys(page: Page) {
  for (const key of ["Equal", "Minus", "NumpadAdd", "NumpadSubtract"])
    await page.keyboard.press(key);
  for (const [code, key] of [
    ["BracketRight", "+"],
    ["Backslash", "="],
    ["Slash", "-"],
    ["Slash", "_"],
  ] as const)
    await type(page, code, key);
  await page.keyboard.press("NumpadAdd");
  await type(page, "BracketRight", "+");
}

test("the zoom keys are the sea's, and do nothing while a dialog or a meeting has the screen", async ({
  page,
}) => {
  test.slow();
  const game = newGame("Trivet Major");
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, sail: 0, speed: 0 });
  const boat = addBoat(game, "trader", { speed: 0, sail: 0, anchored: true });
  await open(page, game);
  await expect.poll(async () => (await seen(page))?.zoom).toBeCloseTo(start);

  // The menu.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await pressZoomKeys(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.waitForTimeout(200);
  expect(((await seen(page)) as Seen).zoom).toBeCloseTo(start);

  // Alongside somebody, talking.
  await page.keyboard.press("KeyH");
  const meeting = page.getByRole("dialog", { name: boat.name });
  await expect(meeting).toBeVisible();
  await pressZoomKeys(page);
  await page.waitForTimeout(200);
  expect(((await seen(page)) as Seen).zoom).toBeCloseTo(start);
  await page.keyboard.press("Escape");
  await expect(meeting).toBeHidden();
  await page.waitForTimeout(200);
  expect(((await seen(page)) as Seen).zoom).toBeCloseTo(start);

  // Back at sea they are the sea's again.
  await page.keyboard.press("NumpadAdd");
  await expect.poll(async () => (await seen(page))?.zoom).toBeCloseTo(start * VIEW.step);
});

test("nor do they while a fight has the screen", async ({ page }) => {
  test.slow();
  const game = newGame("Trivet Major");
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, gear: ["muskets"], hands: 4 });
  // At the edge of the fight with the bow pointing off it, so that one order ends it.
  joinBattle(game, addBoat(game, "pirate"), { at: { q: -8, r: 3 }, facing: 3 });
  await open(page, game, "turn");
  await expect(page.getByTestId("turn")).toContainText("Your turn");
  await pressZoomKeys(page);
  await page.keyboard.press("Digit7");
  await expect(page.locator(".over")).toContainText("You're away");
  await pressZoomKeys(page);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("status")).toBeVisible();
  // The sea comes back as it would have been had nothing been pressed.
  await expect.poll(async () => (await seen(page))?.zoom).toBeCloseTo(start);
});

/**
 * How much of a patch of the chart this many pixels across has something on it: is not the colour
 * most of the patch is, which on bare land is the land's.
 */
function drawnAt(page: Page, at: Vec, across: number): Promise<number> {
  return page.evaluate(
    ([x, y, size]) => {
      const c = document.querySelector("canvas") as HTMLCanvasElement;
      const dpr = c.width / c.clientWidth;
      const side = Math.round(size * dpr);
      const [left, top] = [Math.round(x * dpr - side / 2), Math.round(y * dpr - side / 2)];
      const pixels = c.getContext("2d")?.getImageData(left, top, side, side).data ?? [];
      const counts = new Map<number, number>();
      const shade = (i: number) =>
        ((pixels[i] ?? 0) >> 4) * 256 +
        ((pixels[i + 1] ?? 0) >> 4) * 16 +
        ((pixels[i + 2] ?? 0) >> 4);
      for (let i = 0; i < pixels.length; i += 4)
        counts.set(shade(i), (counts.get(shade(i)) ?? 0) + 1);
      const most = Math.max(...counts.values());
      return 1 - most / (side * side);
    },
    [at.x, at.y, across] as const,
  );
}

test("a far-off island's drawings can be looked at from wherever the ship is, and R comes back", async ({
  page,
}) => {
  test.slow();
  const game = newGame("Brim Major");
  noPowers(game);
  game.harbour = { level: HARBOUR_LEVELS.length, market: freshStock() };
  const home = islandById(game.world, game.home);
  // At anchor in open water, three screens and more from home at the helm's zoom.
  const far = (3.2 * SCREEN.width) / start;
  const { islands } = game.world;
  const berth = Array.from({ length: 48 }, (_, i) => polar((i / 48) * TAU, far))
    .map((off) => ({ x: home.x + off.x, y: home.y + off.y }))
    .find(
      (at) =>
        Math.hypot(at.x, at.y) < DISC.radius * 0.8 &&
        islands.every((i) => dist(i, at) > i.reach + 400),
    );
  if (!berth) throw new Error("no open water that far from home");
  Object.assign(game.ship, { ...berth, speed: 0, turn: 0, sail: 0, anchored: true, aground: null });
  game.region = regionAt(game.world, game.ship).id;
  await open(page, game);
  await expect(page.getByTestId("status")).toHaveText("At anchor");
  const ship = await arrive(page, { ...berth, zoom: start });
  await page.getByTestId("pause").click();

  // The row of houses behind home's harbour, which have roofs the red of nothing else there.
  const rooms = homeRooms(home, game.world.sites).filter((room) => room.kind === "roofs");
  const town = {
    x: home.x + rooms.reduce((sum, room) => sum + room.x, 0) / rooms.length,
    y: home.y + rooms.reduce((sum, room) => sum + room.y, 0) / rooms.length,
  };
  /** Where on the screen the houses are, as the chart is now. */
  const where = async (): Promise<Vec & { zoom: number }> => {
    const view = (await seen(page)) as Seen;
    return {
      x: MIDDLE.x + (town.x - view.x) * view.zoom,
      y: MIDDLE.y + (town.y - view.y) * view.zoom,
      zoom: view.zoom,
    };
  };
  const onChart = (at: Vec) => at.x > 250 && at.x < 1100 && at.y > 160 && at.y < 520;
  /** How far across the houses' own ground is, in the world's measure. */
  const PATCH = 2 * Math.max(...rooms.map((room) => room.r));

  // Out until home is on the screen, and the chart dragged to bring it clear of the cards.
  for (let i = 0; i < 14; i++) await page.keyboard.press("Minus");
  await page.waitForTimeout(200);
  const out = await where();
  expect(out.zoom).toBeCloseTo(start / VIEW.step ** 14);
  await drag(page, MIDDLE, 900 - out.x, 300 - out.y);
  await page.waitForTimeout(200);
  const before = await where();
  expect(onChart(before)).toBe(true);
  expect(before.zoom).toBeLessThan(DRAWING.zoom.from);

  // In on it with the wheel, until every drawing is all there.
  let bare = Number.NaN;
  for (let i = 0; i < 80; i++) {
    const at = await where();
    if (at.zoom > DRAWING.zoom.full) break;
    expect(onChart(at)).toBe(true);
    // The ground the houses stand on, while it is still too far off for them to be drawn.
    if (at.zoom < DRAWING.zoom.from) bare = await drawnAt(page, at, PATCH * at.zoom);
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(0, at.zoom < DRAWING.zoom.from ? -150 : -30);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(VIEW.glide * 1000 + 200);
  const near = await where();
  expect(near.zoom).toBeGreaterThan(DRAWING.zoom.full);
  expect(near.zoom).toBeLessThan(free);
  // Still looking at home, and not back on the ship, which is screens away.
  expect(onChart(near)).toBe(true);
  expect(Math.abs(near.x - before.x)).toBeLessThan(40);
  expect(Math.abs(near.y - before.y)).toBeLessThan(40);
  await expect(page.locator("canvas")).toHaveClass(/loose/);
  await inMenu(page, () => expectReady(toShip(page)));
  await page.screenshot({ path: "shots/zoom-far-home.png" });
  const built = await drawnAt(page, near, PATCH * near.zoom);
  expect(built).toBeGreaterThan(bare + 0.15);

  await page.keyboard.press("KeyR");
  await arrive(page, ship);
  await expect(page.locator("canvas")).not.toHaveClass(/loose/);
  await inMenu(page, () => expectSpent(toShip(page)));
});

test("an island pointed out is shown on the whole chart, for as long as that is open", async ({
  page,
}) => {
  await open(page, empireOf(6));
  await page.keyboard.press("KeyT");
  await page.getByTestId("island").nth(2).click();
  await page.getByTestId("picked").getByRole("button", { name: "Show it on the chart" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(button(page, "Close chart")).toBeVisible();
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
  // Pointing puts what is said out of the way. Zooming in is done with it.
  await expect(page.locator(".notices")).toBeHidden();
  await page.keyboard.press("Equal");
  await inMenu(page, () => expect(button(page, "Chart")).toBeVisible());
  await expect(page.locator(".notices")).toBeVisible();
});

test("the legend is up whenever the chart is of regions, not only at the whole disc", async ({
  page,
}) => {
  test.slow();
  await atHome(page);
  const legend = page.getByRole("region", { name: "Whose is whose" });
  await expect(legend).toBeHidden();

  // Out to where regions are named, and no further: well short of the whole disc.
  const { regions } = VIEW.zoom;
  await wheel(page, MIDDLE, 60, (v) => v.zoom < regions * 0.95);
  const out = (await seen(page)) as Seen;
  expect(out.zoom).toBeGreaterThan(WHOLE * 1.2);
  await expect(legend).toBeVisible();
  await expect(button(page, "Close chart")).toBeHidden();

  await wheel(page, MIDDLE, -60, (v) => v.zoom > regions * 1.1);
  await expect(legend).toBeHidden();
});

for (const [width, height] of [
  [1280, 720],
  [1366, 768],
  [1024, 700],
] as const)
  test(`with an island in danger, everything on the whole chart is on the screen at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await goTo(page, SCREENS.chart);
    await expect(page.locator(".empire-line")).toContainText("1.5 days");
    await expect(page.locator(".legend")).toBeVisible();
    await page.screenshot({ path: `shots/chart-danger-${width}.png` });
    const boxes = await page.locator(".hud .card:visible").evaluateAll((cards) =>
      cards.map((card) => {
        const { left, right, top, bottom } = card.getBoundingClientRect();
        return { what: card.className, left, right, top, bottom };
      }),
    );
    expect(boxes.length).toBeGreaterThanOrEqual(6);
    for (const [i, a] of boxes.entries()) {
      expect(a.top, a.what).toBeGreaterThanOrEqual(0);
      expect(a.bottom, a.what).toBeLessThanOrEqual(height);
      for (const b of boxes.slice(i + 1)) {
        const isOver = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        expect(isOver, `${a.what} over ${b.what}`).toBe(false);
      }
    }
    // There isn't room for all of the legend. It can be scrolled by the keyboard as well, and shows it.
    const legend = page.locator(".legend");
    await expect(legend).toHaveAttribute("tabindex", "0");
    const bar = await legend.evaluate((el) => getComputedStyle(el, "::-webkit-scrollbar").width);
    expect(bar).toBe("9px");
    await legend.focus();
    await page.keyboard.press("End");
    await expect(legend.locator("li").last()).toBeInViewport({ ratio: 0.95 });
  });
