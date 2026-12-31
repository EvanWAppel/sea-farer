import { describe, expect, it } from "vitest";
import type { Mood } from "../../src/app/sounds";
import {
  INSTRUMENTS,
  MODES,
  type ModeId,
  MUSIC,
  TEMPERS,
  type TemperId,
} from "../../src/content/music";
import { type Phrase, phraseFor, pitchOf } from "../../src/sound/compose";
import { chanceFrom } from "../helpers/chance";

const moods: Mood[] = (Object.keys(MODES) as ModeId[]).flatMap((mode) =>
  (Object.keys(TEMPERS) as TemperId[]).map((temper) => ({ mode, temper })),
);

function phrases(mood: Mood, count = 300): Phrase[] {
  const chance = chanceFrom(7);
  return Array.from({ length: count }, () => phraseFor(mood, chance));
}

/** Share of the time that nobody is playing a tune. */
const resting = (all: Phrase[]): number => {
  const rests = all.reduce((sum, p) => sum + p.rests, 0);
  return rests / all.reduce((sum, p) => sum + p.rests + p.lasts, 0);
};

/** Notes a minute. */
const density = (all: Phrase[]): number =>
  (60 * all.reduce((sum, p) => sum + p.notes.length, 0)) /
  all.reduce((sum, p) => sum + p.rests + p.lasts, 0);

describe("the music", () => {
  it.each(moods)("keeps to the notes of its mode: $mode, $temper", (mood) => {
    for (const { notes } of phrases(mood, 60)) {
      expect(notes.length).toBeGreaterThan(0);
      for (const { hz, instrument } of notes) {
        const twelfths = 12 * Math.log2(hz / MUSIC.low);
        expect(twelfths).toBeCloseTo(Math.round(twelfths), 6);
        expect(MODES[mood.mode]).toContain(((Math.round(twelfths) % 12) + 12) % 12);
        expect(INSTRUMENTS).toHaveProperty(instrument);
        // Nothing that rattles a table or hurts a dog.
        expect(hz).toBeGreaterThan(60);
        expect(hz).toBeLessThan(1500);
      }
    }
  });

  it("never plays the same phrase twice in a while", () => {
    const tunes = phrases({ mode: "easy", temper: "day" }).map(({ notes, rests }) =>
      JSON.stringify([notes.map((n) => [n.instrument, Math.round(n.hz), n.at.toFixed(2)]), rests]),
    );
    expect(new Set(tunes).size).toBe(tunes.length);
  });

  it("rests more than it plays, except in a fight", () => {
    for (const mode of Object.keys(MODES) as ModeId[]) {
      expect(resting(phrases({ mode, temper: "day" }))).toBeGreaterThan(0.6);
      expect(resting(phrases({ mode, temper: "night" }))).toBeGreaterThan(0.6);
      expect(resting(phrases({ mode, temper: "fight" }))).toBeGreaterThan(0.2);
    }
  });

  it("is sparser at night and busier in a fight", () => {
    const at = (temper: TemperId) => density(phrases({ mode: "middling", temper }));
    expect(at("night")).toBeLessThan(at("day"));
    expect(at("day")).toBeLessThan(at("danger"));
    expect(at("danger")).toBeLessThan(at("fight"));
  });

  it("mostly comes to rest on the note it is about", () => {
    const home = phrases({ mode: "middling", temper: "day" }).filter(({ notes }) => {
      const last = notes.filter((n) => n.level > 0.7 && n.instrument !== "drone").at(-1);
      const octaves = Math.log2((last?.hz ?? 0) / MUSIC.low);
      return Math.abs(octaves - Math.round(octaves)) < 1e-6;
    });
    expect(home.length / 300).toBeGreaterThan(0.6);
  });

  it("goes up an octave after the last note of a mode, and down below the first", () => {
    expect(pitchOf("easy", 5, 0)).toBeCloseTo(MUSIC.low * 2);
    expect(pitchOf("easy", 0, 1)).toBeCloseTo(MUSIC.low * 2);
    expect(pitchOf("easy", -1, 1)).toBeCloseTo(MUSIC.low * 2 ** (9 / 12));
  });
});
