import { expect, test } from "@playwright/test";

test("the page loads without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sea Farer" })).toBeVisible();
  expect(errors).toEqual([]);
});
