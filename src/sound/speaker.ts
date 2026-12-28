import { DESK, SOUNDS, type SoundClass, type SoundId } from "../content/sounds";
import type { Chance } from "./compose";
import type { Desk } from "./desk";
import { play, type Voice } from "./voice";

/** Plays sounds by name, and only so many at once. */
export interface Speaker {
  /** Whether it was let through. */
  say: (sound: SoundId, after?: number) => boolean;
  /** What can be heard now, or is about to be. */
  playing: () => SoundId[];
}

type Saying = Voice & { sound: SoundId };
const rankOf = (sound: SoundId) => SOUNDS[sound].rank;

export function makeSpeaker(desk: Desk, chance: Chance): Speaker {
  const { ctx } = desk;
  const last = new Map<SoundId, number>();
  let voices: Saying[] = [];

  /** Make room for something by ending what matters less, if anything does. */
  const makeRoom = (sound: SoundId): boolean => {
    voices = voices.filter((v) => v.ends > ctx.currentTime);
    if (voices.length < DESK.sounds) return true;
    const least = voices.reduce((a, b) => (rankOf(b.sound) < rankOf(a.sound) ? b : a));
    if (rankOf(least.sound) >= rankOf(sound)) return false;
    least.stop();
    voices = voices.filter((v) => v !== least);
    return true;
  };

  return {
    say(sound, after = 0) {
      const recipe: SoundClass = SOUNDS[sound];
      const at = ctx.currentTime + after;
      const since = at - (last.get(sound) ?? Number.NEGATIVE_INFINITY);
      if (since < (recipe.gap ?? DESK.gap) || !makeRoom(sound)) return false;
      last.set(sound, at);
      voices.push({ ...play(desk, desk.sounds, chance, { recipe, at }), sound });
      return true;
    },
    playing: () => voices.filter((v) => v.ends > ctx.currentTime).map((v) => v.sound),
  };
}
