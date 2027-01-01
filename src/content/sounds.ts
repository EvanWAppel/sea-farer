/**
 * What every sound in the game is made of: a few oscillators and some noise, put together as it is
 * played. All of it is this project's own. docs/SOUND.md says what each is meant to be. *Start values*,
 * set by measuring rather than by ear.
 */

/** A number, or where it starts and where it has got to by the end. */
export type Sweep = number | readonly [number, number];

/** One thing sounding once, or several times over. Times are in seconds. */
export interface Layer {
  /** What it starts from: a tone of some shape, or noise, from bright to dark. */
  wave: "sine" | "triangle" | "sawtooth" | "square" | "white" | "pink" | "brown";
  /** Pitch, for a tone. In an instrument it is a share of the note's. */
  hz?: Sweep;
  /** What it is heard through. `hz` is a share of the note's here too. */
  through?: { kind: "lowpass" | "highpass" | "bandpass"; hz: Sweep; q?: number };
  /** When it starts, how long it takes to come up, stays there, and dies away to nothing much. */
  at?: number;
  rise: number;
  hold?: number;
  fall: number;
  level: number;
  /** Struck again so many times, this far apart, each this share as loud as the last. */
  again?: { times: number; every: number; fades: number };
  /** The pitch wavering by this share of itself, this often. */
  shake?: { by: number; hz: number };
}

export interface Recipe {
  /** Evens it out with the others. Set by `node scripts/sound.mjs`, which says what it should be. */
  gain: number;
  layers: readonly Layer[];
}

/**
 * How much it matters. With too much going on, the least of it goes unheard. From 3 up it says that
 * something is wrong, or is news, by itself.
 */
export type Rank = 0 | 1 | 2 | 3 | 4;

export interface SoundClass extends Recipe {
  rank: Rank;
  /** Seconds before the same one is heard again, if not the usual. */
  gap?: number;
}

