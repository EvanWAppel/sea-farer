import { describe, expect, it } from "vitest";
import { GOODS, type Good } from "../../src/content/goods";
import {
  LANDMARK_IDS,
  LANDMARK_WORTH,
  LANDMARKS,
  type Landmark,
  type Outcome,
  PLACED,
  TALES,
  type TaleChoice,
} from "../../src/content/tales";
import { wayOut } from "../../src/sim/tales";

/** Roughly what one of each comes to in coin, for weighing cards against each other. */
const WORTH = {
  hull: 0.5,
  rig: 0.4,
  hands: 12,
  view: 5,
  loyalty: 3,
  gadget: 100,
  trade: -30,
  charts: 25,
};

const goodsWorth = (goods: Outcome["goods"] = {}) =>
  Object.entries(goods).reduce((sum, [good, n]) => sum + n * GOODS[good as Good].value, 0);

function worth(gives: Outcome = {}): number {
  const { goods, coin = 0, hull = 0, rig = 0, hands = 0, view = {}, loyalty = 0 } = gives;
  const views = Object.entries(view).reduce((n, [who, by]) => n + by * (who === "all" ? 4 : 1), 0);
  return (
    goodsWorth(goods) +
    coin +
    hull * WORTH.hull +
    rig * WORTH.rig +
    hands * WORTH.hands +
    views * WORTH.view +
    loyalty * WORTH.loyalty +
    (gives.gadget ? WORTH.gadget : 0) +
    (gives.trade ? WORTH.trade : 0) +
    (gives.charts ? WORTH.charts : 0)
  );
}

function expected({ costs, gives, or }: TaleChoice): number {
  const chance = or?.chance ?? 0;
  const cost = goodsWorth(costs?.goods) + (costs?.coin ?? 0);
  return worth(gives) * (1 - chance) + worth(or?.gives) * chance - cost;
}

const landmark = (id: (typeof LANDMARK_IDS)[number]): Landmark => LANDMARKS[id];
const small = LANDMARK_IDS.filter((id) => !landmark(id).continent);

describe("the cards", () => {
  it.each(LANDMARK_IDS)("%s has all its words, and a way out that costs nothing", (id) => {
    const { name, note, title, text, choices } = landmark(id);
    for (const words of [name, note, title, text]) expect(words.trim()).not.toBe("");
    expect(choices.length).toBeGreaterThanOrEqual(2);
    expect(choices.length).toBeLessThanOrEqual(4);
    expect(new Set(choices.map((c) => c.says)).size).toBe(choices.length);
    for (const { says, after, or, promised, gives } of choices as readonly TaleChoice[]) {
      expect(says).not.toBe("");
      expect(after).not.toBe("");
      if (or) {
        expect(or.after).not.toBe("");
        expect(or.chance).toBeGreaterThan(0);
        expect(or.chance).toBeLessThan(1);
      }
      // A promise has something in it, and is kept.
      if (promised) expect([Boolean(gives), or]).toEqual([true, undefined]);
    }
    const out = choices[wayOut(TALES[id]) ?? -1] as TaleChoice | undefined;
    expect(out).toBeDefined();
    expect([out?.costs, out?.gives, out?.or]).toEqual([undefined, undefined, undefined]);
  });

  it("are spread over the rings, with more than enough for a planet", () => {
    expect(small).toHaveLength(14);
    expect(LANDMARK_IDS.length - small.length).toBe(3);
    for (const ring of ["inner", "middle", "rim"] as const)
      expect(small.filter((id) => landmark(id).ring === ring).length).toBeGreaterThanOrEqual(
        Math.ceil(PLACED.landmarks / 3),
      );
    expect(new Set(LANDMARK_IDS.map((id) => landmark(id).name)).size).toBe(LANDMARK_IDS.length);
  });

  it("can go wrong in at least a third of the places", () => {
    const risky = small.filter((id) =>
      (landmark(id).choices as readonly TaleChoice[]).some((c) => c.or && worth(c.or.gives) < 0),
    );
    expect(risky.length).toBeGreaterThanOrEqual(small.length / 3);
  });

  it.each(LANDMARK_IDS)("%s is worth a detour, and no more", (id) => {
    const [least, most] = LANDMARK_WORTH[landmark(id).ring];
    const best = Math.max(...(landmark(id).choices as readonly TaleChoice[]).map(expected));
    expect(best).toBeGreaterThanOrEqual(least);
    expect(best).toBeLessThanOrEqual(most);
  });
});
