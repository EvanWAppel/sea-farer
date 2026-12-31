import { expect, type Page, test } from "@playwright/test";
import { DISC } from "../src/content/tuning";
import { newGame } from "../src/sim/game";
import { writeSave } from "../src/sim/save";
import { open } from "./open";

let errors: string[] = [];

test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

async function setSail(page: Page, seed = "Brim Major") {
  await open(page, newGame(seed));
  await expect(page.getByTestId("status")).toHaveText("At anchor");
}
/** Average brightness, 0 to 255, of a patch of the chart: big enough to ignore ink and labels. */
const brightnessAt = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([fx, fy]) => {
      const size = 60;
      const c = document.querySelector("canvas") as HTMLCanvasElement;
      const left = Math.max(0, c.width * fx - size / 2);
      const top = Math.max(0, c.height * fy - size / 2);
      const pixels = c.getContext("2d")?.getImageData(left, top, size, size).data ?? [];
      let sum = 0;
      for (let i = 0; i < pixels.length; i += 4)
        sum += ((pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0)) / 3;
      return sum / (size * size);
    },
    [x, y] as const,
  );
const savedTick = (page: Page) =>
  page.evaluate(() => {
    const text = localStorage.getItem("sea-farer:save");
    return text ? (JSON.parse(text).game.tick as number) : null;
  });
const read = async (page: Page, id: string) =>
  Number.parseFloat((await page.getByTestId(id).textContent()) ?? "");

test("make sail and steer", async ({ page }) => {
  await setSail(page);
  await page.keyboard.press("KeyW");
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("status")).toHaveText("Half ahead near land");
  await expect.poll(() => read(page, "speed")).toBeGreaterThan(1);

  const before = await read(page, "heading");
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(900);
  await page.keyboard.up("KeyD");
  expect(Math.abs((await read(page, "heading")) - before)).toBeGreaterThan(5);
});

test("the sea goes by in parts of a pixel under sail, and is sharp at anchor", async ({ page }) => {
  await setSail(page);
  /** How far the chart is moved in each of the next frames, in pixels. */
  const moved = () =>
    page.evaluate(async () => {
      const chart = document.querySelector(".sea > canvas") as HTMLCanvasElement;
      const all: number[] = [];
      for (let i = 0; i < 20; i++) {
        await new Promise(requestAnimationFrame);
        const { e, f } = new DOMMatrix(getComputedStyle(chart).transform);
        all.push(Math.hypot(e, f));
      }
      return all;
    });
  await expect.poll(async () => Math.max(...(await moved()))).toBe(0);
  await page.keyboard.press("KeyW");
  await expect.poll(() => read(page, "speed")).toBeGreaterThan(1);
  const under = await moved();
  expect(new Set(under.map((v) => v.toFixed(3))).size).toBeGreaterThan(5);
  expect(Math.max(...under)).toBeLessThan(1);
  // Whatever it is moved by, it covers the whole window.
  const box = await page.locator(".sea > canvas").boundingBox();
  expect(box?.x).toBeLessThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeGreaterThanOrEqual(1280);
  await page.keyboard.press("KeyE");
  await expect.poll(async () => Math.max(...(await moved()))).toBe(0);
});

test("pictures of the title, harbour, open sea and whole chart", async ({ page }) => {
  await page.goto("/");
  await page.screenshot({ path: "shots/title.png" });
  await setSail(page);
  await page.waitForTimeout(300);
  await page.screenshot({ path: "shots/harbour.png" });
  await page.keyboard.press("KeyW");
  await page.keyboard.press("KeyW");
  await page.keyboard.press("Digit3");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "shots/sailing.png" });
  expect(await brightnessAt(page, 0.02, 0.5)).toBeGreaterThan(150); // sea at the edge of view
  await page.keyboard.press("KeyM");
  await expect.poll(() => brightnessAt(page, 0.02, 0.5)).toBeLessThan(60); // space around the disc
  expect(await brightnessAt(page, 0.5, 0.35)).toBeGreaterThan(150); // the disc itself
  await page.waitForTimeout(300);
  await page.screenshot({ path: "shots/chart.png" });
});

test("the rudder is let go of when the window is left with a key held down", async ({ page }) => {
  await setSail(page);
  const heading = () => read(page, "heading");
  await page.keyboard.press("KeyW");
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("speed")).not.toHaveText("0.0");
  const straight = await heading();
  await page.keyboard.down("KeyD");
  await expect.poll(heading).not.toBe(straight);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  // It takes a moment to come back to the middle. Still held, the ship would turn by a lot more than this.
  await page.waitForTimeout(700);
  const left = await heading();
  await page.waitForTimeout(1200);
  const turned = Math.abs((await heading()) - left);
  expect(Math.min(turned, 360 - turned)).toBeLessThanOrEqual(2);
});