export const SOUNDS = {
  // ---- The ship
  "sail-up": {
    rank: 1,
    gain: 0.301,
    layers: [
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [500, 1500], q: 1 },
        rise: 0.16,
        fall: 0.3,
        level: 0.8,
      },
      {
        wave: "brown",
        through: { kind: "lowpass", hz: 420 },
        at: 0.3,
        rise: 0.012,
        fall: 0.3,
        level: 1,
      },
    ],
  },
  "sail-down": {
    rank: 1,
    gain: 0.491,
    layers: [
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [1400, 380], q: 1 },
        rise: 0.05,
        fall: 0.6,
        level: 0.8,
      },
      {
        wave: "triangle",
        hz: [170, 130],
        at: 0.34,
        rise: 0.004,
        fall: 0.12,
        level: 0.35,
        again: { times: 2, every: 0.11, fades: 0.7 },
      },
    ],
  },
  "anchor-down": {
    rank: 1,
    gain: 0.166,
    layers: [
      {
        wave: "square",
        hz: [410, 330],
        through: { kind: "bandpass", hz: 1900, q: 2 },
        rise: 0.003,
        fall: 0.07,
        level: 0.6,
        again: { times: 7, every: 0.075, fades: 0.93 },
      },
      {
        wave: "pink",
        through: { kind: "lowpass", hz: [1500, 300] },
        at: 0.55,
        rise: 0.02,
        fall: 0.6,
        level: 0.9,
      },
      { wave: "sine", hz: [130, 62], at: 0.55, rise: 0.008, fall: 0.35, level: 0.7 },
    ],
  },
  "anchor-up": {
    rank: 1,
    gain: 0.674,
    layers: [
      {
        wave: "square",
        hz: [310, 370],
        through: { kind: "bandpass", hz: 1700, q: 2 },
        rise: 0.003,
        fall: 0.08,
        level: 0.6,
        again: { times: 5, every: 0.15, fades: 1 },
      },
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [500, 900], q: 1 },
        at: 0.6,
        rise: 0.08,
        fall: 0.4,
        level: 0.5,
      },
    ],
  },
  aground: {
    rank: 3,
    gain: 0.258,
    layers: [
      { wave: "sine", hz: [95, 42], rise: 0.005, fall: 0.6, level: 1 },
      {
        wave: "brown",
        through: { kind: "lowpass", hz: [1300, 260] },
        rise: 0.01,
        hold: 0.15,
        fall: 0.8,
        level: 1,
      },
      {
        wave: "sawtooth",
        hz: [150, 88],
        through: { kind: "bandpass", hz: 640, q: 3 },
        at: 0.12,
        rise: 0.05,
        fall: 0.7,
        level: 0.3,
        shake: { by: 0.06, hz: 17 },
      },
    ],
  },
  bump: {
    rank: 2,
    gain: 0.27,
    layers: [
      { wave: "sine", hz: [110, 60], rise: 0.008, fall: 0.3, level: 1 },
      { wave: "brown", through: { kind: "lowpass", hz: 420 }, rise: 0.02, fall: 0.35, level: 0.6 },
      { wave: "triangle", hz: [240, 170], rise: 0.004, fall: 0.14, level: 1 },
    ],
  },
  creak: {
    rank: 0,
    gain: 0.302,
    layers: [
      {
        wave: "sawtooth",
        hz: [92, 118],
        through: { kind: "bandpass", hz: 720, q: 5 },
        rise: 0.12,
        hold: 0.1,
        fall: 0.35,
        level: 0.8,
        shake: { by: 0.05, hz: 13 },
      },
    ],
  },
  lap: {
    rank: 0,
    gain: 0.348,
    layers: [
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [380, 760], q: 2 },
        rise: 0.09,
        fall: 0.35,
        level: 1,
        again: { times: 2, every: 0.42, fades: 0.6 },
      },
    ],
  },

  // ---- Work, one for each kind of place
  "work-timber": {
    rank: 0,
    gain: 0.236,
    layers: [
      { wave: "triangle", hz: [270, 170], rise: 0.002, fall: 0.11, level: 1 },
      {
        wave: "white",
        through: { kind: "bandpass", hz: 1500, q: 1.2 },
        rise: 0.002,
        fall: 0.05,
        level: 0.7,
      },
    ],
  },
  "work-fibre": {
    rank: 0,
    gain: 0.249,
    layers: [
      {
        wave: "white",
        through: { kind: "bandpass", hz: [2400, 4300], q: 1.4 },
        rise: 0.05,
        fall: 0.16,
        level: 1,
        again: { times: 2, every: 0.27, fades: 0.8 },
      },
    ],
  },
  "work-ore": {
    rank: 0,
    gain: 0.177,
    layers: [
      { wave: "sine", hz: 1870, rise: 0.002, fall: 0.22, level: 0.45 },
      { wave: "sine", hz: 3020, rise: 0.002, fall: 0.12, level: 0.2 },
      { wave: "brown", through: { kind: "lowpass", hz: 900 }, rise: 0.003, fall: 0.12, level: 1 },
    ],
  },
  "work-garden": {
    rank: 0,
    gain: 0.454,
    layers: [
      {
        wave: "brown",
        through: { kind: "bandpass", hz: [900, 420], q: 0.8 },
        rise: 0.03,
        fall: 0.2,
        level: 1,
      },
      {
        wave: "pink",
        through: { kind: "bandpass", hz: 1300, q: 1 },
        at: 0.26,
        rise: 0.03,
        fall: 0.18,
        level: 0.4,
      },
    ],
  },
  "work-fish": {
    rank: 0,
    gain: 0.286,
    layers: [
      {
        wave: "white",
        through: { kind: "bandpass", hz: [1900, 700], q: 0.9 },
        rise: 0.012,
        fall: 0.3,
        level: 0.9,
      },
      { wave: "sine", hz: [260, 540], at: 0.14, rise: 0.01, fall: 0.09, level: 0.3 },
    ],
  },
  "work-wreck": {
    rank: 0,
    gain: 0.14,
    layers: [
      {
        wave: "sawtooth",
        hz: [74, 128],
        through: { kind: "bandpass", hz: 560, q: 4 },
        rise: 0.1,
        fall: 0.2,
        level: 0.8,
        shake: { by: 0.07, hz: 19 },
      },
      { wave: "triangle", hz: [210, 140], at: 0.3, rise: 0.002, fall: 0.12, level: 1 },
    ],
  },
  "work-glow": {
    rank: 0,
    gain: 0.0657,
    layers: [
      { wave: "sine", hz: [620, 940], rise: 0.09, fall: 0.5, level: 0.6 },
      { wave: "sine", hz: [929, 1414], rise: 0.12, fall: 0.4, level: 0.3 },
    ],
  },
  "work-coal": {
    rank: 0,
    gain: 0.315,
    layers: [
      { wave: "brown", through: { kind: "lowpass", hz: 700 }, rise: 0.003, fall: 0.14, level: 1 },
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [2400, 1100], q: 0.9 },
        at: 0.12,
        rise: 0.02,
        fall: 0.3,
        level: 0.5,
      },
    ],
  },
  "work-bitumen": {
    rank: 0,
    gain: 0.16,
    layers: [
      { wave: "brown", through: { kind: "lowpass", hz: 530 }, rise: 0.03, fall: 0.23, level: 1 },
      { wave: "sine", hz: [155, 83], at: 0.15, rise: 0.01, fall: 0.1, level: 0.35 },
    ],
  },
  "work-oil": {
    rank: 0,
    gain: 0.0902,
    layers: [
      {
        // Low, but not so low that a laptop leaves it out.
        wave: "triangle",
        hz: [190, 390],
        rise: 0.02,
        fall: 0.1,
        level: 1,
        again: { times: 3, every: 0.16, fades: 0.8 },
      },
      { wave: "brown", through: { kind: "lowpass", hz: 420 }, rise: 0.06, fall: 0.4, level: 0.5 },
    ],
  },

  // ---- Having things
  goods: {
    rank: 1,
    gain: 0.371,
    layers: [
      { wave: "triangle", hz: [150, 92], rise: 0.003, fall: 0.16, level: 1 },
      { wave: "pink", through: { kind: "lowpass", hz: 900 }, rise: 0.006, fall: 0.12, level: 0.6 },
      { wave: "triangle", hz: [310, 200], rise: 0.003, fall: 0.09, level: 0.5 },
    ],
  },
  coin: {
    rank: 1,
    gain: 0.107,
    layers: [
      {
        wave: "sine",
        hz: 2310,
        rise: 0.002,
        fall: 0.3,
        level: 0.7,
        again: { times: 3, every: 0.065, fades: 0.75 },
      },
      {
        wave: "sine",
        hz: 3480,
        at: 0.03,
        rise: 0.002,
        fall: 0.22,
        level: 0.4,
        again: { times: 2, every: 0.08, fades: 0.7 },
      },
      { wave: "sine", hz: 5230, rise: 0.002, fall: 0.1, level: 0.2 },
    ],
  },
  hammer: {
    rank: 1,
    gain: 0.283,
    layers: [
      {
        wave: "triangle",
        hz: [420, 300],
        rise: 0.002,
        fall: 0.09,
        level: 1,
        again: { times: 3, every: 0.19, fades: 0.9 },
      },
      {
        wave: "white",
        through: { kind: "bandpass", hz: 2300, q: 1.5 },
        rise: 0.002,
        fall: 0.04,
        level: 0.5,
        again: { times: 3, every: 0.19, fades: 0.9 },
      },
    ],
  },
  done: {
    rank: 2,
    gain: 0.167,
    layers: [
      { wave: "triangle", hz: 440, rise: 0.004, fall: 0.5, level: 0.8 },
      { wave: "triangle", hz: 660, at: 0.16, rise: 0.004, fall: 0.8, level: 0.8 },
    ],
  },
  // A new level. It is good news that stops everything, so it needn't raise its voice.
  level: {
    rank: 1,
    gain: 0.112,
    layers: [
      { wave: "triangle", hz: 330, rise: 0.012, fall: 0.6, level: 0.6 },
      { wave: "triangle", hz: 440, at: 0.17, rise: 0.012, fall: 0.7, level: 0.6 },
      { wave: "triangle", hz: 660, at: 0.34, rise: 0.012, fall: 1.1, level: 0.7 },
    ],
  },
  launched: {
    rank: 2,
    gain: 0.147,
    layers: [
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [300, 1300], q: 0.8 },
        rise: 0.4,
        fall: 0.9,
        level: 0.7,
      },
      { wave: "triangle", hz: 294, at: 0.5, rise: 0.005, fall: 0.8, level: 0.7 },
      { wave: "triangle", hz: 440, at: 0.72, rise: 0.005, fall: 1.1, level: 0.7 },
    ],
  },
  find: {
    rank: 2,
    gain: 0.134,
    layers: [
      { wave: "sine", hz: 1175, rise: 0.004, fall: 0.7, level: 0.6 },
      { wave: "sine", hz: 1760, at: 0.09, rise: 0.004, fall: 0.8, level: 0.5 },
      { wave: "sine", hz: 2637, at: 0.18, rise: 0.004, fall: 0.9, level: 0.3 },
    ],
  },

  // ---- Being told
  notice: {
    rank: 1,
    gain: 0.212,
    layers: [
      { wave: "sine", hz: 587, rise: 0.012, fall: 0.35, level: 0.8 },
      { wave: "sine", hz: 1174, rise: 0.008, fall: 0.15, level: 0.15 },
    ],
  },
  alarm: {
    rank: 3,
    gain: 0.173,
    layers: [
      {
        wave: "sawtooth",
        hz: 311,
        through: { kind: "lowpass", hz: 1700 },
        rise: 0.012,
        hold: 0.09,
        fall: 0.16,
        level: 0.7,
        again: { times: 3, every: 0.24, fades: 1 },
      },
      {
        wave: "sawtooth",
        hz: 440,
        through: { kind: "lowpass", hz: 1900 },
        rise: 0.012,
        hold: 0.09,
        fall: 0.16,
        level: 0.6,
        again: { times: 3, every: 0.24, fades: 1 },
      },
    ],
  },
  refused: {
    rank: 1,
    gain: 0.262,
    layers: [
      {
        wave: "triangle",
        hz: [196, 180],
        rise: 0.004,
        fall: 0.13,
        level: 1,
        again: { times: 2, every: 0.13, fades: 0.85 },
      },
    ],
  },
  region: {
    rank: 2,
    gain: 0.14,
    layers: [
      { wave: "sine", hz: 392, rise: 0.03, fall: 1.4, level: 0.7 },
      { wave: "sine", hz: 588, at: 0.35, rise: 0.03, fall: 1.7, level: 0.6 },
    ],
  },
  noticed: {
    rank: 2,
    gain: 0.0551,
    layers: [
      { wave: "sine", hz: [233, 220], rise: 0.35, hold: 0.2, fall: 1.1, level: 0.8 },
      { wave: "sine", hz: [247, 235], rise: 0.45, hold: 0.2, fall: 1, level: 0.6 },
    ],
  },
  uneasy: {
    rank: 3,
    gain: 0.122,
    layers: [
      {
        wave: "sawtooth",
        hz: [116, 110],
        through: { kind: "lowpass", hz: [300, 1200], q: 2 },
        rise: 0.3,
        hold: 0.4,
        fall: 0.9,
        level: 0.7,
      },
      {
        wave: "sawtooth",
        hz: [123, 119],
        through: { kind: "lowpass", hz: [300, 1100], q: 2 },
        rise: 0.3,
        hold: 0.4,
        fall: 0.9,
        level: 0.6,
      },
      { wave: "sine", hz: [698, 659], at: 0.3, rise: 0.3, fall: 0.9, level: 0.3 },
    ],
  },
  trade: {
    rank: 3,
    gain: 0.139,
    layers: [
      { wave: "sine", hz: [330, 311], rise: 0.08, fall: 1.8, level: 0.7 },
      { wave: "sine", hz: [466, 494], at: 0.22, rise: 0.08, fall: 1.7, level: 0.5 },
      { wave: "triangle", hz: 87, rise: 0.05, fall: 1.6, level: 0.8 },
    ],
  },

  // ---- Other people
  meeting: {
    rank: 2,
    gain: 0.15,
    layers: [
      {
        wave: "sine",
        hz: 830,
        rise: 0.003,
        fall: 0.8,
        level: 0.6,
        again: { times: 2, every: 0.24, fades: 0.9 },
      },
      {
        wave: "sine",
        hz: 1984,
        rise: 0.003,
        fall: 0.35,
        level: 0.25,
        again: { times: 2, every: 0.24, fades: 0.9 },
      },
      {
        wave: "sine",
        hz: 415,
        rise: 0.003,
        fall: 0.9,
        level: 0.3,
        again: { times: 2, every: 0.24, fades: 0.9 },
      },
    ],
  },
  talk: {
    rank: 1,
    gain: 0.698,
    layers: [
      {
        wave: "sawtooth",
        hz: [138, 118],
        through: { kind: "bandpass", hz: [520, 700], q: 3 },
        rise: 0.03,
        fall: 0.13,
        level: 0.9,
        again: { times: 3, every: 0.15, fades: 0.85 },
      },
      {
        wave: "sawtooth",
        hz: [104, 97],
        through: { kind: "bandpass", hz: 430, q: 3 },
        at: 0.5,
        rise: 0.03,
        fall: 0.2,
        level: 0.7,
      },
    ],
  },
  envoy: {
    rank: 3,
    gain: 0.123,
    layers: [
      {
        wave: "square",
        hz: 294,
        through: { kind: "lowpass", hz: 1300 },
        rise: 0.02,
        hold: 0.1,
        fall: 0.14,
        level: 0.6,
      },
      {
        wave: "square",
        hz: 294,
        through: { kind: "lowpass", hz: 1300 },
        at: 0.24,
        rise: 0.02,
        hold: 0.05,
        fall: 0.1,
        level: 0.5,
      },
      {
        wave: "square",
        hz: 440,
        through: { kind: "lowpass", hz: 1600 },
        at: 0.4,
        rise: 0.02,
        hold: 0.25,
        fall: 0.35,
        level: 0.6,
      },
    ],
  },
  agreed: {
    rank: 3,
    gain: 0.367,
    layers: [
      { wave: "triangle", hz: [120, 80], rise: 0.004, fall: 0.2, level: 1 },
      { wave: "triangle", hz: 349, at: 0.16, rise: 0.02, fall: 0.8, level: 0.5 },
      { wave: "triangle", hz: 523, at: 0.16, rise: 0.02, fall: 0.8, level: 0.4 },
    ],
  },
  war: {
    rank: 3,
    gain: 0.179,
    layers: [
      {
        wave: "sine",
        hz: [98, 52],
        rise: 0.004,
        fall: 0.5,
        level: 1,
        again: { times: 3, every: 0.36, fades: 1 },
      },
      {
        wave: "sawtooth",
        hz: 147,
        through: { kind: "lowpass", hz: 800 },
        rise: 0.05,
        hold: 0.7,
        fall: 0.6,
        level: 0.4,
      },
      {
        wave: "sawtooth",
        hz: 156,
        through: { kind: "lowpass", hz: 800 },
        rise: 0.05,
        hold: 0.7,
        fall: 0.6,
        level: 0.35,
      },
    ],
  },
  card: {
    rank: 2,
    gain: 0.147,
    layers: [
      {
        wave: "white",
        through: { kind: "bandpass", hz: [1500, 3600], q: 0.8 },
        rise: 0.06,
        fall: 0.18,
        level: 0.6,
      },
      { wave: "sine", hz: 523, at: 0.18, rise: 0.02, fall: 1.1, level: 0.6 },
      { wave: "sine", hz: 784, at: 0.3, rise: 0.02, fall: 1.1, level: 0.4 },
    ],
  },
  "card-told": {
    rank: 2,
    gain: 0.196,
    layers: [
      {
        wave: "white",
        through: { kind: "bandpass", hz: [3200, 1500], q: 0.8 },
        rise: 0.04,
        fall: 0.18,
        level: 0.6,
      },
      { wave: "sine", hz: 392, at: 0.14, rise: 0.02, fall: 0.9, level: 0.6 },
    ],
  },

  // ---- Land
  claimed: {
    rank: 3,
    gain: 0.268,
    layers: [
      { wave: "triangle", hz: [140, 90], rise: 0.003, fall: 0.18, level: 1 },
      { wave: "triangle", hz: 330, at: 0.18, rise: 0.01, fall: 0.6, level: 0.6 },
      { wave: "triangle", hz: 415, at: 0.32, rise: 0.01, fall: 0.6, level: 0.6 },
      { wave: "triangle", hz: 494, at: 0.46, rise: 0.01, fall: 1.1, level: 0.6 },
    ],
  },
  "region-won": {
    rank: 4,
    gain: 0.221,
    layers: [
      { wave: "triangle", hz: 294, rise: 0.01, fall: 0.8, level: 0.6 },
      { wave: "triangle", hz: 440, at: 0.18, rise: 0.01, fall: 0.8, level: 0.6 },
      { wave: "triangle", hz: 587, at: 0.36, rise: 0.01, fall: 0.9, level: 0.6 },
      { wave: "triangle", hz: 740, at: 0.54, rise: 0.01, fall: 1.7, level: 0.6 },
      { wave: "sine", hz: 147, at: 0.54, rise: 0.02, fall: 1.7, level: 0.7 },
    ],
  },
  "island-lost": {
    rank: 3,
    gain: 0.298,
    layers: [
      { wave: "triangle", hz: 392, rise: 0.01, fall: 0.6, level: 0.6 },
      { wave: "triangle", hz: 311, at: 0.24, rise: 0.01, fall: 0.6, level: 0.6 },
      { wave: "triangle", hz: 233, at: 0.48, rise: 0.01, fall: 1.2, level: 0.7 },
    ],
  },
  "region-lost": {
    rank: 4,
    gain: 0.211,
    layers: [
      { wave: "triangle", hz: 440, rise: 0.01, fall: 0.7, level: 0.6 },
      { wave: "triangle", hz: 349, at: 0.26, rise: 0.01, fall: 0.7, level: 0.6 },
      { wave: "triangle", hz: 294, at: 0.52, rise: 0.01, fall: 0.8, level: 0.6 },
      { wave: "triangle", hz: 208, at: 0.78, rise: 0.01, fall: 1.7, level: 0.7 },
      { wave: "sine", hz: 104, at: 0.78, rise: 0.02, fall: 1.7, level: 0.8 },
    ],
  },
  "raid-coming": {
    rank: 4,
    gain: 0.182,
    layers: [
      {
        wave: "sawtooth",
        hz: [139, 147],
        through: { kind: "lowpass", hz: [500, 1200], q: 1 },
        rise: 0.08,
        hold: 0.35,
        fall: 0.3,
        level: 0.8,
      },
      {
        wave: "sawtooth",
        hz: [208, 220],
        through: { kind: "lowpass", hz: [600, 1400], q: 1 },
        at: 0.75,
        rise: 0.08,
        hold: 0.55,
        fall: 0.5,
        level: 0.8,
      },
    ],
  },
  raid: {
    rank: 4,
    gain: 0.318,
    layers: [
      {
        wave: "sine",
        hz: [120, 58],
        rise: 0.004,
        fall: 0.35,
        level: 1,
        again: { times: 5, every: 0.21, fades: 0.95 },
      },
      {
        wave: "white",
        through: { kind: "bandpass", hz: 1600, q: 0.8 },
        at: 0.3,
        rise: 0.003,
        fall: 0.12,
        level: 0.5,
        again: { times: 4, every: 0.17, fades: 0.9 },
      },
      {
        wave: "triangle",
        hz: [300, 170],
        rise: 0.003,
        fall: 0.13,
        level: 1,
        again: { times: 5, every: 0.21, fades: 0.95 },
      },
    ],
  },

  // ---- A fight
  battle: {
    rank: 4,
    gain: 0.268,
    layers: [
      {
        wave: "sine",
        hz: [110, 55],
        rise: 0.004,
        fall: 0.5,
        level: 1,
        again: { times: 2, every: 0.22, fades: 1 },
      },
      { wave: "sine", hz: [98, 48], at: 0.7, rise: 0.004, fall: 0.9, level: 1 },
      {
        wave: "brown",
        through: { kind: "lowpass", hz: 700 },
        rise: 0.004,
        fall: 0.12,
        level: 0.6,
        again: { times: 2, every: 0.22, fades: 1 },
      },
      {
        wave: "triangle",
        hz: [280, 150],
        rise: 0.003,
        fall: 0.17,
        level: 1.2,
        again: { times: 2, every: 0.22, fades: 1 },
      },
      { wave: "triangle", hz: [260, 140], at: 0.7, rise: 0.003, fall: 0.25, level: 1.2 },
    ],
  },
  way: {
    rank: 1,
    gap: 0.35,
    gain: 0.452,
    layers: [
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [420, 900], q: 0.9 },
        rise: 0.12,
        fall: 0.35,
        level: 1,
      },
    ],
  },
  musket: {
    rank: 2,
    gain: 0.7,
    layers: [
      {
        wave: "white",
        through: { kind: "bandpass", hz: [2600, 1100], q: 0.7 },
        rise: 0.002,
        fall: 0.14,
        level: 1,
        again: { times: 3, every: 0.07, fades: 0.8 },
      },
      { wave: "sine", hz: [210, 95], rise: 0.002, fall: 0.1, level: 0.5 },
    ],
  },
  guns: {
    rank: 3,
    gain: 0.177,
    layers: [
      {
        wave: "sine",
        hz: [135, 38],
        rise: 0.003,
        fall: 0.8,
        level: 1,
        again: { times: 2, every: 0.13, fades: 0.9 },
      },
      {
        wave: "brown",
        through: { kind: "lowpass", hz: [2400, 200] },
        rise: 0.003,
        fall: 0.9,
        level: 1,
        again: { times: 2, every: 0.13, fades: 0.9 },
      },
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [1500, 420], q: 0.7 },
        rise: 0.003,
        fall: 0.5,
        level: 0.9,
        again: { times: 2, every: 0.13, fades: 0.9 },
      },
    ],
  },
  chaser: {
    rank: 3,
    gain: 0.406,
    layers: [
      { wave: "sine", hz: [230, 62], rise: 0.002, fall: 0.45, level: 1 },
      {
        wave: "pink",
        through: { kind: "lowpass", hz: [3600, 500] },
        rise: 0.002,
        fall: 0.4,
        level: 0.9,
      },
    ],
  },
  "hit-hull": {
    rank: 3,
    gain: 1.14,
    layers: [
      { wave: "triangle", hz: [190, 80], rise: 0.002, fall: 0.22, level: 1 },
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [1400, 500], q: 0.9 },
        rise: 0.003,
        fall: 0.35,
        level: 0.9,
      },
      {
        wave: "white",
        through: { kind: "bandpass", hz: 2100, q: 2 },
        at: 0.08,
        rise: 0.002,
        fall: 0.06,
        level: 0.4,
        again: { times: 3, every: 0.06, fades: 0.7 },
      },
    ],
  },
  "hit-rig": {
    rank: 3,
    gain: 1.03,
    layers: [
      {
        wave: "white",
        through: { kind: "bandpass", hz: [1100, 4200], q: 1.6 },
        rise: 0.02,
        hold: 0.08,
        fall: 0.3,
        level: 1,
      },
      { wave: "triangle", hz: [330, 210], at: 0.2, rise: 0.002, fall: 0.1, level: 0.5 },
    ],
  },
  "hit-crew": {
    rank: 3,
    gain: 0.492,
    layers: [
      {
        wave: "sine",
        hz: [160, 85],
        rise: 0.004,
        fall: 0.18,
        level: 1,
        again: { times: 2, every: 0.12, fades: 0.8 },
      },
      {
        wave: "sawtooth",
        hz: [240, 150],
        through: { kind: "bandpass", hz: 800, q: 2 },
        at: 0.05,
        rise: 0.02,
        fall: 0.25,
        level: 0.4,
      },
      {
        wave: "triangle",
        hz: [330, 190],
        rise: 0.003,
        fall: 0.11,
        level: 0.6,
        again: { times: 2, every: 0.12, fades: 0.8 },
      },
    ],
  },
  miss: {
    rank: 2,
    gain: 0.585,
    layers: [
      {
        wave: "white",
        through: { kind: "bandpass", hz: [2400, 900], q: 0.7 },
        rise: 0.03,
        fall: 0.5,
        level: 0.9,
      },
      { wave: "sine", hz: [180, 90], rise: 0.01, fall: 0.15, level: 0.4 },
    ],
  },
  boarding: {
    rank: 3,
    gain: 0.43,
    layers: [
      {
        wave: "triangle",
        hz: [170, 100],
        rise: 0.003,
        fall: 0.15,
        level: 1,
        again: { times: 5, every: 0.12, fades: 0.92 },
      },
      {
        wave: "square",
        hz: 1240,
        through: { kind: "bandpass", hz: 2600, q: 3 },
        at: 0.17,
        rise: 0.002,
        fall: 0.18,
        level: 0.4,
        again: { times: 3, every: 0.19, fades: 0.85 },
      },
      {
        wave: "pink",
        through: { kind: "bandpass", hz: 700, q: 1 },
        rise: 0.1,
        hold: 0.3,
        fall: 0.5,
        level: 0.5,
      },
    ],
  },
  brace: {
    rank: 2,
    gain: 0.355,
    layers: [
      {
        wave: "triangle",
        hz: [130, 110],
        rise: 0.004,
        fall: 0.14,
        level: 1,
        again: { times: 2, every: 0.1, fades: 0.8 },
      },
      {
        wave: "sawtooth",
        hz: [88, 104],
        through: { kind: "bandpass", hz: 600, q: 4 },
        at: 0.16,
        rise: 0.06,
        fall: 0.25,
        level: 0.5,
      },
      {
        wave: "triangle",
        hz: [310, 240],
        rise: 0.003,
        fall: 0.1,
        level: 0.6,
        again: { times: 2, every: 0.1, fades: 0.8 },
      },
    ],
  },
  struck: {
    rank: 4,
    gain: 0.367,
    layers: [
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [1600, 400], q: 1 },
        rise: 0.08,
        fall: 0.7,
        level: 0.6,
      },
      { wave: "triangle", hz: 392, at: 0.3, rise: 0.01, fall: 0.6, level: 0.6 },
      { wave: "triangle", hz: 523, at: 0.48, rise: 0.01, fall: 0.6, level: 0.6 },
      { wave: "triangle", hz: 659, at: 0.66, rise: 0.01, fall: 1.2, level: 0.6 },
    ],
  },
  beaten: {
    rank: 4,
    gain: 0.305,
    layers: [
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [1200, 260], q: 1 },
        rise: 0.08,
        fall: 0.9,
        level: 0.6,
      },
      { wave: "triangle", hz: 294, at: 0.3, rise: 0.02, fall: 0.8, level: 0.6 },
      { wave: "triangle", hz: 233, at: 0.6, rise: 0.02, fall: 0.8, level: 0.6 },
      { wave: "triangle", hz: 147, at: 0.9, rise: 0.02, fall: 1.7, level: 0.8 },
    ],
  },
  sinking: {
    rank: 4,
    gain: 0.296,
    layers: [
      {
        wave: "brown",
        through: { kind: "lowpass", hz: [1500, 140] },
        rise: 0.1,
        hold: 0.5,
        fall: 1.9,
        level: 1,
      },
      {
        wave: "sawtooth",
        hz: [130, 58],
        through: { kind: "bandpass", hz: [640, 300], q: 3 },
        rise: 0.2,
        hold: 0.3,
        fall: 1.2,
        level: 0.4,
        shake: { by: 0.06, hz: 9 },
      },
      {
        wave: "sine",
        hz: [180, 420],
        at: 1,
        rise: 0.02,
        fall: 0.12,
        level: 0.3,
        again: { times: 5, every: 0.23, fades: 0.8 },
      },
    ],
  },
  fled: {
    rank: 3,
    gain: 0.517,
    layers: [
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [1500, 350], q: 0.9 },
        rise: 0.15,
        fall: 1.1,
        level: 1,
      },
      { wave: "triangle", hz: [330, 247], at: 0.1, rise: 0.05, fall: 0.6, level: 0.35 },
    ],
  },
  toll: {
    rank: 3,
    gain: 0.174,
    layers: [
      { wave: "sine", hz: 311, rise: 0.004, fall: 2.4, level: 0.7 },
      { wave: "sine", hz: 748, rise: 0.004, fall: 1.2, level: 0.3 },
      { wave: "sine", hz: 156, rise: 0.006, fall: 2.6, level: 0.4 },
    ],
  },

  // ---- Machinery, and the middle
  machine: {
    rank: 2,
    gain: 0.0684,
    layers: [
      {
        wave: "square",
        hz: 55,
        through: { kind: "lowpass", hz: [200, 900], q: 4 },
        rise: 0.06,
        hold: 0.4,
        fall: 0.5,
        level: 0.7,
      },
      {
        wave: "square",
        hz: 660,
        through: { kind: "bandpass", hz: 1400, q: 3 },
        rise: 0.003,
        fall: 0.06,
        level: 0.5,
        again: { times: 4, every: 0.14, fades: 0.9 },
      },
      {
        wave: "square",
        hz: 220,
        through: { kind: "lowpass", hz: [400, 1400] },
        rise: 0.06,
        hold: 0.4,
        fall: 0.4,
        level: 0.15,
      },
    ],
  },
  "machine-done": {
    rank: 4,
    gain: 0.151,
    layers: [
      {
        wave: "square",
        hz: [55, 82],
        through: { kind: "lowpass", hz: [250, 1400], q: 3 },
        rise: 0.3,
        hold: 0.6,
        fall: 1.2,
        level: 0.6,
      },
      { wave: "sine", hz: 440, at: 0.6, rise: 0.05, fall: 1.6, level: 0.5 },
      { wave: "sine", hz: 622, at: 0.85, rise: 0.05, fall: 1.6, level: 0.4 },
    ],
  },
  "machine-push": {
    rank: 2,
    gain: 0.177,
    layers: [
      {
        wave: "square",
        hz: [82, 46],
        through: { kind: "lowpass", hz: [900, 200], q: 3 },
        rise: 0.03,
        fall: 0.6,
        level: 0.8,
      },
      {
        wave: "brown",
        through: { kind: "lowpass", hz: [700, 200] },
        rise: 0.05,
        fall: 0.7,
        level: 0.7,
      },
    ],
  },
  "machine-stops": {
    rank: 2,
    gain: 0.0698,
    layers: [
      {
        wave: "square",
        hz: [73, 33],
        through: { kind: "lowpass", hz: [800, 140], q: 4 },
        rise: 0.05,
        hold: 0.2,
        fall: 1.3,
        level: 0.8,
      },
    ],
  },
  "hub-opens": {
    rank: 4,
    gain: 0.12,
    layers: [
      { wave: "sine", hz: [49, 73], rise: 0.6, hold: 0.8, fall: 2, level: 1 },
      {
        wave: "sawtooth",
        hz: [73, 110],
        through: { kind: "lowpass", hz: [150, 900], q: 3 },
        rise: 0.8,
        hold: 0.6,
        fall: 1.8,
        level: 0.4,
      },
      { wave: "sine", hz: 554, at: 1.3, rise: 0.02, fall: 2, level: 0.35 },
      { wave: "sine", hz: 831, at: 1.55, rise: 0.02, fall: 2, level: 0.25 },
      { wave: "triangle", hz: [220, 330], rise: 0.9, hold: 0.5, fall: 1.6, level: 0.3 },
    ],
  },
  "hub-asks": {
    rank: 4,
    gain: 0.137,
    layers: [
      { wave: "sine", hz: 440, rise: 0.02, hold: 0.12, fall: 0.3, level: 0.6 },
      { wave: "sine", hz: 415, at: 0.45, rise: 0.02, hold: 0.12, fall: 0.3, level: 0.6 },
      { wave: "sine", hz: 622, at: 0.9, rise: 0.02, hold: 0.4, fall: 1.4, level: 0.6 },
      {
        wave: "square",
        hz: 52,
        through: { kind: "lowpass", hz: 260, q: 2 },
        rise: 0.3,
        hold: 1,
        fall: 1,
        level: 0.5,
      },
    ],
  },
  won: {
    rank: 4,
    gain: 0.161,
    layers: [
      { wave: "triangle", hz: 147, rise: 0.05, hold: 0.6, fall: 2.4, level: 0.7 },
      { wave: "triangle", hz: 294, at: 0.25, rise: 0.03, fall: 2.2, level: 0.5 },
      { wave: "triangle", hz: 440, at: 0.55, rise: 0.03, fall: 2.2, level: 0.5 },
      { wave: "triangle", hz: 659, at: 0.95, rise: 0.03, fall: 2.4, level: 0.5 },
      { wave: "sine", hz: 988, at: 1.4, rise: 0.03, fall: 2.4, level: 0.35 },
    ],
  },

  // ---- What lives out there, and what the water does
  follower: {
    rank: 3,
    gain: 0.0853,
    layers: [
      {
        wave: "sine",
        hz: [92, 138],
        rise: 0.35,
        hold: 0.2,
        fall: 0.9,
        level: 1,
        shake: { by: 0.03, hz: 4 },
      },
      { wave: "triangle", hz: [184, 276], rise: 0.4, hold: 0.15, fall: 0.7, level: 0.3 },
      { wave: "sine", hz: [276, 414], rise: 0.4, hold: 0.15, fall: 0.6, level: 0.4 },
    ],
  },
  "follower-eats": {
    rank: 2,
    gain: 0.281,
    layers: [
      { wave: "sine", hz: [140, 74], rise: 0.02, fall: 0.25, level: 1 },
      {
        wave: "white",
        through: { kind: "bandpass", hz: [1500, 600], q: 0.9 },
        at: 0.1,
        rise: 0.02,
        fall: 0.35,
        level: 0.5,
      },
      { wave: "triangle", hz: [290, 160], rise: 0.01, fall: 0.2, level: 0.5 },
    ],
  },
  "follower-likes": {
    rank: 2,
    gain: 0.118,
    layers: [
      { wave: "sine", hz: [138, 208], rise: 0.12, fall: 0.35, level: 1 },
      { wave: "sine", hz: [185, 277], at: 0.42, rise: 0.12, fall: 0.7, level: 0.9 },
    ],
  },
  hush: {
    rank: 3,
    gain: 0.462,
    layers: [
      {
        wave: "pink",
        through: { kind: "bandpass", hz: [1100, 140], q: 1.5 },
        rise: 0.25,
        hold: 0.2,
        fall: 1.7,
        level: 1,
      },
      { wave: "sine", hz: [220, 208], at: 0.7, rise: 0.4, fall: 1.2, level: 0.25 },
    ],
  },
  visitor: {
    rank: 3,
    gain: 0.0986,
    layers: [
      { wave: "sine", hz: [196, 262], rise: 0.4, hold: 0.3, fall: 1.4, level: 0.7 },
      { wave: "sine", hz: [294, 392], at: 0.2, rise: 0.4, hold: 0.2, fall: 1.4, level: 0.5 },
      { wave: "brown", through: { kind: "lowpass", hz: 300 }, rise: 0.5, fall: 1.2, level: 0.7 },
    ],
  },
  wave: {
    rank: 3,
    gain: 0.273,
    layers: [
      {
        wave: "white",
        through: { kind: "bandpass", hz: [500, 1800], q: 0.6 },
        rise: 0.25,
        fall: 0.9,
        level: 1.8,
      },
      { wave: "sine", hz: [85, 45], at: 0.2, rise: 0.01, fall: 0.6, level: 1 },
    ],
  },
  scorch: {
    rank: 3,
    gain: 0.176,
    layers: [
      {
        wave: "white",
        through: { kind: "highpass", hz: [2500, 5200] },
        rise: 0.08,
        hold: 0.2,
        fall: 0.6,
        level: 0.5,
      },
      { wave: "sine", hz: [880, 932], rise: 0.05, hold: 0.2, fall: 0.6, level: 0.4 },
    ],
  },
  tide: {
    rank: 3,
    gain: 0.0887,
    layers: [
      {
        wave: "triangle",
        hz: [44, 66],
        rise: 0.3,
        hold: 0.5,
        fall: 0.9,
        level: 1,
        shake: { by: 0.08, hz: 3 },
      },
      {
        wave: "brown",
        through: { kind: "lowpass", hz: [180, 700] },
        rise: 0.4,
        hold: 0.2,
        fall: 0.9,
        level: 0.8,
      },
      {
        wave: "sawtooth",
        hz: [88, 132],
        through: { kind: "lowpass", hz: [400, 1100] },
        rise: 0.3,
        hold: 0.4,
        fall: 0.8,
        level: 1,
        shake: { by: 0.08, hz: 3 },
      },
    ],
  },
} as const satisfies Record<string, SoundClass>;

