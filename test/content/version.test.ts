import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { VERSION } from "../../src/content/version";

it("the version the game shows is the one in package.json", () => {
  const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
  expect(VERSION).toBe(version);
});
