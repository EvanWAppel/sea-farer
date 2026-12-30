import { expect, test } from "@playwright/test";
import { VERSION } from "../src/content/version";

test("the start screen pairs the release with its environment even in a test game build", async ({
  page,
}) => {
  await page.goto("/?test");
  await expect(page.locator(".title .version")).toHaveText(`Version ${VERSION} Stable`);
});
