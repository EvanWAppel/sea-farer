import { expect, test } from "@playwright/test";
import { EMPIRE } from "../src/content/empire-words";
import { HUD } from "../src/content/text";
import { VIEW_WORDS } from "../src/content/view";
import { embark } from "../src/sim/game";
import { open } from "./open";

test("the sea keeps the clock and compass while Escape opens all commands", async ({ page }) => {
  await open(page, embark("Cardinal"));
  const helm = page.locator(".hud .helm");
  for (const id of ["day", "depth", "region", "speed", "heading", "status"])
    await expect(helm.getByTestId(id)).toBeVisible();
  const controls = page.getByRole("button", { name: VIEW_WORDS.zoomIn.label });
  await expect(controls).toBeHidden();
  await page.keyboard.press("Escape");
  const menu = page.getByRole("dialog", { name: HUD.menu });
  await expect(menu.getByRole("button", { name: HUD.resume })).toBeFocused();
  await expect(controls).toBeVisible();
  await menu.getByRole("button", { name: "2×" }).click();
  await expect(menu).toBeHidden();
  await expect(page.getByTestId("clock-speed")).toHaveText("2×");
  await page.getByRole("button", { name: HUD.menu }).click();
  await menu.getByRole("button", { name: EMPIRE.open, exact: true }).click();
  await expect(menu).toBeHidden();
  await expect(page.getByRole("dialog")).toBeVisible();
});
