import type { Mood } from "../app/sounds";
import { type InstrumentId, MODES, MUSIC, TEMPERS } from "../content/music";

/** Something between 0 and 1, never 1. Nothing here is part of the simulation, so any chance will do. */
export type Chance = () => number;

export interface Note {
  instrument: InstrumentId;
  hz: number;
  /** Seconds after the phrase starts, and how long it is held. */
  at: number;
  holds: number;
  /** Loudness, from 0 to 1. */
  level: number;
}

export interface Phrase {
  notes: Note[];
  /** Seconds until it is over, and then until there is another. */
  lasts: number;
  rests: number;
}

export const within = (chance: Chance, [least, most]: readonly [number, number]): number =>
  least + (most - least) * chance();

const oneOf = <T>(chance: Chance, all: readonly T[]): T =>
  all[Math.floor(chance() * all.length)] as T;

/** One of these, by how likely each is. */
function likely(chance: Chance, chances: Readonly<Record<string, number>>): string {
  const all = Object.entries(chances);
  let roll = chance() * all.reduce((sum, [, n]) => sum + n, 0);
  for (const [name, n] of all) {
    roll -= n;
    if (roll < 0) return name;
  }
  throw new Error("nothing is likely");
}

/** The pitch so many steps up a mode, over as many octaves as it takes. */
export function pitchOf(mode: Mood["mode"], step: number, octaves: number): number {
  const steps = MODES[mode];
  const n = steps.length;
  const up = octaves + Math.floor(step / n);
  const twelfths = steps[((step % n) + n) % n] as number;
  return MUSIC.low * 2 ** (up + twelfths / 12);
}

/**
 * A few notes and a rest. The tune walks about its mode, mostly by small steps, and tends to end where
 * it could have started.
 */
export function phraseFor({ mode, temper }: Mood, chance: Chance): Phrase {
  const how = TEMPERS[temper];
  const { loose, joined } = MUSIC;
  const n = MODES[mode].length;
  const lead = likely(chance, how.leads) as InstrumentId;
  const count = Math.round(within(chance, how.notes));
  const notes: Note[] = [];
  let step = Math.floor(chance() * n);
  let at = 0;
  for (let i = 0; i < count; i++) {
    const isLast = i === count - 1;
    if (isLast && chance() < MUSIC.closes) step = Math.round(step / n) * n;
    const beats = oneOf(chance, how.lengths) + (isLast ? 1 : 0);
    const lasts = beats * how.beat;
    const late = (chance() - 0.5) * loose.time * how.beat;
    const note = {
      at: Math.max(0, at + late),
      holds: lasts * joined,
      level: 1 - loose.level * chance(),
    };
    notes.push({ ...note, instrument: lead, hz: pitchOf(mode, step, how.height) });
    if (chance() < MUSIC.answers) {
      const instrument = lead === "string" ? "bell" : "string";
      notes.push({
        ...note,
        instrument,
        at: note.at + how.beat / 2,
        hz: pitchOf(mode, step + 2, how.height),
        level: note.level * 0.6,
      });
    }
    at += lasts;
    step += Number(likely(chance, MUSIC.steps));
    // Never so far from home that it squeaks or growls.
    if (step < -n) step += 2;
    if (step > n + 2) step -= 3;
  }
  if (chance() < how.drone)
    notes.unshift({ instrument: "drone", hz: pitchOf(mode, 0, 0), at: 0, holds: at, level: 0.8 });
  return { notes, lasts: at, rests: within(chance, how.rest) };
}
