/** The game's own sounds, played into a file instead of a loudspeaker. Runs in a browser, not in Node. */
import type { Mood, Strength } from "../../src/app/sounds";
import { INSTRUMENTS, type InstrumentId } from "../../src/content/music";
import {
  BED_IDS,
  type BedId,
  SOUNDS,
  type SoundClass,
  type SoundId,
} from "../../src/content/sounds";
import { makeBed } from "../../src/sound/bed";
import { phraseFor } from "../../src/sound/compose";
import { type Desk, makeDesk, makeStock, type Stock } from "../../src/sound/desk";
import { play } from "../../src/sound/voice";
import { chanceFrom } from "./chance";
import {
  brightness,
  jump,
  lasts,
  loudest,
  loudnessOver,
  offCentre,
  onLaptop,
  peak,
  RATE,
} from "./listen";

export type Ears = Float32Array[];

let stock: Stock | null = null;

/** Seconds of whatever is played at the desk, at full volume. */
export async function record(
  seconds: number,
  perform: (desk: Desk, chance: () => number) => void,
  seed = 1,
): Promise<Ears> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const chance = chanceFrom(seed);
  stock ??= makeStock(ctx, chanceFrom(99));
  perform(makeDesk(ctx, stock), chance);
  const heard = await ctx.startRendering();
  return [heard.getChannelData(0), heard.getChannelData(1)];
}

/** Seconds a sound can take, with the air after it. */
const lengthOf = ({ layers }: SoundClass): number =>
  2 +
  Math.max(
    ...layers.map((l) => {
      const { times, every } = l.again ?? { times: 1, every: 0 };
      return (l.at ?? 0) + times * every + l.rise + (l.hold ?? 0) + l.fall;
    }),
  );

export const recordSound = (id: SoundId, seed = 1, gain?: number): Promise<Ears> =>
  record(
    lengthOf(SOUNDS[id]),
    (desk, chance) => {
      const recipe: SoundClass = SOUNDS[id];
      play(desk, desk.sounds, chance, {
        recipe: { ...recipe, gain: gain ?? recipe.gain },
        at: 0.05,
      });
    },
    seed,
  );

/** One note, held for a second and a half if it can be. */
export const recordNote = (id: InstrumentId, hz: number, gain?: number): Promise<Ears> =>
  record(12, (desk, chance) => {
    const recipe = { ...INSTRUMENTS[id], gain: gain ?? INSTRUMENTS[id].gain };
    const holds = recipe.held ? (id === "drone" ? 5 : 1.5) : 0;
    play(desk, desk.music, chance, { recipe, at: 0.05, pitch: hz, holds });
  });

const SILENCE: Strength = { level: 0, tone: 0 };

export const recordBed = (some: Partial<Record<BedId, Strength>>, seconds = 8): Promise<Ears> =>
  record(seconds, (desk, chance) => {
    const all = Object.fromEntries(BED_IDS.map((id) => [id, some[id] ?? SILENCE]));
    makeBed(desk, chance).set(all as Record<BedId, Strength>, false);
  });

/** Music for so many seconds, phrase after phrase, as the game would play it. */
export const recordMusic = (mood: Mood, seconds: number, seed = 1): Promise<Ears> =>
  record(
    seconds,
    (desk, chance) => {
      let from = 0.5;
      while (from < seconds) {
        const phrase = phraseFor(mood, chance);
        for (const { instrument, at, hz, holds, level } of phrase.notes) {
          if (from + at >= seconds) continue;
          const recipe = INSTRUMENTS[instrument];
          const how = { recipe, at: from + at, pitch: hz, holds: recipe.held ? holds : 0, level };
          play(desk, desk.music, chance, how);
        }
        from += phrase.lasts + phrase.rests;
      }
    },
    seed,
  );

export interface Measured {
  peak: number;
  loudest: number;
  onLaptop: number;
  /** The quietest 0.4 seconds, leaving out the first second. */
  quietest: number;
  offCentre: number;
  lasts: number;
  brightness: number;
  jump: number;
}

export const measure = (ears: Ears): Measured => ({
  peak: peak(ears),
  loudest: loudest(ears),
  onLaptop: onLaptop(ears),
  quietest: Math.min(...loudnessOver(ears).slice(10)),
  offCentre: offCentre(ears),
  lasts: lasts(ears),
  brightness: brightness(ears),
  jump: jump(ears),
});
