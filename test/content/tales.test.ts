import { describe, expect, it } from "vitest";
import { prospects, worthOf } from "../../src/bot/worth";
import { EVENT_IDS } from "../../src/content/events";
import {
  LANDMARK_IDS,
  LANDMARK_WORTH,
  LANDMARKS,
  type Landmark,
  PLACED,
  TALES,
  type Tale,
  type TaleChoice,
} from "../../src/content/tales";
import { wayOut } from "../../src/sim/tales";

const landmark = (id: (typeof LANDMARK_IDS)[number]): Landmark => LANDMARKS[id];
const small = LANDMARK_IDS.filter((id) => !landmark(id).continent);

describe("the cards", () => {
  it.each([...LANDMARK_IDS, ...EVENT_IDS])("%s has its words, and a way out for nothing", (id) => {
    const { title, text, choices }: Tale = TALES[id];
    for (const words of [title, text]) expect(words.trim()).not.toBe("");
    expect(choices.length).toBeGreaterThanOrEqual(2);
    expect(choices.length).toBeLessThanOrEqual(4);
    expect(new Set(choices.map((c) => c.says)).size).toBe(choices.length);
    for (const { says, after, or, promised, gives } of choices) {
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
    const out = choices[wayOut(TALES[id]) ?? -1];
    expect(out).toBeDefined();
    expect([out?.costs, out?.gives, out?.or, out?.as]).toEqual(Array(4).fill(undefined));
  });

  it.each(LANDMARK_IDS)("%s has a name, and a note for the chart", (id) => {
    const { name, note } = landmark(id);
    for (const words of [name, note]) expect(words.trim()).not.toBe("");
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
      (landmark(id).choices as readonly TaleChoice[]).some((c) => c.or && worthOf(c.or.gives) < 0),
    );
    expect(risky.length).toBeGreaterThanOrEqual(small.length / 3);
  });

  it.each(LANDMARK_IDS)("%s is worth a detour, and no more", (id) => {
    const [least, most] = LANDMARK_WORTH[landmark(id).ring];
    const best = Math.max(
      ...(landmark(id).choices as readonly TaleChoice[]).map((c) => prospects(c).mean),
    );
    expect(best).toBeGreaterThanOrEqual(least);
    expect(best).toBeLessThanOrEqual(most);
  });
});
