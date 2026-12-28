/** Hearing with numbers. Runs in the page as well as in tests, so it brings nothing with it. */

/** Samples a second. The weighting below only holds for this many. */
export const RATE = 48_000;
/** Below this, in dB, there is nothing to hear. */
export const SILENT = -60;

/** What a sound of each rank should come to, in LUFS at full volume, and how far off it may be. */
export const LOUDNESS = { 0: -33, 1: -27, 2: -24, 3: -20, 4: -18 } as const;
export const GIVE = 2.5;
/** The same for one note of each instrument. */
export const NOTE_LOUDNESS = { reed: -27, string: -26, bell: -28, drone: -31 } as const;

export const dB = (share: number): number => 20 * Math.log10(Math.max(share, 1e-9));

type Ears = readonly Float32Array[];

export const peak = (ears: Ears): number =>
  Math.max(...ears.map((ear) => ear.reduce((most, x) => Math.max(most, Math.abs(x)), 0)));

/** How far the whole of it is off centre. */
export const offCentre = (ears: Ears): number =>
  Math.max(...ears.map((ear) => Math.abs(ear.reduce((sum, x) => sum + x, 0) / ear.length)));

/** The biggest step from one sample to the next, which is what a click is. */
export const jump = (ears: Ears): number =>
  Math.max(
    ...ears.map((ear) =>
      ear.reduce(
        (most, x, i) => (i === 0 ? 0 : Math.max(most, Math.abs(x - (ear[i - 1] ?? 0)))),
        0,
      ),
    ),
  );

type Five = readonly [number, number, number, number, number];
const SHELF: Five = [
  1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585,
];
const LOW_CUT: Five = [1, -2, 1, -1.99004745483398, 0.99007225036621];

function filtered(x: Float32Array, [b0, b1, b2, a1, a2]: Five): Float32Array {
  const y = new Float32Array(x.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const now = x[i] as number;
    const out = b0 * now + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, now, y1, out];
    y[i] = out;
  }
  return y;
}

/** Loudness as people hear it (ITU-R BS.1770), over each 0.4 seconds, 0.1 apart. In LUFS. */
export function loudnessOver(ears: Ears): number[] {
  const weighted = ears.map((ear) => filtered(filtered(ear, SHELF), LOW_CUT));
  const [wide, hop] = [RATE * 0.4, RATE * 0.1];
  const length = ears[0]?.length ?? 0;
  const heard: number[] = [];
  for (let from = 0; from === 0 || from + wide <= length; from += hop) {
    let power = 0;
    for (const ear of weighted) {
      let sum = 0;
      for (let i = from; i < Math.min(length, from + wide); i++) sum += (ear[i] as number) ** 2;
      power += sum / wide;
    }
    heard.push(-0.691 + 10 * Math.log10(Math.max(power, 1e-12)));
  }
  return heard;
}

export const loudest = (ears: Ears): number => Math.max(...loudnessOver(ears));

/** What is left of it on a laptop, which has nothing much to say below 200 Hz: a plain high-pass there. */
const LAPTOP: Five = [0.98165827, -1.96331654, 0.98165827, -1.96298009, 0.96365298];
export const onLaptop = (ears: Ears): number =>
  loudest(ears.map((ear) => filtered(filtered(ear, LAPTOP), LAPTOP)));
/** The most that may be lost there of anything, in dB. */
export const LOSES = 10;

/** Seconds until the last of it that can be heard. */
export function lasts(ears: Ears): number {
  const least = 10 ** (SILENT / 20);
  const ends = ears.map((ear) => ear.findLastIndex((x) => Math.abs(x) > least));
  return (Math.max(...ends) + 1) / RATE;
}

const WINDOW = 2048;

/** How much there is at each pitch, from 0 Hz up, `RATE / 2048` apart, for each stretch of the sound. */
export function spectra(ear: Float32Array, hop = WINDOW / 2): Float32Array[] {
  const all: Float32Array[] = [];
  for (let from = 0; from + WINDOW <= ear.length; from += hop) {
    const [re, im] = [new Float64Array(WINDOW), new Float64Array(WINDOW)];
    for (let i = 0; i < WINDOW; i++)
      re[i] = (ear[from + i] as number) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WINDOW));
    transform(re, im);
    all.push(
      Float32Array.from({ length: WINDOW / 2 }, (_, i) =>
        Math.hypot(re[i] as number, im[i] as number),
      ),
    );
  }
  return all;
}

/** The fast Fourier transform, in place. */
function transform(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  const at = (all: Float64Array, i: number) => all[i] as number;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [at(re, j), at(re, i)];
      [im[i], im[j]] = [at(im, j), at(im, i)];
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const turn = (-2 * Math.PI) / size;
    for (let from = 0; from < n; from += size) {
      for (let k = 0; k < size / 2; k++) {
        const [a, b] = [from + k, from + k + size / 2];
        const [cos, sin] = [Math.cos(turn * k), Math.sin(turn * k)];
        const x = at(re, b) * cos - at(im, b) * sin;
        const y = at(re, b) * sin + at(im, b) * cos;
        re[b] = at(re, a) - x;
        im[b] = at(im, a) - y;
        re[a] = at(re, a) + x;
        im[a] = at(im, a) + y;
      }
    }
  }
}

/** The pitch in the middle of all there is to hear: high for a bell, low for a drum. In Hz. */
export function brightness(ears: Ears): number {
  let [sum, all] = [0, 0];
  for (const spectrum of spectra(ears[0] as Float32Array)) {
    spectrum.forEach((much, i) => {
      sum += (much ** 2 * i * RATE) / WINDOW;
      all += much ** 2;
    });
  }
  return sum / all;
}
