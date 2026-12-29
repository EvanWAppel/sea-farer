import { expect, test } from "@playwright/test";
import { DRIVES, STARTERS } from "../src/content/drives";
import { REFIT } from "../src/content/fleet-words";
import { TITLE } from "../src/content/text";
import { parseSave } from "../src/sim/save";
import { seasoned } from "../test/helpers/queue";
import { richHome } from "./harbour";
import { open } from "./open";

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

test("a new game goes by what was picked for it on the title page, and by sail if nothing was", async ({
  page,
}) => {
  await page.goto("/");
  const choice = page.getByRole("group", { name: TITLE.drive });
  await expect(choice.getByRole("radio")).toHaveCount(STARTERS.length);
  await expect(choice.getByRole("radio", { name: DRIVES.sail.name })).toBeChecked();
  for (const id of STARTERS) await expect(choice).toContainText(TITLE.drives[id]);
  await page.screenshot({ path: "shots/drives-title.png", animations: "disabled" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "shots/drives-title-phone.png", animations: "disabled" });
  await page.setViewportSize({ width: 1280, height: 800 });
  // By keyboard, along the choices.
  await choice.getByRole("radio", { name: DRIVES.sail.name }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(choice.getByRole("radio", { name: DRIVES.steam.name })).toBeChecked();
  await page.getByRole("button", { name: TITLE.start }).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save and leave" }).click();
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  const text = await page.evaluate(() => localStorage.getItem("sea-farer:save") ?? "");
  const { started, ship } = parseSave(text);
  expect([started, ship.drive]).toEqual(["steam", "steam"]);
  expect(ship.hold.coal).toBeGreaterThan(0);
});

test("another drive is ordered on the ship's page, and goes on the queue", async ({ page }) => {
  const game = seasoned(richHome());
  await open(page, game);
  await page.keyboard.press("KeyF");
  await page.getByRole("tab", { name: /ship/i }).first().click();
  const steam = page.getByTestId("refit-steam");
  await expect(steam).toContainText(DRIVES.steam.about);
  await expect(page.getByTestId("refit-sail")).toHaveCount(0);
  // Only a shipyard could do the big ones.
  await expect(page.getByTestId("refit-diesel")).toContainText("shipyard");
  await steam.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "shots/drives-refit.png", animations: "disabled" });
  await steam.getByRole("button", { name: REFIT.order }).click();
  await expect(steam).toContainText("One engine at a time");
  await page.screenshot({ path: "shots/drives-refit-ordered.png", animations: "disabled" });
});
