import { expect, test } from "@playwright/test";
import { SETTINGS } from "../src/content/settings-words";
import { HUD } from "../src/content/text";
import { startGame } from "./open";

test("settings are kept, from the title and from the menu alike", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: SETTINGS.title });
  const lessons = dialog.getByRole("checkbox", { name: SETTINGS.lessons.on });
  const opens = page.getByRole("button", { name: SETTINGS.title });
  await page.goto("/");
  await opens.click();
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
