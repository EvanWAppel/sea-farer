import { describe, expect, it } from "vitest";
import { prospects, worthOf } from "../../src/bot/worth";
import { EVENT_IDS } from "../../src/content/events";
import {
  LANDMARK_IDS,
  LANDMARK_WORTH,
  LANDMARKS,
  type Landmark,
  MARK_IDS,
  MARKS,
  PLACED,
  TALES,
  type Tale,
  type TaleChoice,
} from "../../src/content/tales";
import { wayOut } from "../../src/sim/tales";
import { OLD_BAND } from "../helpers/difficulty";

const landmark = (id: (typeof LANDMARK_IDS)[number]): Landmark => LANDMARKS[id];
const small = LANDMARK_IDS.filter((id) => !landmark(id).continent);

describe("the cards", () => {
  it.each([...MARK_IDS, ...EVENT_IDS])("%s has its words, and a way out for nothing", (id) => {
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

  it.each(MARK_IDS)("%s has a name, and a note for the chart", (id) => {
    const { name, note } = MARKS[id];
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
    const [least, most] = LANDMARK_WORTH[OLD_BAND[landmark(id).ring]];
    const best = Math.max(
      ...(landmark(id).choices as readonly TaleChoice[]).map((c) => prospects(c).mean),
    );
    expect(best).toBeGreaterThanOrEqual(least);
    expect(best).toBeLessThanOrEqual(most);
  });
});

describe("the continents", () => {
  const coasts = LANDMARK_IDS.filter((id) => landmark(id).continent).map(
    (id) => landmark(id).coast ?? [],
  );

  /** Stretches of coast less than 0.75 of the way out, by how many points and how far in they go. */
  const bays = (coast: readonly number[]) => {
    const from = coast.indexOf(1);
    const round = [...coast.slice(from), ...coast.slice(0, from)];
    return round
      .map((c) => (c < 0.75 ? c.toFixed(2) : "|"))
      .join(" ")
      .split("|")
      .map((b) => b.trim().split(" ").filter(Boolean).map(Number))
      .filter((b) => b.length > 0)
      .map((b) => ({ wide: b.length / coast.length, deep: Math.min(...b) }));
  };

  it("have a coast worth sailing along: a cape or two, and a bay or two", () => {
    for (const coast of coasts) {
      expect(Math.max(...coast)).toBe(1);
      const deep = bays(coast).filter((b) => b.deep < 0.6);
      expect(deep.length).toBeGreaterThanOrEqual(1);
      expect(deep.length).toBeLessThanOrEqual(3);
      expect(Math.min(...deep.map((b) => b.deep))).toBeLessThan(0.4);
      // Wide enough to turn round in.
      for (const { wide } of deep) expect(wide).toBeGreaterThanOrEqual(0.1);
    }
  });

  it("are not each other turned round", () => {
    const apart = (a: readonly number[], b: readonly number[], by: number) =>
      a.reduce((n, c, i) => n + Math.abs(c - (b[(i + by) % b.length] ?? 0)), 0) / a.length;
    coasts.forEach((a, i) => {
      for (const b of coasts.slice(i + 1))
        for (let by = 0; by < b.length; by++) expect(apart(a, b, by)).toBeGreaterThan(0.05);
    });
  });
});
