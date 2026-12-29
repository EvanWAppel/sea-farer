import { describe, expect, it } from "vitest";
import { prospects, worthOf } from "../../src/bot/worth";
import { ROLE_IDS } from "../../src/content/crew";
import { EVENT_IDS, EVENTS, type EventId, type Happening } from "../../src/content/events";
import type { TaleChoice } from "../../src/content/talk";

const all = EVENT_IDS.map((id) => ({ id, ...(EVENTS[id] as Happening) }));
const marksOf = ({ choices }: Happening) =>
  choices.flatMap((c) => [c.as, c.or?.as]).filter((m) => m !== undefined);
/** Every choice but the way out. */
const real = ({ choices }: Happening): TaleChoice[] =>
  choices.filter((c) => c.costs || c.gives || c.or || c.as);
const wordsOf = ({ title, text, choices }: Happening) => [
  title,
  text,
  ...choices.flatMap((c) => [c.says, c.after, c.or?.after ?? ""]),
];

/** In coin. */
const TASTE = 6;

/** Free, sure, and nothing bad about it. */
const isGift = (c: TaleChoice) =>
  !c.costs && !c.or && c.gives !== undefined && prospects(c).worst > 0;

describe("what happens", () => {
  it("is enough for a long game", () => {
    expect(all.length).toBeGreaterThanOrEqual(40);
    // Somewhere to happen for somebody who has only a boat.
    const early = all.filter((e) => !e.when || Object.keys(e.when).length === 0);
    expect(early.length).toBeGreaterThanOrEqual(10);
    for (const place of ["sea", "rim", "ship", "empty", "port", "home", "island"] as const)
      expect(all.filter((e) => e.at.includes(place)).length).toBeGreaterThanOrEqual(2);
  });

  it("comes of something about a dozen times, and everything remembered comes to something", () => {
    const later = all.filter((e) => e.when?.follows);
    expect(later.length).toBeGreaterThanOrEqual(12);
    for (const { id, when, again } of later) {
      expect(again).toBeUndefined();
      const { event, as } = when?.follows ?? { event: "", as: [] };
      expect(EVENT_IDS).toContain(event);
      expect(event).not.toBe(id);
      expect(as.length).toBeGreaterThan(0);
      const marks = marksOf(EVENTS[event as EventId]);
      for (const mark of as) expect(marks).toContain(mark);
    }
    for (const event of all)
      for (const mark of marksOf(event))
        expect(
          later.some(
            ({ when: w }) => w?.follows?.event === event.id && w.follows.as.includes(mark),
          ),
        ).toBe(true);
  });

  it.each(all)("$id has a real choice in it", (event) => {
    const choices = real(event);
    expect(choices.length).toBeGreaterThanOrEqual(1);
    // One free gift and nothing else is a right answer.
    if (choices.length === 1) expect(isGift(choices[0] as TaleChoice)).toBe(false);
    // No one of them beats another however it goes, by more than a taste for hands over charts explains.
    for (const a of choices)
      for (const b of choices)
        if (a !== b && !a.as && !b.as)
          expect(prospects(a).worst).toBeLessThan(prospects(b).best + TASTE);
  });

  it.each(all)("$id gives a little, and never takes a lot", (event) => {
    const means = real(event).map((c) => prospects(c).mean);
    expect(Math.max(...means)).toBeLessThanOrEqual(33);
    for (const c of real(event)) {
      expect(prospects(c).worst).toBeGreaterThanOrEqual(-36);
      expect(prospects(c).best).toBeLessThanOrEqual(50);
    }
  });

  it("goes wrong in some of them, and is worth something in most", () => {
    const risky = all.filter((e) => real(e).some((c) => c.or && worthOf(c.or.gives) < 0));
    expect(risky.length).toBeGreaterThanOrEqual(all.length / 3);
    const good = all.filter((e) => real(e).some((c) => prospects(c).mean > 0));
    expect(good.length).toBeGreaterThanOrEqual(all.length * 0.9);
  });

  it.each(all)("$id only calls people by names that somebody has", (event) => {
    const { when = {} } = event;
    const names: string[] =
      wordsOf(event)
        .join(" ")
        .match(/\{[^}]*\}/g) ?? [];
    for (const name of names) expect(["{ship}", "{captain}", "{hand}", "{works}"]).toContain(name);
    if (names.includes("{captain}")) expect(when.captains?.least).toBeGreaterThanOrEqual(1);
    if (names.includes("{hand}")) expect(ROLE_IDS).toContain(when.role);
  });

  it("changes what a port or an island thinks only where there is one", () => {
    for (const { at, choices } of all) {
      const gives = choices.flatMap((c: TaleChoice) => [c.gives, c.or?.gives]);
      if (gives.some((g) => g?.goodwill)) expect(at).toEqual(["port"]);
      if (gives.some((g) => g?.stability)) expect(at).toEqual(["island"]);
    }
  });

  it("doesn't say the same thing twice, nor go on", () => {
    const words = all.flatMap(wordsOf).filter((w) => w !== "");
    expect(new Set(all.map((e) => e.title)).size).toBe(all.length);
    expect(new Set(all.map((e) => e.text)).size).toBe(all.length);
    for (const { text } of all) {
      const sentences = text
        .replace("Mr. ", "Mr ")
        .split(/[.?!]”?(?: |$)/)
        .filter((s) => s !== "");
      expect(sentences.length).toBeLessThanOrEqual(4);
    }
    // Curly quotes only, and no space where there should be one sentence.
    for (const w of words) expect(w).not.toMatch(/["`]| {2}|\s$|—/);
  });
});
