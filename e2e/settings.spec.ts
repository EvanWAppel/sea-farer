import { expect, test } from "@playwright/test";
import { SETTINGS } from "../src/content/settings-words";
import { HUD } from "../src/content/text";
import { PLAYER_NAME_LENGTH } from "../src/content/tuning";
import { embark } from "../src/sim/game";
import { SAVE_VERSION, writeSave } from "../src/sim/save";
import { startGame } from "./open";

test("settings are kept, from the title and from the menu alike", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: SETTINGS.title });
  const lessons = dialog.getByRole("checkbox", { name: SETTINGS.lessons.on });
  const opens = page.getByRole("button", { name: SETTINGS.title });
  await page.goto("/");
  await opens.click();
  await expect(dialog.getByRole("group", { name: "Gender" })).toHaveCount(0);
  await expect(lessons).toBeChecked();
  await lessons.uncheck();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opens).toBeFocused();

  await page.reload();
  await startGame(page);
  await page.keyboard.press("Escape");
  await opens.click();
  await expect(lessons).not.toBeChecked();
  // Back to where it was opened from, and only then to the sea.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: HUD.menu })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("gender changes at once and stays with the saved character", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: SETTINGS.title });
  const openSettings = async () => {
    await expect(page.getByTestId("status")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: SETTINGS.title }).click();
  };
  await page.goto("/");
  await startGame(page);
  await openSettings();
  await expect(dialog.getByRole("radio", { name: "Neither" })).toBeChecked();
  await expect(dialog).toContainText("Marin the wanderer (they)");
  await dialog.getByRole("radio", { name: "Man", exact: true }).check();
  await expect(dialog).toContainText("Marin the wanderer (he)");
  await dialog.getByRole("radio", { name: "Woman", exact: true }).check();
  await expect(dialog).toContainText("Marin the wanderer (she)");
  await dialog.getByRole("button", { name: SETTINGS.close }).click();
  await page.getByRole("button", { name: HUD.quit }).click();
  await page.reload();
  await page.getByRole("button", { name: /^Continue.*Marin/ }).click();
  await openSettings();
  await expect(dialog.getByRole("radio", { name: "Woman", exact: true })).toBeChecked();
  await dialog.getByRole("radio", { name: "Neither" }).check();
  await expect(dialog).toContainText("Marin the wanderer (they)");
});

test("an older save goes straight to sea and can choose a gender later", async ({ page }) => {
  const file = JSON.parse(writeSave(embark("before the beach choice")));
  file.version = SAVE_VERSION - 1;
  file.game.player = "W".repeat(PLAYER_NAME_LENGTH);
  delete file.game.gender;
  await page.goto("/");
  await page.getByLabel("Open a save file").setInputFiles({
    name: "older.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await expect(page.getByTestId("status")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: SETTINGS.title }).click();
  const dialog = page.getByRole("dialog", { name: SETTINGS.title });
  await expect(dialog.getByRole("radio", { name: "Neither" })).toBeChecked();
  await dialog.getByRole("radio", { name: "Woman", exact: true }).check();
  await expect(dialog).toContainText(`${file.game.player} the wanderer (she)`);
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});
