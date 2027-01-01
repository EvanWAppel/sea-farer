import { expect, type Page, test } from "@playwright/test";
import { LESSON_CARD } from "../src/content/lessons";
import { HUD, NOTICE, TITLE } from "../src/content/text";

async function namePlayer(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: TITLE.start }).click();
  const field = page.getByLabel("Character name");
  await field.fill(name);
  await page.getByRole("radio", { name: "Woman", exact: true }).check();
  await field.press("Enter");
}

test("a name alone cannot take the player ashore", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: TITLE.start }).click();
  const field = page.getByLabel("Character name");
  await field.fill("Jo");
  const choice = page.getByRole("group", { name: "Gender" });
  await expect(choice.getByRole("radio", { checked: true })).toHaveCount(0);
  const land = page.getByRole("button", { name: "Go ashore" });
  await expect(land).toBeDisabled();
  await field.press("Enter");
  await expect(field).toBeVisible();
  await choice.getByRole("radio", { name: "Man", exact: true }).check();
  await expect(land).toBeEnabled();
  await land.click();
  await page.getByRole("button", { name: /^No, thank you/ }).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("radio", { name: "Man", exact: true })).toBeChecked();
});

test("the declaration and Clara's answer precede the first lesson", async ({ page }) => {
  await namePlayer(page, "  Nell Gull  ");
  const beach = page.getByRole("dialog", { name: /Arcadia/ });
  await expect(beach).toContainText(
    "I am Nell Gull, and I am here to claim this island. For my empire, my megalomaniacal lust knows no bounds. Kneel before me, subjects.",
  );
  await expect(beach).toContainText(
    "Oh, hello. That's going to be fine. Nobody ever wanted to conquer us before. Do you want some help?",
  );
  const portrait = beach.getByRole("img", { name: /Clara/ });
  expect(await portrait.evaluate((img) => img.getBoundingClientRect().left)).toBeGreaterThan(
    await beach.locator(".speech").evaluate((el) => el.getBoundingClientRect().right),
  );
  await expect
    .poll(() => portrait.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.getByTestId("status")).toHaveCount(0);
  await page.screenshot({ path: "shots/arcadia.png" });
  await beach.getByRole("button", { name: /^Yes/ }).click();
  await expect(page.getByRole("region", { name: /Home port.*Arcadia/ })).toBeVisible();
  const card = page.getByTestId("lesson");
  await expect(card).toContainText("Clara");
  await expect(card.getByRole("img", { name: /Clara/ })).toBeVisible();
  await page.screenshot({ path: "shots/clara-sailing.png" });
  await card.getByRole("button", { name: LESSON_CARD.stop }).click();
  await expect(card).toHaveCount(0);
  await page.keyboard.press("Escape");
  const save = page.waitForEvent("download");
  await page.getByRole("button", { name: HUD.save }).click();
  expect((await save).suggestedFilename()).toContain("Nell-Gull");
  await page.getByRole("button", { name: HUD.quit }).click();
  await expect(page.getByRole("heading", { name: "Nell Gull" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /^Continue.*Nell Gull/ }).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a blank name stays on the form, and declining skips lessons", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await namePlayer(page, "    ");
  const field = page.getByLabel("Character name");
  await expect(field).toBeVisible();
  await field.fill("Jo");
  await field.press("Enter");
  const beach = page.getByRole("dialog", { name: /Arcadia/ });
  await expect(beach).toBeVisible();
  expect(await beach.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await page.screenshot({ path: "shots/arcadia-phone.png" });
  await beach.getByRole("button", { name: /^No/ }).click();
  await expect(page.getByTestId("status")).toBeVisible();
  await expect(page.getByText(NOTICE.start)).toHaveCount(0);
  await page.waitForTimeout(2200);
  await expect(page.getByTestId("lesson")).toHaveCount(0);
});

test("accepting after an earlier opt-out gives a readable first lesson at double text size", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() =>
    localStorage.setItem("sea-farer:settings", JSON.stringify({ lessons: false, text: 200 })),
  );
  await namePlayer(page, "Aster");
  const beach = page.getByRole("dialog", { name: /Arcadia/ });
  await expect(beach).toBeVisible();
  await page.screenshot({ path: "shots/arcadia-large.png" });
  await page.keyboard.press("Tab");
  const yes = beach.getByRole("button", { name: /^Yes/ });
  await expect(yes).toBeFocused();
  await expect(yes).toBeInViewport({ ratio: 1 });
  await expect(beach.locator(".islander")).toBeInViewport({ ratio: 1 });
  await yes.click();
  const card = page.getByTestId("lesson");
  await expect(card).toBeVisible();
  await page.screenshot({ path: "shots/clara-large.png" });
  await expect(card.getByRole("button", { name: LESSON_CARD.stop })).toBeInViewport({ ratio: 1 });
});

test("going back from the beach leaves the save library alone", async ({ page }) => {
  await namePlayer(page, "Sunny");
  await expect(page.getByRole("dialog", { name: /Arcadia/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: TITLE.start })).toBeVisible();
  await expect(page.getByRole("button", { name: TITLE.resume })).toHaveCount(0);
});
