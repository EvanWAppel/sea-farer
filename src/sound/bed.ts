import type { Strength } from "../app/sounds";
import { BED, BED_IDS, BEDS, type Bed, type BedId } from "../content/sounds";
import type { Chance } from "./compose";
import type { Desk } from "./desk";

/** The sea and the wind, which are always there, and only get louder and quieter. */
export interface BedPlayer {
  set: (how: Record<BedId, Strength>, still: boolean) => void;
}

/** Less of a change than this isn't worth asking the browser for. */
const TELLS = 0.015;

interface Part {
  level: AudioParam;
  tone: AudioParam;
  was: Strength;
}

export function makeBed(desk: Desk, chance: Chance): BedPlayer {
  const { ctx } = desk;
  const all = new GainNode(ctx, { gain: 1 });
  all.connect(desk.sea);
  const parts = Object.fromEntries(
    BED_IDS.map((id) => [id, makePart(desk, chance, BEDS[id], all)]),
  ) as Record<BedId, Part>;
  let share = 1;
  return {
    set(how, still) {
      const now = ctx.currentTime;
      const next = still ? BED.still : 1;
      if (next !== share) all.gain.setTargetAtTime(next, now, BED.turns / 3);
      share = next;
      for (const id of BED_IDS) {
        const part = parts[id];
        const { level, tone } = how[id];
        const [low, high] = BEDS[id].through.hz;
        const isEnding = level === 0 && part.was.level !== 0;
        if (isEnding || Math.abs(level - part.was.level) > TELLS) {
          part.level.setTargetAtTime(level * BEDS[id].level, now, BED.turns / 2);
          part.was = { ...part.was, level };
        }
        if (Math.abs(tone - part.was.tone) > TELLS) {
          part.tone.setTargetAtTime(low * (high / low) ** tone, now, BED.turns / 2);
          part.was = { ...part.was, tone };
        }
      }
    },
  };
}

function makePart(desk: Desk, chance: Chance, bed: Bed, into: AudioNode): Part {
  const { ctx } = desk;
  const { wave, through, swells } = bed;
  const filter = new BiquadFilterNode(ctx, {
    type: through.kind,
    frequency: through.hz[0],
    Q: through.q,
  });
  // Reckoned anew every few milliseconds, which is plenty, and not for every sample.
  filter.frequency.automationRate = "k-rate";
  for (const source of sourcesOf(desk, chance, wave)) source.connect(filter);
  const level = new GainNode(ctx, { gain: 0 });
  const swell = new GainNode(ctx, { gain: 1 });
  filter.connect(swell).connect(level).connect(into);
  // Two slow waves that never quite agree.
  for (const hz of swells.hz) {
    const slow = new OscillatorNode(ctx, { frequency: hz * (0.9 + chance() * 0.2) });
    slow.connect(new GainNode(ctx, { gain: swells.by / 2 })).connect(swell.gain);
    slow.start();
  }
  return { level: level.gain, tone: filter.frequency, was: { level: 0, tone: 0 } };
}

function sourcesOf(
  { ctx, noise }: Desk,
  chance: Chance,
  wave: Bed["wave"],
): AudioScheduledSourceNode[] {
  if (typeof wave === "string") {
    const buffer = noise[wave];
    // Two at different speeds, so that together they don't come round for hours.
    return [0.93, 1.07].map((speed) => {
      const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, playbackRate: speed });
      source.start(0, chance() * buffer.duration);
      return source;
    });
  }
  return wave.map((hz) => {
    const source = new OscillatorNode(ctx, { type: "triangle", frequency: hz });
    source.start();
    return source;
  });
}
