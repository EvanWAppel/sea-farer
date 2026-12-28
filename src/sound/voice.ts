import { DESK, type Layer, type Recipe, type Sweep } from "../content/sounds";
import { type Chance, within } from "./compose";
import type { Desk } from "./desk";

/** Something being heard, until it is over. */
export interface Voice {
  /** When the last of it has died away, by the desk's clock. */
  ends: number;
  /** End it now, or as near to now as can be done without a click. */
  stop: () => void;
}

export interface Playing {
  recipe: Recipe;
  /** When to start, by the desk's clock. */
  at: number;
  /** What pitches in the recipe are shares of, for an instrument. */
  pitch?: number;
  /** Seconds to hold it, for an instrument that is held. */
  holds?: number;
  level?: number;
}

/** Quiet enough to be nothing: 60 dB down. */
const NOTHING = 0.001;
/** Seconds to get from there to none at all. */
const TAIL = 0.01;

const isNoise = (wave: Layer["wave"]) => wave === "white" || wave === "pink" || wave === "brown";

/** Set a pitch or a filter going from one value to another by the end. */
function sweep(param: AudioParam, hz: Sweep, times: number, from: number, to: number): void {
  const [first, last] = typeof hz === "number" ? [hz, hz] : hz;
  param.setValueAtTime(first * times, from);
  if (last !== first) param.exponentialRampToValueAtTime(last * times, to);
}

/** Up, along, and down to nothing, however short it is. */
function shape(gain: AudioParam, layer: Layer, level: number, holds: number, at: number): number {
  const { rise, fall } = layer;
  const [top, over] = [at + rise, at + rise + (layer.hold ?? 0) + holds];
  gain.setValueAtTime(0, at);
  gain.linearRampToValueAtTime(level, top);
  if (over > top) gain.setValueAtTime(level, over);
  gain.exponentialRampToValueAtTime(level * NOTHING, over + fall);
  gain.linearRampToValueAtTime(0, over + fall + TAIL);
  return over + fall + TAIL;
}

/** Play a recipe once. No two are quite the same: pitch, loudness and timing all give a little. */
export function play(desk: Desk, into: AudioNode, chance: Chance, how: Playing): Voice {
  const { ctx } = desk;
  const { recipe, at, pitch = 1, holds = 0, level = 1 } = how;
  const { varies, fade } = DESK;
  const about = (share: number) => within(chance, [1 - share, 1 + share]);
  // A note that is out of tune is only wrong.
  const bend = pitch === 1 ? about(varies.pitch) : pitch;
  const out = new GainNode(ctx, { gain: recipe.gain * level * about(varies.level) });
  out.connect(into);

  const sources: AudioScheduledSourceNode[] = [];
  let ends = at;
  for (const layer of recipe.layers) {
    const { times, every, fades } = layer.again ?? { times: 1, every: 0, fades: 1 };
    for (let i = 0; i < times; i++) {
      const starts = at + ((layer.at ?? 0) + i * every) * about(varies.start);
      const envelope = new GainNode(ctx, { gain: 0 });
      envelope.connect(out);
      const over = shape(envelope.gain, layer, layer.level * fades ** i, holds, starts);
      const source = sourceOf(desk, chance, layer, bend, starts, over);
      if (layer.through) {
        const { kind, hz, q = 0.7 } = layer.through;
        const filter = new BiquadFilterNode(ctx, { type: kind, Q: q });
        // Reckoned anew every few milliseconds, and not for every sample, which takes far longer.
        filter.frequency.automationRate = "k-rate";
        sweep(filter.frequency, hz, bend, starts, over);
        source.connect(filter).connect(envelope);
      } else source.connect(envelope);
      source.stop(over);
      sources.push(source);
      ends = Math.max(ends, over);
    }
  }
  return {
    ends,
    stop: () => {
      const now = ctx.currentTime;
      out.gain.setTargetAtTime(0, now, fade / 5);
      for (const source of sources) source.stop(now + fade * 2);
    },
  };
}

function sourceOf(
  desk: Desk,
  chance: Chance,
  { wave, hz = 1, shake }: Layer,
  bend: number,
  starts: number,
  over: number,
): AudioScheduledSourceNode {
  const { ctx, noise } = desk;
  if (isNoise(wave)) {
    const buffer = noise[wave as keyof Desk["noise"]];
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
    source.start(starts, chance() * buffer.duration);
    return source;
  }
  const source = new OscillatorNode(ctx, { type: wave as OscillatorType });
  sweep(source.frequency, hz, bend, starts, over);
  if (shake) {
    const wobble = new OscillatorNode(ctx, { frequency: shake.hz });
    const middle = typeof hz === "number" ? hz : hz[0];
    wobble.connect(new GainNode(ctx, { gain: middle * bend * shake.by })).connect(source.frequency);
    wobble.start(starts);
    wobble.stop(over);
  }
  source.start(starts);
  return source;
}