export type SoundId = keyof typeof SOUNDS;
export const SOUND_IDS = Object.keys(SOUNDS) as SoundId[];

/** What may be heard at once, and how loud. */
export const DESK = {
  /** Nothing gets past this share of full scale, whatever is going on. */
  ceiling: 0.7,
  /** Sounds and notes of music at once. */
  sounds: 10,
  notes: 8,
  /** Seconds before the same sound is heard again, unless it says otherwise. */
  gap: 0.12,
  /** The most sounds for things that happen together, and seconds between them. */
  together: 3,
  apart: 0.09,
  /** Seconds a shot takes to get there. */
  flight: 0.26,
  /** How much one time differs from the next, as a share: pitch, loudness, and when each part starts. */
  varies: { pitch: 0.035, level: 0.12, start: 0.12 },
  /** Lowest pitch let through. Anything under it only moves the loudspeaker. */
  floor: 28,
  /** What the last stage does to anything over `from` (in dB). `trim` takes back what it adds. */
  squeeze: { from: -20, knee: 14, ratio: 4, attack: 0.004, release: 0.22, trim: 0.79 },
  /** Seconds the air takes to go quiet, and how much of it there is with sounds and with music. */
  air: { lasts: 2.4, sounds: 0.1, music: 0.4 },
  /** Seconds to fade anything that has to stop. */
  fade: 0.06,
  /** Milliseconds between looks at how things are. */
  every: 200,
} as const;

