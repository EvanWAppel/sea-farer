import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PALETTE_IDS } from "../../src/app/settings";
import { SHEET } from "../../src/content/paper";
import { INK, PALETTES } from "../../src/render/ink";
import { contrast, over } from "../helpers/sight";

/** What the first rule for exactly this says of something, in one of the page's own styles. */
function said(file: string, selector: string, what: string): string {
  const css = readFileSync(join(import.meta.dirname, "../../src/ui", file), "utf8");
  const rule = css.split("}").find((r) => r.split("{")[0]?.trim().split("\n").at(-1) === selector);
  const value = rule?.match(new RegExp(`[\\n ]${what}: ([^;]+);`))?.[1];
  if (!value) throw new Error(`${selector} has no ${what} in ${file}`);
  return value;
}

/** Nothing under words is darker than this, stains and all. */
const PAGE = "#f3e9d0";

describe("small words that are over something else", () => {
  it.each(["hover", "active"])("keeps Harm readable on %s, including over a stain", (state) => {
    const selector = `button[data-kind="harm"]:${state}`;
    const css = readFileSync("src/styles.css", "utf8");
    const wash = said(
      "../styles.css",
      css.includes(selector) ? selector : `button:${state}`,
      "background",
    );
    const strength = Number(/rgb\(43 58 66 \/ (\d+)%\)/.exec(wash)?.[1]) / 100;
    for (const page of [SHEET.clean, SHEET.stain])
      for (const { red } of Object.values(PALETTES))
        expect(contrast(red, over(INK, page, strength))).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps a selected ship readable when hovered", () => {
    const wash = said("flotilla.css", ".flotilla", "--wash");
    expect(said("flotilla.css", ".flotilla ol > li[data-selected]", "background")).toBe(
      "var(--wash)",
    );
    expect(said("flotilla.css", ".flotilla .flotilla-select:hover", "background")).toBe(
      "var(--wash)",
    );
    const strength = Number(/var\(--glow\) (\d+)%/.exec(wash)?.[1]) / 100;
    for (const page of [SHEET.clean, SHEET.stain])
      for (const { words, red } of Object.values(PALETTES)) {
        const apply = (under: string) =>
          over(words, wash.includes("var(--sheet)") ? SHEET.clean : under, strength);
        for (const ink of [words, red])
          expect(contrast(ink, apply(apply(page)))).toBeGreaterThanOrEqual(4.5);
      }
  });

  it("can be read on the badge of a key, under the mouse as well", () => {
    const alpha = Number(said("dealing.css", "kbd", "opacity"));
    for (const under of [PAGE, over(INK, PAGE, 0.12)])
      expect(contrast(over(INK, under, alpha), under)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([".weather figcaption", ".works-state"])(
    "can be read in the dark corners of the battle map: %s",
    (selector) => {
      const darkest = /(#\w{6})\)$/.exec(said("battle/battle.css", ".battle .map", "background"));
      const file = selector === ".works-state" ? "battle/machine.css" : "battle/battle.css";
      const [, share] =
        /^rgb\(255 250 240 \/ (\d+)%\)$/.exec(said(file, selector, "background")) ?? [];
      const under = over("#fffaf0", darkest?.[1] ?? "", Number(share) / 100);
      const inks = [INK, "#0b6660", ...PALETTE_IDS.map((id) => PALETTES[id].words)];
      for (const ink of inks) expect(contrast(ink, under), ink).toBeGreaterThanOrEqual(4.5);
    },
  );
});
