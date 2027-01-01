import { describe, expect, it } from "vitest";
import { doingWords, fittingDoes, personDoes } from "../../src/app/ships";
import { ROLE_IDS, ROLES, TRAIT_IDS, TRAITS } from "../../src/content/crew";
import { FITTINGS } from "../../src/content/fittings";
import { effectWords, WANTED } from "../../src/content/fleet-words";
import type { Gear } from "../../src/content/goods";
import { HULL_IDS, HULLS, type HullClass, type HullId } from "../../src/content/hulls";
import { type Effects, NO_EFFECTS } from "../../src/content/trades";
import { fittingOf } from "../../src/sim/fittings";

/** Hulls from the one with the most of something to the one with the least. */
const by = (of: (hull: HullClass) => number, among: readonly HullId[] = HULL_IDS) =>
  [...among].sort((a, b) => of(HULLS[b]) - of(HULLS[a]));

describe("why anybody would want each hull", () => {
  it("says of each only what its numbers bear out", () => {
    const { skiff, cutter, sloop, frigate } = HULLS;
    expect(Object.keys(WANTED)).toEqual([...HULL_IDS]);

    expect(by((h) => h.turn)[0]).toBe("skiff");
    expect(skiff.minHands).toBe(1);

    const armed = HULL_IDS.filter((id) => HULLS[id].slots.plate > 0);
    expect(armed[0]).toBe("cutter");
    expect(fittingOf("guns").least).toBe("cutter");
    expect(cutter.minHands).toBe(4);

    expect(by((h) => h.speed)[0]).toBe("sloop");
    expect(sloop.slots.gadget).toBe(2);

    expect(by((h) => h.hold / h.minHands, armed)[0]).toBe("brig");

    expect(frigate.slots).toMatchObject({ arms: 4, plate: 2 });
    expect(by((h) => h.speed)[1]).toBe("frigate");

    expect(by((h) => h.hold)[0]).toBe("leviathan");
    expect(by((h) => h.maxHands)[0]).toBe("leviathan");
    expect(by((h) => h.tough)[0]).toBe("leviathan");
    expect(by((h) => h.turn).at(-1)).toBe("leviathan");
  });
});

describe("what things do, in words", () => {
  const effects = Object.keys(NO_EFFECTS) as (keyof Effects)[];

  it("tells good from bad for every effect, and says nothing of one that does nothing", () => {
    for (const id of effects) {
      const [more, less] = [0.1, -0.1].map((d) => effectWords(id, NO_EFFECTS[id] + d));
      expect(more?.good, id).not.toBe(less?.good);
      expect(more?.says, id).not.toBe(less?.says);
      expect(effectWords(id, NO_EFFECTS[id])).toBeNull();
    }
    expect(effectWords("speed", 0.97)).toEqual({ says: "3% slower", good: false });
    expect(effectWords("needs", 0.75)?.good).toBe(true);
  });

  it("leaves out no effect of any fitting, gains or drawbacks", () => {
    for (const id of Object.keys(FITTINGS) as Gear[]) {
      const { gains, costs } = fittingDoes(id, "leviathan");
      const count = Object.keys(fittingOf(id).effects ?? {}).length;
      expect(gains.length + costs.length, id).toBeGreaterThanOrEqual(count);
      // Whatever has nothing to say here has to say it in its description.
      if (count === 0 && gains.length === 0) expect(FITTINGS[id].about, id).not.toBe("");
    }
    expect(doingWords(fittingDoes("strakes", "cutter"))).toBe(
      "The hull takes 30% less damage and the first set raises crossing fitness by one unless the hull is tarred. But 3% slower.",
    );
    expect(doingWords(fittingDoes("hold", "cutter"))).toMatch(/^Carries \d+ more/);
  });

  it("says something of everybody there is to sign on, by what they and their trait do", () => {
    for (const role of ROLE_IDS)
      for (const trait of TRAIT_IDS) {
        const { gains, costs } = personDoes({ role, trait });
        const ids = new Set(Object.keys({ ...ROLES[role].effects, ...TRAITS[trait].effects }));
        expect(gains.length + costs.length, `${role} ${trait}`).toBe(ids.size);
      }
    expect(doingWords(personDoes({ role: "cook", trait: "heavy" }))).toBe(
      "Eats 25% less. But carries 4 less.",
    );
  });
});
