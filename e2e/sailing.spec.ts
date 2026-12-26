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
  await page.waitForTimeout(2500);
  await page.screenshot({ path: "shots/sailing.png" });
  await page.keyboard.press("KeyM");
  await page.waitForTimeout(700);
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
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toContainText("Ladle Pending");
  const heading = await read(page, "heading");
  await page.reload();
  await page.getByRole("button", { name: "New planet" }).click();
  await expect(page.getByText("This replaces your saved game.")).toBeVisible();
  await page.getByRole("button", { name: "Keep it" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("status")).toHaveText("Half sail");
  expect(Math.abs((await read(page, "heading")) - heading)).toBeLessThan(3);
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
  Object.assign(game.ship, { x: 8160, y: 8160, heading: 0.9, sail: 2, speed: 60, anchored: false });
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
