import { expect, test } from "@playwright/test";
import { coalPort } from "../test/helpers/coal-port";
import { open } from "./open";

test("build a farm on a coal island without a workshop", async ({ page }) => {
  const { game } = coalPort();
  await open(page, game);
  await page.keyboard.press("KeyF");
  const stores = page.locator(".industry");
  await stores.locator("summary").click();
  await expect(stores).toContainText("Collect Coal");
  const farm = stores.getByRole("button", { name: /Build farm/i });
  await expect(farm).toContainText("60 coin");
  await page.screenshot({ path: "shots/reasonable-works.png", animations: "disabled" });
  const picture = page.getByTestId("picture");
  await expect(picture).toHaveAttribute("data-drawn", /hamlet/);
  await farm.click();
  await expect(picture).toHaveAttribute("data-drawn", /windmill/);
  await page.screenshot({ path: "shots/reasonable-farm.png", animations: "disabled" });
  await expect(farm).toHaveCount(0);
  await expect(stores).toContainText("Provisions · 1 a day");
  await expect(page.getByTestId("stores-provisions")).toHaveText("0");
  await page.setViewportSize({ width: 800, height: 600 });
  expect(await stores.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});
