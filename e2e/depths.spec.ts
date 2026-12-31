import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { LESSON_IDS, LESSONS } from "../src/content/lessons";
import { LEGEND } from "../src/content/power-words";
import { DEPTH_NAMES, NOTICE } from "../src/content/text";
import { parseSave } from "../src/sim/save";
import { pastEdge } from "../test/helpers/deeps";
import { open } from "./open";

test("a skiff is warned of deep water ahead", async ({ page }) => {
  await open(page, pastEdge(-150));
  await expect(page.getByTestId("depth")).toHaveText(DEPTH_NAMES.shallow);
  await expect(page.getByText(NOTICE.deep.ahead("deep", "Skiff"))).toHaveCount(0);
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

test("a game from before there was deep water has none of it, on either view", async ({ page }) => {
  const game = parseSave(readFileSync("test/fixtures/save-v9.json", "utf8"));
  // In a cutter, which is only fit for shallows where there are any.
  expect(game.ship.kind).toBe("cutter");
  Object.assign(game, { tale: null, boats: [], work: null });
  Object.assign(game.ship, { anchored: false, sail: 2 });
  // Taught everything but this, so that it would be next.
  await open(
    page,
    game,
    "status",
    LESSON_IDS.filter((id) => id !== "depths"),
  );
  await expect(page.getByTestId("region")).toBeVisible();
  await expect(page.getByTestId("depth")).toHaveCount(0);
  await page.waitForTimeout(3000);
  await expect(page.getByText(LESSONS.depths.title)).toHaveCount(0);
  await expect(page.getByText(/too deep/)).toHaveCount(0);
  await page.screenshot({ path: "shots/old-local.png" });
  await page.keyboard.press("KeyM");
  const legend = page.getByRole("region", { name: LEGEND.title });
  await expect(legend).toBeVisible();
  await expect(legend).not.toContainText(LEGEND.reach);
  await expect(legend).not.toContainText(LEGEND.beyond);
  await page.waitForTimeout(700);
  await page.screenshot({ path: "shots/old-world.png" });
});
