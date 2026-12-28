import { expect, type Page, test } from "@playwright/test";
import { KEYS } from "../src/content/text";
import { DISC } from "../src/content/tuning";
import { VIEW, VIEW_WORDS } from "../src/content/view";
import { discZoom } from "../src/render/camera";
import { type Game, newGame } from "../src/sim/game";
import { empireOf } from "../test/helpers/empire";
import { open } from "./open";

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

/** How far the view is from this, in world units, or in thousandths of the zoom if that is further. */
const off = (view: Seen | null, want: Seen) =>
  view
    ? Math.max(
        Math.abs(view.x - want.x),
        Math.abs(view.y - want.y),
        Math.abs(view.zoom / want.zoom - 1) * 1000,
      )
    : Number.POSITIVE_INFINITY;
/** Wait for the view to come to this, and give what it then is. */
async function arrive(page: Page, want: Seen): Promise<Seen> {
  await expect.poll(async () => off(await seen(page), want)).toBeLessThan(0.5);
  return (await seen(page)) as Seen;
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const zoomOut = (page: Page) => button(page, VIEW_WORDS.zoomOut.label);
const zoomIn = (page: Page) => button(page, VIEW_WORDS.zoomIn.label);
const toShip = (page: Page) => button(page, VIEW_WORDS.toShip.label);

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
  await expect(toShip(page)).toBeDisabled();

  // Close in, the ship stays in the middle wherever the pointer is.
  await wheel(page, { x: 200, y: 650 }, 100, (v) => v.zoom < 0.4);
  const close = (await seen(page)) as Seen;
  expect(close.zoom).toBeGreaterThan(free);
  expect(off(close, { ...ship, zoom: close.zoom })).toBeLessThan(0.5);

  await wheel(page, MIDDLE, 400, (v) => v.zoom <= WHOLE * 1.0001);
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
  await expect(button(page, "Close chart")).toBeVisible();
  await expect(zoomOut(page)).toBeDisabled();
  await expect(toShip(page)).toBeEnabled();
  await page.screenshot({ path: "shots/zoom-whole.png" });

  // Zoomed out, what is under the pointer stays under it.
  const pointer = { x: 900, y: 300 };
  const [dx, dy] = [pointer.x - MIDDLE.x, pointer.y - MIDDLE.y];
  const under = { x: dx / WHOLE, y: dy / WHOLE };
  await wheel(page, pointer, -150, (v) => v.zoom > WHOLE * 2);
  const part = (await seen(page)) as Seen;
  expect(part.zoom).toBeLessThan(free);
  expect(part.x + dx / part.zoom).toBeCloseTo(under.x, 0);
  expect(part.y + dy / part.zoom).toBeCloseTo(under.y, 0);
  await expect(button(page, "Chart")).toBeVisible();
  await expect(page.locator("canvas")).toHaveClass(/loose/);
  await page.screenshot({ path: "shots/zoom-loose.png" });

  // And past where the view goes loose, it comes back to the ship.
  await wheel(page, pointer, -150, (v) => v.zoom >= free);
  const back = (await seen(page)) as Seen;
  await arrive(page, { ...ship, zoom: back.zoom });
  await expect(toShip(page)).toBeDisabled();
  await expect(page.locator("canvas")).not.toHaveClass(/loose/);
});

test("zoomed out, the chart is dragged about, and a key brings the view back", async ({ page }) => {
  test.slow();
  const { ship } = await atHome(page);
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

  await drag(page, MIDDLE, 150, -80);
  const moved = { x: ship.x - 150 / zoom, y: ship.y + 80 / zoom, zoom };
  await arrive(page, moved);
  expect(await clicks()).toBe(1);
  await page.mouse.click(MIDDLE.x, MIDDLE.y);
  expect(await clicks()).toBe(2);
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

  await page.keyboard.press("KeyB");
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
  await expect(button(page, "Chart")).toBeVisible();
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
  await expect(button(page, "Chart")).toBeVisible();
  await page.keyboard.press("KeyM");
  await expect(button(page, "Close chart")).toBeVisible();
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
});

test("the buttons zoom all the way out and in, and go back to the ship", async ({ page }) => {
  test.slow();
  const { ship } = await atHome(page);
  for (let i = 0; i < 40 && (await zoomOut(page).isEnabled()); i++) await zoomOut(page).click();
  await expect(zoomOut(page)).toBeDisabled();
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });
  await expect(button(page, "Close chart")).toBeVisible();

  await toShip(page).click();
  await arrive(page, ship);
  await expect(toShip(page)).toBeDisabled();
  await expect(button(page, "Chart")).toBeVisible();

  for (let i = 0; i < 40 && (await zoomIn(page).isEnabled()); i++) await zoomIn(page).click();
  await expect(zoomIn(page)).toBeDisabled();
  await arrive(page, { ...ship, zoom: max });
  await page.screenshot({ path: "shots/zoom-deck.png" });
  await zoomOut(page).click();
  await arrive(page, { ...ship, zoom: max / VIEW.step });
  await expect(zoomIn(page)).toBeEnabled();

  // A key held down goes on zooming.
  for (let i = 0; i < 40 && (await zoomOut(page).isEnabled()); i++)
    await page.keyboard.down("Minus");
  await page.keyboard.up("Minus");
  await expect(zoomOut(page)).toBeDisabled();
  await arrive(page, { x: 0, y: 0, zoom: WHOLE });

  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog");
  for (const key of ["+ / −", "B", "M"]) {
    const does = KEYS.find(([k]) => k === key)?.[1];
    expect(does).toBeDefined();
    await expect(menu).toContainText(does ?? "");
  }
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
  await expect(button(page, "Chart")).toBeVisible();
  await expect(page.locator(".notices")).toBeVisible();
});