/** One part of the sea: noise or a tone that never stops, only gets quieter. */
export interface Bed {
  wave: "pink" | "brown" | "white" | readonly number[];
  through: { kind: "lowpass" | "bandpass"; hz: readonly [number, number]; q: number };
  /** How loud it is at its loudest. */
  level: number;
  /** It comes and goes by itself: how far, and how often. Two, so that it isn't regular. */
  swells: { by: number; hz: readonly [number, number] };
}

/** The filter goes from the first pitch to the second as whatever it stands for gets stronger. */
export const BEDS = {
  sea: {
    wave: "brown",
    through: { kind: "lowpass", hz: [240, 620], q: 0.4 },
    level: 0.0215,
    swells: { by: 0.45, hz: [0.11, 0.073] },
  },
  /** Water going by. */
  hull: {
    wave: "pink",
    through: { kind: "bandpass", hz: [600, 1500], q: 0.7 },
    level: 0.0226,
    swells: { by: 0.25, hz: [0.31, 0.19] },
  },
  wind: {
    wave: "pink",
    through: { kind: "bandpass", hz: [260, 780], q: 2.6 },
    level: 0.052,
    swells: { by: 0.4, hz: [0.17, 0.061] },
  },
  /** Against a quay, or an anchor chain. */
  quay: {
    wave: "pink",
    through: { kind: "bandpass", hz: [420, 520], q: 1.8 },
    level: 0.034,
    swells: { by: 0.8, hz: [0.43, 0.29] },
  },
  /** The sea leaving. */
  rim: {
    wave: "brown",
    through: { kind: "lowpass", hz: [90, 260], q: 0.7 },
    level: 0.06,
    swells: { by: 0.15, hz: [0.09, 0.13] },
  },
  wave: {
    wave: "white",
    through: { kind: "bandpass", hz: [900, 2300], q: 0.9 },
    level: 0.038,
    swells: { by: 0.2, hz: [0.21, 0.34] },
  },
  light: {
    wave: [220, 222.6, 331],
    through: { kind: "bandpass", hz: [260, 900], q: 0.8 },
    level: 0.0235,
    swells: { by: 0.15, hz: [0.5, 0.31] },
  },
  engine: {
    wave: [43, 43.7, 173, 260.5],
    through: { kind: "lowpass", hz: [240, 620], q: 1 },
    level: 0.0088,
    swells: { by: 0.5, hz: [0.8, 0.53] },
  },
} as const satisfies Record<string, Bed>;
export type BedId = keyof typeof BEDS;
export const BED_IDS = Object.keys(BEDS) as BedId[];

export const BED = {
  /** Share of it left while time is stopped. */
  still: 0.35,
  /** Seconds for most of a change. */
  turns: 0.9,
  /** Share of the open sea left at anchor, and in port, and share of the wind with no sail up. */
  anchored: 0.7,
  port: 0.45,
  furled: 0.5,
  /** How far beyond a hazard's reach it is first heard, and share of its reach where it is loudest. */
  hears: 350,
  full: 0.5,
  /** Seconds from one creak of the ship to the next, and one splash against it at anchor. */
  creaks: [9, 26],
  laps: [5, 14],
  /** Seconds from one stroke of work to the next. */
  strokes: [1.5, 2.5],
} as const;
