import { expect, type Page } from "@playwright/test";
import type { Game } from "../src/sim/game";
import { writeSave } from "../src/sim/save";

/** Start the page on a game made by the test, by opening it as a save file. */
export async function open(page: Page, game: Game, waitFor = "status"): Promise<void> {
  await page.goto("/");
  const buffer = Buffer.from(writeSave(game));
  const file = { name: "game.json", mimeType: "application/json", buffer };
  await page.getByLabel("Open a save file").setInputFiles(file);
  await expect(page.getByTestId(waitFor)).toBeVisible();
}
