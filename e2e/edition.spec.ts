import { expect, test } from "@playwright/test";
import { buildVersion } from "../scripts/releases";

test("the start screen pairs the release with its environment even in a test game build", async ({
  page,
}) => {
  await page.goto("/?test");
  await expect(page.locator(".title .version")).toHaveText(`Version ${buildVersion()} Stable`);
});
