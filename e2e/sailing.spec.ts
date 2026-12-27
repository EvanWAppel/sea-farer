import { expect, type Page, test } from "@playwright/test";
import { newGame } from "../src/sim/game";
import { writeSave } from "../src/sim/save";

let errors: string[] = [];

test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

async function setSail(page: Page, seed = "Brim Major") {
  await page.goto("/");
  await page.getByLabel("Planet name").fill(seed);
  await page.getByRole("button", { name: "New planet" }).click();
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
  await expect(page.getByTestId("status")).toHaveText("Full sail");
  await expect.poll(() => read(page, "speed")).toBeGreaterThan(1);

  const before = await read(page, "heading");
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(900);
  await page.keyboard.up("KeyD");
  expect(Math.abs((await read(page, "heading")) - before)).toBeGreaterThan(5);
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

test("a game survives closing the page, and asks before being replaced", async ({ page }) => {
  await setSail(page, "Ladle Pending");
  await page.keyboard.press("KeyW");
  await expect.poll(() => read(page, "speed")).toBeGreaterThan(0.5);
  const heading = await read(page, "heading");
  await page.reload();
  await page.getByRole("button", { name: "New planet" }).click();
  await expect(page.getByText("This replaces your saved game.")).toBeVisible();
  await page.getByRole("button", { name: "Keep it" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("status")).toHaveText("Half sail");
  expect(Math.abs((await read(page, "heading")) - heading)).toBeLessThan(3);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toContainText("Ladle Pending");
});

test("autosaves while you play", async ({ page }) => {
  await page.clock.install();
  await setSail(page);
  await page.evaluate(() => localStorage.removeItem("sea-farer:save"));
  await page.clock.fastForward(11_000);
  await expect.poll(() => savedTick(page)).not.toBeNull();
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

test("nothing replaces a saved game by accident", async ({ page }) => {
  await setSail(page, "My Campaign");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save and leave" }).click();
  const saved = () => page.evaluate(() => localStorage.getItem("sea-farer:save") ?? "");
  const before = await saved();

  // A double-click must not answer the question it brings up.
  await page.getByRole("button", { name: "New planet" }).dblclick();
  await expect(page.getByText("This replaces your saved game.")).toBeVisible();
  await page.getByRole("button", { name: "Keep it" }).click();
  // From the keyboard, the safe answer is the one that's ready.
  await page.getByLabel("Planet name").press("Enter");
  await expect(page.getByRole("button", { name: "Keep it" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();

  const other = {
    name: "o.json",
    mimeType: "application/json",
    buffer: Buffer.from(writeSave(newGame("Other"))),
  };
  await page.getByLabel("Open a save file").setInputFiles(other);
  await expect(page.getByText("This replaces your saved game.")).toBeVisible();
  expect(await saved()).toBe(before);
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Replace it" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog")).toContainText("Other");
});

test("the menu stops the world and takes the keyboard", async ({ page }) => {
  await setSail(page);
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
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Replace it" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog")).toContainText("Trivet Proper");
});

test("the rim takes the ship and home gives you another", async ({ page }) => {
  const game = newGame("Gasket Again");
  Object.assign(game.ship, {
    x: 11420,
    y: 11420,
    heading: 0.9,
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
