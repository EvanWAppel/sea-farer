import { expect, it } from "vitest";
import { baseline, buildVersion } from "../../scripts/releases";
import { VERSION } from "../../src/content/version";

it("shows the Git build version and keeps the original package version as the baseline", () => {
  expect(baseline(process.cwd())).toBe("0.12.0");
  expect(VERSION).toBe(buildVersion());
});
