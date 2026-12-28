import type { Mood } from "../app/sounds";
import { INSTRUMENTS, MUSIC } from "../content/music";
import { DESK } from "../content/sounds";
import { type Chance, type Note, phraseFor, within } from "./compose";
import type { Desk } from "./desk";
import { play, type Voice } from "./voice";

/** Seconds ahead that a note is handed over. A few looks' worth, so that a slow frame doesn't lose one. */
const AHEAD = 0.7;

/** Plays a phrase, rests, and thinks of another. */
export interface Musician {
  /** Called every so often. When the mood is another one, what was playing is let go first. */
  look: (mood: Mood) => void;
}

export function makeMusician(desk: Desk, chance: Chance): Musician {
  const { ctx } = desk;
  let mood: Mood | null = null;
  /** What this phrase is heard through, so that it can be faded as one. */
  let stage = new GainNode(ctx);
  stage.connect(desk.music);
  let due: Note[] = [];
  let voices: Voice[] = [];
  /** When the next phrase starts. */
  let next = ctx.currentTime + within(chance, MUSIC.opens);

  const turnTo = (now: Mood) => {
    if (mood) {
      stage.gain.setTargetAtTime(0, ctx.currentTime, MUSIC.turns / 4);
      stage = new GainNode(ctx);
      stage.connect(desk.music);
      due = [];
      next = Math.min(next, ctx.currentTime + MUSIC.turns);
      // A rest that has just begun after something else is still a rest.
      next = Math.max(next, ctx.currentTime + MUSIC.turns * 0.7);
    }
    mood = now;
  };

  const start = (note: Note) => {
    const recipe = INSTRUMENTS[note.instrument];
    const { hz: pitch, level } = note;
    const holds = recipe.held ? note.holds : 0;
    const at = Math.max(note.at, ctx.currentTime);
    voices.push(play(desk, stage, chance, { recipe, at, pitch, holds, level }));
  };

  return {
    look(now) {
      const time = ctx.currentTime;
      if (!mood || now.temper !== mood.temper || now.mode !== mood.mode) turnTo(now);
      if (time + AHEAD >= next && due.length === 0) {
        const phrase = phraseFor(now, chance);
        const from = Math.max(next, time);
        due = phrase.notes.map((n) => ({ ...n, at: n.at + from })).sort((a, b) => a.at - b.at);
        next = from + phrase.lasts + phrase.rests;
      }
      voices = voices.filter((v) => v.ends > time);
      while (due[0] && due[0].at <= time + AHEAD) {
        const note = due.shift() as Note;
        // One too many is left out. Nobody is waiting for it.
        if (voices.length < DESK.notes) start(note);
      }
    },
  };
}
