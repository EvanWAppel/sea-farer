import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("never uses a canvas filter, which is slow on every frame and missing in Safari", () => {
  const files = readdirSync("src/render").filter((f) => f.endsWith(".ts"));
  expect(files.length).toBeGreaterThan(20);
  const filtered = files.filter((f) =>
    /\.filter\s*=(?!=)/.test(readFileSync(`src/render/${f}`, "utf8")),
  );
  expect(filtered).toEqual([]);
});
