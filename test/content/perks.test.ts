import { describe, expect, it } from "vitest";
import { HULL_IDS } from "../../src/content/hulls";
import { PERK_IDS, PERK_PAIRS, PERKS, type Perk } from "../../src/content/perks";
import { STANDINGS } from "../../src/content/standing";
import { type Effects, NO_EFFECTS } from "../../src/content/trades";
import { DAY_SECONDS, HULL } from "../../src/content/tuning";
import { TOP_LEVEL } from "../../src/sim/experience";
import { ADDED } from "../../src/sim/fittings";
import { leastHands } from "../../src/sim/handling";
import { MORE_IS_BETTER } from "../helpers/effects";

const effectsIn = ({ effects }: Pick<Perk, "effects">) =>
  Object.entries(effects) as [keyof Effects, number][];

describe("perks", () => {
  it("uses they for whoever is at the helm", () => {
    expect(PERKS.weave.remark).toMatch(/\bthey're drunk\b/i);
    expect(PERKS.weave.remark).not.toMatch(/\bhelmsman\b/i);
  });

  it("come in pairs, one pair at each level from the second to the last, and no perk in two", () => {
    expect(PERK_PAIRS.map((pair) => pair.level)).toEqual(
      Array.from({ length: TOP_LEVEL - 1 }, (_, i) => i + 2),
    );
    const all = PERK_PAIRS.flatMap((pair) => pair.of);
    expect(new Set(all).size).toBe(all.length);
    expect(all.toSorted()).toEqual([...PERK_IDS].sort());
  });

  it.each(PERK_IDS)("%s only helps, and says by how much", (id) => {
    const perk: Perk = PERKS[id];
    const effects = effectsIn(perk);
    expect(effects.length).toBeGreaterThan(0);
    for (const [key, value] of effects) {
      expect(value > NO_EFFECTS[key], key).toBe(MORE_IS_BETTER[key]);
      const by = Math.abs(value - NO_EFFECTS[key]);
      const isAdded = ADDED.has(key);
      const number = isAdded ? `${by}` : `${Math.round(by * 100)}%`;
      expect(perk.does, key).toContain(number);
    }
    // A label ends like a sentence, and so does what the crew has to say about it.
    for (const words of [perk.does, perk.remark]) expect(words).toMatch(/[.!?]$/);
    expect(perk.name).not.toMatch(/[.!?]$/);
  });

  it("has nobody mending farther at sea than a patch goes", () => {
    expect(PERKS.patches.does).toContain(`up to ${HULL.patch.upTo}`);
  });

  it("says that repairs under way don't keep up with a hole, for as long as they don't", () => {
    const aDay = HULL.leak * (DAY_SECONDS / 60);
    expect(PERKS.patches.effects.mends).toBeLessThan(aDay);
    expect(PERKS.patches.does).toContain("can't keep up with a hole");
  });

  it("says that a short-handed ship still needs somebody, and takes no hand off the smallest", () => {
    const { effects, does } = PERKS.few;
    for (const kind of HULL_IDS) {
      const [all, few] = [NO_EFFECTS, effects].map((e) => leastHands(kind, e)) as [number, number];
      expect(few).toBeGreaterThanOrEqual(1);
      // Whole people, so it is as near to that share as they come.
      expect(Math.abs(all * effects.needs - few), kind).toBeLessThanOrEqual(0.5);
    }
    expect(does).toMatch(/about 15% fewer hands.*always at least one/);
  });

  it("gives nobody a way to move without wind, or out of the workshop's hands", () => {
    // Water depth and levels aren't effects at all. This is the one that would undo an engine.
    for (const id of PERK_IDS) expect(PERKS[id].effects).not.toHaveProperty("thrust");
  });

  it("are two different things to be good at in every pair", () => {
    for (const { of } of PERK_PAIRS) {
      const [one, other] = of.map((id) => effectsIn(PERKS[id]).map(([key]) => key));
      expect(
        one?.filter((key) => other?.includes(key)),
        of.join(),
      ).toEqual([]);
    }
  });
});

describe("a crew's standing", () => {
  it("starts from nothing, and helps a little more each time", () => {
    const [green, ...rest] = STANDINGS;
    expect([green.from, green.effects]).toEqual([0, {}]);
    expect(STANDINGS.map((s) => s.from)).toEqual([0, 100, 300, 800]);
    const by = (key: keyof Effects) => rest.map((s) => s.effects[key]);
    expect(by("speed")).toEqual([1.02, 1.04, 1.06]);
    expect(by("turn")).toEqual(by("speed"));
    expect(by("aim")).toEqual([1.03, 1.06, 1.1]);
    expect(by("rail")).toEqual([1.03, 1.06, 1.1]);
    expect(by("fells")).toEqual([0.95, 0.9, 0.82]);
  });
});
