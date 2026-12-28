import { DESK } from "../content/sounds";
import type { Chance } from "./compose";

export type Noise = "white" | "pink" | "brown";

/** What takes a moment to make, and is as good for one desk as for another at the same rate. */
export interface Stock {
  noise: Record<Noise, AudioBuffer>;
  air: AudioBuffer;
}

/** Where everything goes in, and what comes out of it. */
export interface Desk {
  ctx: BaseAudioContext;
  /** What the player hears of what happens, of the sea, and of the music. */
  sounds: GainNode;
  sea: GainNode;
  music: GainNode;
  noise: Stock["noise"];
}

/** Seconds of each noise. It is started from a different place each time, so nobody hears it come round. */
const NOISE_SECONDS = 5;

function makeNoise(ctx: BaseAudioContext, chance: Chance): Record<Noise, AudioBuffer> {
  const length = Math.round(ctx.sampleRate * NOISE_SECONDS);
  const over = Math.round(ctx.sampleRate * 0.05);
  const [white, pink, brown] = [0, 1, 2].map(() => new Float32Array(length + over));
  if (!white || !pink || !brown) throw new Error("no noise");
  // Pink is white through three slow followers, and brown through one very slow one.
  let [p0, p1, p2, slow] = [0, 0, 0, 0];
  for (let i = 0; i < length + over; i++) {
    const x = chance() * 2 - 1;
    white[i] = x * 0.6;
    p0 = 0.99765 * p0 + x * 0.099046;
    p1 = 0.963 * p1 + x * 0.2965164;
    p2 = 0.57 * p2 + x * 1.0526913;
    pink[i] = (p0 + p1 + p2 + x * 0.1848) * 0.2;
    slow = 0.985 * slow + x * 0.015;
    brown[i] = slow * 6;
  }
  return {
    white: loopOf(ctx, white, over),
    pink: loopOf(ctx, pink, over),
    brown: loopOf(ctx, brown, over),
  };
}

/** Lead what comes after the end into the beginning, or there is a click each time round. */
function loopOf(ctx: BaseAudioContext, samples: Float32Array, over: number): AudioBuffer {
  const length = samples.length - over;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const loop = buffer.getChannelData(0);
  loop.set(samples.subarray(0, length));
  for (let i = 0; i < over; i++) {
    const t = i / over;
    const [first, after] = [samples[i] as number, samples[length + i] as number];
    loop[i] = first * Math.sqrt(t) + after * Math.sqrt(1 - t);
  }
  return buffer;
}

/** Up to `ceiling` it bends, and never gets there. */
function limiter(ctx: BaseAudioContext): WaveShaperNode {
  const { ceiling } = DESK;
  const straight = ceiling * 0.6;
  const room = ceiling - straight;
  const bend = (x: number) =>
    x <= straight ? x : straight + room * Math.tanh((x - straight) / room);
  // An odd number, so that silence is exactly in the middle.
  const curve = Float32Array.from({ length: 4097 }, (_, i) => {
    const x = (i - 2048) / 2048;
    return Math.sign(x) * bend(Math.abs(x));
  });
  return new WaveShaperNode(ctx, { curve });
}

/** A room with nothing in it: noise, dying away, different in each ear. */
function air(ctx: BaseAudioContext, chance: Chance): AudioBuffer {
  const length = Math.round(ctx.sampleRate * DESK.air.lasts);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (const ear of [0, 1]) {
    const samples = buffer.getChannelData(ear);
    let dull = 0;
    for (let i = 0; i < length; i++) {
      const left = 1 - i / length;
      // The high part of it goes first.
      dull += ((chance() * 2 - 1) * left ** 3 - dull) * (0.15 + 0.5 * left);
      samples[i] = dull;
    }
  }
  return buffer;
}

export const makeStock = (ctx: BaseAudioContext, chance: Chance): Stock => ({
  noise: makeNoise(ctx, chance),
  air: air(ctx, chance),
});

/** Everything goes through the same end: no rumble, nothing sudden, and nothing over the ceiling. */
export function makeDesk(ctx: BaseAudioContext, stock: Stock): Desk {
  const { squeeze, floor } = DESK;
  const sum = new GainNode(ctx);
  const high = new BiquadFilterNode(ctx, { type: "highpass", frequency: floor, Q: 0.7 });
  const even = new DynamicsCompressorNode(ctx, {
    threshold: squeeze.from,
    knee: squeeze.knee,
    ratio: squeeze.ratio,
    attack: squeeze.attack,
    release: squeeze.release,
  });
  sum
    .connect(high)
    .connect(even)
    .connect(new GainNode(ctx, { gain: squeeze.trim }))
    .connect(limiter(ctx))
    .connect(ctx.destination);

  const room = new ConvolverNode(ctx, { buffer: stock.air });
  room.connect(sum);
  const channel = (share: number): GainNode => {
    const bus = new GainNode(ctx);
    bus.connect(sum);
    if (share > 0) bus.connect(new GainNode(ctx, { gain: share })).connect(room);
    return bus;
  };
  return {
    ctx,
    sounds: channel(DESK.air.sounds),
    // The sea is not in a room, and never lets one go quiet, which would cost as much as all the rest.
    sea: channel(0),
    music: channel(DESK.air.music),
    noise: stock.noise,
  };
}

/** What a volume from 0 to 100 comes to. Ears go by ratios, so half way sounds like half. */
export const gainFor = (volume: number): number => (volume / 100) ** 2;
