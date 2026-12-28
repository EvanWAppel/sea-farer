/** What the music is made from. It is composed as it goes, and nobody has written any of it down. *Start values.* */
import type { Recipe } from "./sounds";

/**
 * Four instruments. Pitches here are shares of the note's. `held` ones last as long as the note does,
 * and the others die away by themselves.
 */
export const INSTRUMENTS = {
  reed: {
    held: true,
    gain: 0.0416,
    layers: [
      {
        wave: "sawtooth",
        hz: 1,
        through: { kind: "lowpass", hz: [2, 4.5], q: 0.8 },
        rise: 0.14,
        fall: 0.5,
        level: 0.6,
        shake: { by: 0.005, hz: 4.6 },
      },
      {
        wave: "square",
        hz: 1.002,
        through: { kind: "lowpass", hz: 3 },
        rise: 0.2,
        fall: 0.4,
        level: 0.3,
      },
      {
        wave: "pink",
        through: { kind: "bandpass", hz: 4, q: 1 },
        rise: 0.1,
        fall: 0.25,
        level: 0.12,
      },
    ],
  },
  string: {
    held: false,
    gain: 0.11,
    layers: [
      {
        wave: "sawtooth",
        hz: 1,
        through: { kind: "lowpass", hz: [9, 1.3], q: 0.6 },
        rise: 0.004,
        fall: 2.4,
        level: 0.7,
      },
      { wave: "triangle", hz: 2.003, rise: 0.003, fall: 0.9, level: 0.25 },
      {
        wave: "white",
        through: { kind: "bandpass", hz: 7, q: 1.5 },
        rise: 0.002,
        fall: 0.04,
        level: 0.2,
      },
    ],
  },
  bell: {
    held: false,
    gain: 0.0524,
    layers: [
      { wave: "sine", hz: 1, rise: 0.004, fall: 4.2, level: 0.6 },
      { wave: "sine", hz: 2.01, rise: 0.003, fall: 2.8, level: 0.3 },
      { wave: "sine", hz: 2.76, rise: 0.003, fall: 1.6, level: 0.25 },
      { wave: "sine", hz: 5.4, rise: 0.002, fall: 0.6, level: 0.12 },
    ],
  },
  drone: {
    held: true,
    gain: 0.0099,
    layers: [
      { wave: "triangle", hz: 1, rise: 3.2, fall: 4.5, level: 0.8 },
      { wave: "triangle", hz: 1.004, rise: 3.8, fall: 4.5, level: 0.6 },
      {
        wave: "sawtooth",
        hz: 0.998,
        through: { kind: "lowpass", hz: [4, 10] },
        rise: 4,
        fall: 4,
        level: 0.7,
      },
      { wave: "sine", hz: 3, rise: 4.5, fall: 3.5, level: 0.9 },
      { wave: "sine", hz: 4.01, rise: 5, fall: 3, level: 0.4 },
    ],
  },
} as const satisfies Record<string, Recipe & { held: boolean }>;
export type InstrumentId = keyof typeof INSTRUMENTS;
export const INSTRUMENT_IDS = Object.keys(INSTRUMENTS) as InstrumentId[];

/** Steps up from the lowest note, in twelfths of an octave. The further out, the fewer of them agree. */
export const MODES = {
  hub: [0, 2, 4, 6, 8, 10],
  inner: [0, 2, 4, 7, 9],
  middle: [0, 2, 3, 5, 7, 9, 10],
  rim: [0, 1, 5, 7, 10],
} as const;
export type ModeId = keyof typeof MODES;

/** What is going on, the most pressing first. */
export const TEMPERS = {
  fight: {
    /** Seconds to a beat, and how many beats a note may last. */
    beat: 0.4,
    lengths: [1, 1, 2, 3],
    /** Notes to a phrase, and seconds of rest after it. */
    notes: [6, 11],
    rest: [1.5, 4],
    /** How likely each is to carry the phrase, and the chance of a drone beneath it. */
    leads: { string: 5, reed: 1, bell: 0 },
    drone: 0.7,
    /** Octaves up from the lowest note. */
    height: 1,
  },
  danger: {
    beat: 0.75,
    lengths: [1, 2, 2, 3],
    notes: [3, 5],
    rest: [3, 7],
    leads: { string: 3, reed: 2, bell: 0 },
    drone: 1,
    height: 1,
  },
  night: {
    beat: 1.2,
    lengths: [1, 2, 3, 4],
    notes: [2, 4],
    rest: [12, 26],
    leads: { string: 1, reed: 1, bell: 4 },
    drone: 0.75,
    height: 2,
  },
  day: {
    beat: 0.85,
    lengths: [1, 1, 2, 3],
    notes: [3, 7],
    rest: [8, 20],
    leads: { string: 4, reed: 3, bell: 1 },
    drone: 0.5,
    height: 2,
  },
} as const;
export type TemperId = keyof typeof TEMPERS;

export const MUSIC = {
  /** The lowest note, in Hz. */
  low: 73.42,
  /** Steps a tune may take from one note to the next, and how likely each is. */
  steps: { "-3": 1, "-2": 3, "-1": 6, "0": 1, "1": 6, "2": 3, "3": 1 },
  /** Notes a phrase may close on, in steps of the mode, so that it sounds finished more often than not. */
  closes: 0.7,
  /** Chance of a second instrument answering under a note. */
  answers: 0.18,
  /** How far a note is from when it should be, and how loud, as a share. */
  loose: { time: 0.05, level: 0.25 },
  /** Seconds before the first, and to let go of what was playing when things change. */
  opens: [2, 6],
  turns: 3.5,
  /** Share of a note that is held before the next. */
  joined: 0.8,
} as const;
