import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INSTRUMENTS } from "../../src/content/music";
import { SITE_KIND_IDS } from "../../src/content/sites";
import { type Recipe, SOUND_IDS, SOUNDS } from "../../src/content/sounds";

describe("the sounds", () => {
  const notes = readFileSync("docs/SOUND.md", "utf8");
  it.each(SOUND_IDS)("%s is written up", (id) => expect(notes).toContain(`\`${id}\``));

  const all: [string, Recipe][] = [...Object.entries(SOUNDS), ...Object.entries(INSTRUMENTS)];
  it.each(all)("%s neither starts nor stops with a click", (_, { layers }) => {
    for (const { rise, fall } of layers) {
      expect(rise).toBeGreaterThanOrEqual(0.002);
      expect(fall).toBeGreaterThanOrEqual(0.03);
    }
  });

  it("there is one for each kind of place to work, all different", () => {
    const work = SITE_KIND_IDS.map((kind) => JSON.stringify(SOUNDS[`work-${kind}`].layers));
    expect(new Set(work).size).toBe(SITE_KIND_IDS.length);
  });
});
