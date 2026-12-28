import type { Session } from "../app/session";
import { onChange, type Settings, settings } from "../app/settings";
import {
  bedOf,
  type Cue,
  changes,
  choose,
  cuesFor,
  type Happening,
  isStill,
  type Look,
  lookAt,
  moodOf,
  workNow,
} from "../app/sounds";
import type { SiteKind } from "../content/sites";
import { BED, DESK, type SoundId } from "../content/sounds";
import { type BedPlayer, makeBed } from "./bed";
import { type Chance, within } from "./compose";
import { type Desk, gainFor, makeDesk, makeStock, type Stock } from "./desk";
import { type Musician, makeMusician } from "./music";
import { makeSpeaker, type Speaker } from "./speaker";

/** Seconds a volume takes to change. */
const TURNS = 0.05;

/** What there is only while there is anything to hear. */
interface Open {
  ctx: AudioContext;
  desk: Desk;
  bed: BedPlayer;
  band: Musician;
  speaker: Speaker;
}

export const isSilent = ({ muted, sounds, music }: Settings): boolean =>
  muted || (sounds === 0 && music === 0);

/** All of it, or null where the browser can't give it. The game says all of it in words anyway. */
function openUp(chance: Chance): Open | null {
  if (typeof AudioContext === "undefined") {
    console.warn("this browser has no sound");
    return null;
  }
  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioContext();
    if (stock?.air.sampleRate !== ctx.sampleRate) stock = makeStock(ctx, chance);
    const desk = makeDesk(ctx, stock);
    return {
      ctx,
      desk,
      bed: makeBed(desk, chance),
      band: makeMusician(desk, chance),
      speaker: makeSpeaker(desk, chance),
    };
  } catch (error) {
    console.warn("the sound can't be started, so there is none", error);
    if (ctx) settle(ctx.close());
    return null;
  }
}

/** Kept while the sound is off, so that it comes back at once. */
let stock: Stock | null = null;

/**
 * Listens to a game, and makes the sounds of it. There is nothing here until the player has pressed
 * something, and nothing at all while the sound is off. Returns how to stop.
 */
export function listen(session: Session, chance: Chance = Math.random): () => void {
  let open: Open | null = null;
  /** Whether the browser has already said no, which it isn't asked twice. */
  let isDeaf = false;
  let volume = settings().sounds;
  let pending: Cue[] = [];
  let seen: Look = lookAt(session);
  /** When each of the things that happen by themselves is next heard, by the desk's clock. */
  let soon = { creak: 0, lap: 0, stroke: 0 };

  const start = () => {
    if (open || isDeaf || isSilent(settings())) return;
    open = openUp(chance);
    if (!open) {
      isDeaf = true;
      return;
    }
    pending = [];
    seen = lookAt(session);
    soon = { creak: within(chance, BED.creaks), lap: within(chance, BED.laps), stroke: 0 };
    setVolumes(open, settings(), 0);
    keepGoing();
    look();
  };

  const stop = () => {
    const closing = open;
    if (!closing) return;
    open = null;
    const { ctx, desk } = closing;
    for (const bus of [desk.sounds, desk.sea, desk.music])
      bus.gain.setTargetAtTime(0, ctx.currentTime, DESK.fade / 3);
    setTimeout(() => settle(ctx.close()), DESK.fade * 1000 * 2);
  };

  /** Silent while nobody is looking, and going again after. A browser may also have held it back. */
  const keepGoing = () => {
    if (!open) return;
    const { ctx } = open;
    if (document.visibilityState === "hidden") settle(ctx.suspend());
    else if (ctx.state !== "running") settle(ctx.resume());
  };

  const press = () => {
    start();
    keepGoing();
  };

  const adjust = () => {
    const now = settings();
    const isOther = now.sounds !== volume;
    volume = now.sounds;
    if (isSilent(now)) stop();
    // Sound comes on by pressing something, so there is no need to wait for that.
    else if (!open) start();
    else setVolumes(open, now, TURNS);
    // Something to judge a new volume by.
    if (isOther) say("notice");
  };

  const say = (sound: SoundId, after = 0) => {
    if (settings().sounds > 0) open?.speaker.say(sound, after);
  };

  /** Everything that has happened since the last time, all at once. */
  const flush = () => {
    if (!open) return;
    const now = lookAt(session);
    const cues = [...pending, ...changes(seen, now)];
    pending = [];
    seen = now;
    for (const { sound, after } of choose(cues)) say(sound, after);
  };

  let isDue = false;
  const hear = (happening: Happening) => {
    if (!open) return;
    pending.push(...cuesFor(happening, session));
    if (isDue) return;
    isDue = true;
    // Once whatever is going on now has all been told.
    queueMicrotask(() => {
      isDue = false;
      flush();
    });
  };

  const look = () => {
    if (!open || document.visibilityState === "hidden") return;
    flush();
    const still = isStill(session);
    if (settings().sounds > 0) {
      open.bed.set(bedOf(session), still);
      if (!still && !session.scene) passTime(open.ctx.currentTime, workNow(session));
    }
    if (settings().music > 0) open.band.look(moodOf(session));
  };

  /** The ship, and whoever is at work, making themselves heard now and then. */
  const passTime = (now: number, work: SiteKind | null) => {
    const { speed, anchored } = session.game.ship;
    if (now >= soon.creak) {
      soon.creak = now + within(chance, BED.creaks);
      if (speed > 0) say("creak");
    }
    if (now >= soon.lap) {
      soon.lap = now + within(chance, BED.laps);
      if (anchored) say("lap");
    }
    if (work && now >= soon.stroke) {
      soon.stroke = now + within(chance, BED.strokes);
      say(`work-${work}`);
    }
  };

  session.hear = hear;
  const timer = setInterval(look, DESK.every);
  const forget = onChange(adjust);
  window.addEventListener("pointerdown", press, true);
  window.addEventListener("keydown", press, true);
  document.addEventListener("visibilitychange", keepGoing);
  // Whoever started the game has usually pressed something to do it.
  if (navigator.userActivation?.hasBeenActive) start();
  return () => {
    session.hear = null;
    clearInterval(timer);
    forget();
    window.removeEventListener("pointerdown", press, true);
    window.removeEventListener("keydown", press, true);
    document.removeEventListener("visibilitychange", keepGoing);
    stop();
  };
}

function setVolumes({ ctx, desk }: Open, { sounds, music }: Settings, over: number): void {
  for (const [bus, volume] of [
    [desk.sounds, sounds],
    [desk.sea, sounds],
    [desk.music, music],
  ] as const) {
    if (over === 0) bus.gain.setValueAtTime(gainFor(volume), ctx.currentTime);
    else bus.gain.setTargetAtTime(gainFor(volume), ctx.currentTime, over);
  }
}

/** A context that won't go, stop or close leaves the game silent, and nothing else wrong with it. */
const settle = (doing: Promise<void>): void => {
  doing.catch((error: unknown) => console.warn("the sound didn't do as it was told", error));
};