test("the game is saved when the page is hidden", async ({ page }) => {
  await setSail(page);
  const before = await savedTick(page);
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(await savedTick(page)).toBeGreaterThan(before ?? 0);
});

test("pausing stops the world", async ({ page }) => {
  await setSail(page);
  await page.keyboard.press("KeyW");
  await expect.poll(() => read(page, "speed")).toBeGreaterThan(0.5);
  await page.keyboard.press("Space");
  await expect(page.getByTestId("pause")).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(200);
  const speed = await read(page, "speed");
  await page.waitForTimeout(600);
  expect(await read(page, "speed")).toBe(speed);
  await page.keyboard.press("Space");
  await expect.poll(() => read(page, "speed")).toBeGreaterThan(speed);
});

test("a game survives closing the page, and isn't in the way of a new one", async ({ page }) => {
  await setSail(page, "Ladle Pending");
  await page.keyboard.press("KeyW");
  await expect.poll(() => read(page, "speed")).toBeGreaterThan(0.5);
  const heading = await read(page, "heading");
  await page.reload();
  await setSail(page, "Tilt Again");
  await page.goto("/");
  await page.getByRole("button", { name: /^Play: .* on Ladle Pending$/ }).click();
  await expect(page.getByTestId("status")).toHaveText("Half sail");
  expect(Math.abs((await read(page, "heading")) - heading)).toBeLessThan(3);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toContainText("Ladle Pending");
});

test("autosaves while you play", async ({ page }) => {
  await page.clock.install();
  await setSail(page);
  const before = await savedTick(page);
  if (before === null) throw new Error("nothing was saved at the start");
  await page.clock.fastForward(11_000);
  await expect.poll(() => savedTick(page)).toBeGreaterThan(before);
});

test("an old tab can't overwrite newer progress", async ({ page, context }) => {
  await setSail(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Back to sea" }).click();
  const newer = await context.newPage();
  await newer.goto("/");
  await newer.getByRole("button", { name: "Continue" }).click();
  await newer.keyboard.press("Digit3");
  await newer.waitForTimeout(800);
  await newer.keyboard.press("Escape");
  await newer.getByRole("button", { name: "Save and leave" }).click();
  const progress = await savedTick(newer);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alert")).toContainText("another tab");
  expect(await savedTick(page)).toBe(progress);
});

test("the menu stops the world and takes the keyboard", async ({ page }) => {
  await setSail(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "4×" }).click();
  await page.keyboard.press("KeyW");
  await expect.poll(() => read(page, "speed")).toBeGreaterThan(0.5);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Back to sea" })).toBeFocused();
  await page.screenshot({ path: "shots/menu.png" });
  await page.waitForTimeout(200);
  const speed = await read(page, "speed");
  await page.waitForTimeout(400);
  expect(await read(page, "speed")).toBe(speed);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect.poll(() => read(page, "speed")).toBeGreaterThan(speed);
});

test("still plays when the browser blocks storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await setSail(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alert")).toContainText("refused to save");
  await page.getByRole("button", { name: "Leave without saving" }).click();
  await expect(page.getByRole("heading", { name: "Sea Farer" })).toBeVisible();
});

test("a save can be exported and opened again, and a wrong file is refused", async ({ page }) => {
  await setSail(page, "Trivet Proper");
  await page.getByRole("button", { name: "Menu" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save to a file" }).click();
  const file = await (await download).path();
  await page.getByRole("button", { name: "Save and leave" }).click();

  const open = page.getByLabel("Open a save file");
  const wrong = { name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") };
  await open.setInputFiles(wrong);
  await expect(page.getByRole("alert")).toHaveText("That file isn't a Sea Farer save.");
  await open.setInputFiles(file);
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog")).toContainText("Trivet Proper");
});

test("the rim takes the ship and home gives you another", async ({ page }) => {
  const game = newGame("Gasket Again");
  // Close to the edge at the far side of the disc, and bound for it.
  Object.assign(game.ship, {
    x: 0,
    y: DISC.radius - 650,
    heading: Math.PI / 2,
    sail: 2,
    speed: 60,
    anchored: false,
  });
  const save = {
    name: "rim.json",
    mimeType: "application/json",
    buffer: Buffer.from(writeSave(game)),
  };
  await page.goto("/");
  await page.getByLabel("Open a save file").setInputFiles(save);
  await expect(page.getByTestId("status")).toHaveText("Full sail");
  await page.waitForTimeout(700);
  await page.screenshot({ path: "shots/rim.png" });
  await page.keyboard.press("Digit3");
  await expect(page.getByRole("status")).toContainText("You go over the edge", { timeout: 8000 });
  await expect(page.getByTestId("status")).toHaveText("At anchor");
});
