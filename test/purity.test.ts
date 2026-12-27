import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { violations } from "./helpers/purity";

// D-002: the simulation has no page, no clock and no built-in randomness. The compiler blocks the
// page (tsconfig.sim.json); this blocks what plain ES still allows, and imports that would bring
// the page's types back in.
const check = (code: string, file = "src/sim/x.ts") => violations(file, code);

describe("the purity check", () => {
  it.each([
    ["Math.random()", "const x = Math.random();"],
    ["random by destructuring", "const { random } = Math;"],
    ["random by lookup", 'const x = Math["ran" + "dom"]();'],
    ["random after a string with slashes", 'const x = ["https://x", Math.random()];'],
    ["the clock", "const t = Date.now();"],
    ["the clock through Intl", "const t = new Intl.DateTimeFormat().format();"],
    ["the page", "const w = window.innerWidth;"],
    ["globalThis", "const g = globalThis;"],
    ["an import from the renderer", 'import { draw } from "../render/chart";'],
    ["a type import from a package", 'import type { VNode } from "preact";'],
    ["an import only for its effects", 'import "../render/chart";'],
    ["a re-export from outside", 'export * from "../app/session";'],
    ["a dynamic import", 'const m = import("./rng");'],
  ])("catches %s", (_, code) => {
    expect(check(code)).not.toEqual([]);
  });

  it("catches .tsx files, which the simulation's compiler settings skip", () => {
    expect(check("export const x = 1;", "src/content/x.tsx")).not.toEqual([]);
  });

  it.each([
    ["ordinary maths", "const x = Math.sin(1) + Math.PI;"],
    ["a sibling", 'import { next } from "./rng";'],
    ["content", 'import { WIND } from "../content/tuning";'],
    ["words in comments and strings", '// Math.random and Date\nconst x = "window";'],
  ])("allows %s", (_, code) => {
    expect(check(code)).toEqual([]);
  });

  it("lets the bot use its own files, and nobody else", () => {
    const code = 'import { hunt } from "../bot/hunt";';
    expect(check(code, "src/bot/bot.ts")).toEqual([]);
    expect(check(code, "src/sim/x.ts")).not.toEqual([]);
    expect(check('import { draw } from "../render/chart";', "src/bot/bot.ts")).not.toEqual([]);
  });

  it("allows a nested folder to import its parent", () => {
    expect(check('import { next } from "../rng";', "src/sim/battle/x.ts")).toEqual([]);
  });
});

describe("src/sim, src/content and src/bot stay pure", () => {
  const files = ["src/sim", "src/content", "src/bot"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.[cm]?[jt]sx?$/.test(f))
      .map((f) => join(dir, f)),
  );

  it("finds the files", () => expect(files).toContain("src/sim/rng.ts"));

  it.each(files)("%s", (file) => {
    expect(violations(file, readFileSync(file, "utf8"))).toEqual([]);
  });
});
