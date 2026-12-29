import { expect, test } from "@playwright/test";
import { LEGEND } from "../src/content/power-words";
import { DEPTH_NAMES, NOTICE } from "../src/content/text";
import { pastEdge } from "../test/helpers/deeps";
import { open } from "./open";

test("a skiff is warned of deep water ahead", async ({ page }) => {
  await open(page, pastEdge(-800));
  await expect(page.getByTestId("depth")).toHaveText(DEPTH_NAMES.shallow);
  await expect(page.getByText(NOTICE.deep.ahead("deep", "Skiff")).first()).toBeVisible();
  await page.screenshot({ path: "shots/deep-ahead.png" });
});

test("and told for as long as it is in it", async ({ page }) => {
  await open(page, pastEdge(-60));
  await expect(page.getByTestId("depth")).toHaveText(DEPTH_NAMES.deep);
  await expect(page.getByText(NOTICE.deep.in("deep", "Skiff")).first()).toBeVisible();
  await expect(page.getByText(NOTICE.deep.ahead("deep", "Skiff"))).toHaveCount(0);
  await page.screenshot({ path: "shots/deep-in.png" });
});

test("the whole chart has a key to how far a ship can go, for one that can't go everywhere", async ({
  page,
}) => {
  const legend = page.getByRole("region", { name: LEGEND.title });
  await open(page, pastEdge(-800));
  await page.keyboard.press("KeyM");
  await expect(legend).toContainText(LEGEND.reach);
  await expect(legend).toContainText(LEGEND.beyond);
  await page.waitForTimeout(700);
  await page.screenshot({ path: "shots/deep-world.png" });
  await open(page, pastEdge(-800, "frigate"));
  await page.keyboard.press("KeyM");
  await expect(legend).toBeVisible();
  await expect(legend).not.toContainText(LEGEND.reach);
});
