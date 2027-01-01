import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SHEET, SINGE } from "../../src/content/paper";
import { INK, PALETTES } from "../../src/render/ink";
import {
  ACROSS,
  edge,
  FINE,
  foxing,
  mottle,
  type Picture,
  ring,
  svgOf,
  tide,
} from "../../src/render/paper";
import { contrast, over } from "../helpers/sight";

/** What cards were on before there was any of this. */
const PAGE = "#f3e9d0";
const CARDS = Array.from({ length: SINGE.kinds.card }, (_, kind) => edge(kind, true));
const PAGES = Array.from({ length: SINGE.kinds.page }, (_, kind) => edge(kind, false));
const MARKS: [string, Picture][] = [
  ["a ring", ring()],
  ["a tide line", tide(0)],
  ["another", tide(1)],
  ["foxing", foxing()],
  ["the unevenness", mottle()],
];

/** The corners of each closed line of a path that is only straight lines, in the picture's own size. */
function lines(d: string): [number, number][][] {
  return d.split("z").flatMap((line) => {
    // The box right round it, and the one inside it, are written another way.
    if (!line || /[HV]/.test(line)) return [];
    let [x, y] = [0, 0];
    const steps = line.slice(1).split(/[l ]/).filter(Boolean).map(Number);
    return [
      Array.from({ length: steps.length / 2 }, (_, i): [number, number] => {
        x += steps[2 * i] as number;
        y += steps[2 * i + 1] as number;
        return [x / FINE, y / FINE];
      }),
    ];
  });
}
const inward = ([x, y]: [number, number]) => Math.min(x, y, ACROSS - x, ACROSS - y);

describe("old paper", () => {
  it("is never a worse thing to read from than plain paper was, however much of it is stained", () => {
    const inks = [INK, ...Object.values(PALETTES).flatMap(({ red, words }) => [red, words])];
    for (const ink of inks) {
      expect(contrast(ink, SHEET.stain)).toBeGreaterThanOrEqual(contrast(ink, PAGE));
      // What is said quietly lets some of the paper through.
      const [here, before] = [SHEET.stain, PAGE].map((p) => contrast(over(ink, p, 0.6), p));
      expect(here).toBeGreaterThanOrEqual(before as number);
    }
    // Stain over clean is somewhere between the two, and stain over stain no darker than stain.
    const bytes = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
    for (const [i, clean] of bytes(SHEET.clean).entries())
      expect(bytes(SHEET.stain)[i]).toBeLessThanOrEqual(clean);
  });

  it.each(MARKS)("has only stain in %s", (_, { shapes }) => {
    expect(new Set(shapes.map((s) => s.fill))).toEqual(new Set([SHEET.stain]));
  });

  it("is burnt only where no words go", () => {
    for (const { shapes } of [...CARDS, ...PAGES]) {
      const burnt = shapes.filter((s) => s.fill !== SHEET.clean && s.fill !== SHEET.stain);
      expect(burnt.length).toBeGreaterThan(0);
      for (const point of burnt.flatMap((s) => lines(s.d)).flat())
        expect(inward(point)).toBeLessThanOrEqual(SINGE.dark);
    }
  });

  it("stains no further in than the edge is cut", () => {
    for (const { shapes } of [...CARDS, ...PAGES])
      for (const point of shapes.flatMap((s) => lines(s.d)).flat())
        expect(inward(point)).toBeLessThan(SINGE.band);
  });

  it("has sides that can be laid end to end", () => {
    for (const { shapes, within = "" } of [...CARDS, ...PAGES]) {
      for (const line of [within, ...shapes.map((s) => s.d)].flatMap(lines)) {
        const at = (x: number) => line.find((p) => p[0] === x && p[1] < SINGE.band)?.[1];
        expect(at(SINGE.band)).toBeDefined();
        expect(at(SINGE.band)).toBe(at(SINGE.band + SINGE.side));
      }
    }
  });

  it("can be cut off anywhere down the sides of a card without a step in it", () => {
    for (const { within = "" } of CARDS) {
      const left = (lines(within)[0] ?? []).filter(([x, y]) => x < 9 && y > 20 && y < ACROSS - 20);
      const xs = left.map(([x]) => x);
      expect(left.length).toBeGreaterThan(100);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1.5);
    }
  });

  it("is a different edge each time, and the same one every time it is drawn", () => {
    const drawn = [...CARDS, ...PAGES].map(svgOf);
    expect(new Set(drawn).size).toBe(drawn.length);
    expect(svgOf(edge(0, true))).toBe(drawn[0]);
  });

  it("is what the styles say it is", () => {
    const css = readFileSync("src/styles.css", "utf8") + readFileSync("src/ui/paper.css", "utf8");
    const all = (name: string) =>
      [...css.matchAll(new RegExp(`--${name}: ([^;]+);`, "g"))].map((m) => m[1] as string);
    expect(all("sheet")).toEqual([SHEET.clean]);
    // The edge outside the box and in its border is as deep as it may be dark, at the size it is shown.
    const [out, singe, band] = [all("out"), all("singe"), all("band")].map((a) =>
      a.map(Number.parseFloat),
    );
    expect(band).toHaveLength(2);
    for (const [i, wide] of (band ?? []).entries())
      expect((out?.[i] ?? 0) + (singe?.[i] ?? 0)).toBeGreaterThanOrEqual(
        (SINGE.dark * wide) / SINGE.band,
      );
  });
});
