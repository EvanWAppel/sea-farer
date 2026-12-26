import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// D-002: the simulation has no page, no clock and no built-in randomness. The compiler blocks the
// DOM (tsconfig.sim.json); this catches what plain ES still allows.
const FORBIDDEN: [string, RegExp][] = [
  ["Math.random", /\bMath\s*(\.\s*random|\[)/],
  ["Date", /\bDate\b/],
  ["performance", /\bperformance\b/],
  ["globalThis", /\bglobalThis\b/],
  ["an import from outside sim/content", /from\s+"\.\.\/(?!sim\/|content\/)/],
];

function violations(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  return FORBIDDEN.filter(([, re]) => re.test(code)).map(([name]) => name);
}

function files(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(dir, f));
}

describe("src/sim and src/content stay pure", () => {
  it("the check itself catches violations", () => {
    expect(violations("const x = Math.random()")).toEqual(["Math.random"]);
    expect(violations("const t = Date.now()")).toEqual(["Date"]);
    expect(violations('import { draw } from "../render/chart"')).toHaveLength(1);
    expect(violations('import { SAIL } from "../content/tuning"')).toEqual([]);
    expect(violations("// Math.random is banned")).toEqual([]);
  });

  it.each([...files("src/sim"), ...files("src/content")])("%s", (file) => {
    expect(violations(readFileSync(file, "utf8"))).toEqual([]);
  });
});
