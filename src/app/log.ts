import { FLASH, FOUGHT, type Works } from "../content/fight-words";
import { WORKS_WORDS } from "../content/hub-words";
import type { BattleNote, Side } from "../sim/state";
import { isCompany, toldTogether } from "./company";
import { worksOf } from "./drives";
import { type Scene, type SceneNote, type Shown, sideOf, volleyAt } from "./replay";
import { listed } from "./words";

export interface LogLine {
  /** Which note it began with: steady, so the page can tell an old line from a new one. */
  key: number;
  side: Side | null;
  text: string;
}

/** What one of the ships in it goes by. */
const worksIn = (scene: Scene, who: number): Works => worksOf(scene.fighters[who] as Shown);

const percent = (n: number) => Math.max(1, Math.round(n));

function sentence(scene: Scene, note: BattleNote, side: Side, who: string, run: number): string {
  const told = isCompany(scene) ? toldTogether(scene, note, run) : null;
  if (told !== null) return told;
  // Only the player's own ship is "you": the captains' have names like everybody else's.
  const you = side === "you" && who === "";
  switch (note.what) {
    case "round":
      return FOUGHT.round(note.round);
    case "moved":
      return you ? FOUGHT.sailed.you(run) : FOUGHT.sailed.them(who, run);
    case "turned":
      return you ? FOUGHT.turned.you() : FOUGHT.turned.them(who);
    case "drifted":
      return you ? FOUGHT.drifted.you() : FOUGHT.drifted.them(who);
    case "fired": {
      const { hits, shots, lost, aim, by = "muskets" } = note;
      const works = worksIn(scene, note.at);
      if (hits === 0)
        return you ? FOUGHT.missed.you(shots, by) : FOUGHT.missed.them(who, shots, by);
      if (aim === "rig" && lost === 0)
        return you ? FOUGHT.bare[works].you(hits, shots, by) : FOUGHT.bare[works].them(who);
      if (aim === "rig")
        return you
          ? FOUGHT[works].you(hits, shots, percent(lost), by)
          : FOUGHT[works].them(who, hits, shots, percent(lost), by);
      if (aim === "hull") {
        const { felled = 0 } = note;
        const worse = you
          ? FOUGHT.hull.you(hits, shots, percent(lost), by)
          : FOUGHT.hull.them(who, hits, shots, percent(lost), by);
        return felled > 0 ? worse + FOUGHT.splinters[you ? "you" : "them"](felled) : worse;
      }
      if (lost === 0) return you ? FOUGHT.grazed.you(hits) : FOUGHT.grazed.them(who, hits);
      return you ? FOUGHT.felled.you(lost) : FOUGHT.felled.them(who, lost);
    }
    case "braced":
      if (scene.fighters[note.who]?.look === "warden") return FOUGHT.braced.built(who);
      return you ? FOUGHT.braced.you() : FOUGHT.braced.them(who);
    case "mended": {
      const words = FOUGHT.mended[note.part === "rig" ? worksIn(scene, note.who) : note.part];
      return you ? words.you(note.by) : words.them(who);
    }
    case "boarded":
      return you
        ? FOUGHT.boarded.you(note.won, note.lost, note.felled)
        : FOUGHT.boarded.them(who, note.won, note.lost, note.felled);
    case "struck":
      return you ? FOUGHT.struck.you() : FOUGHT.struck.them(who);
    case "sank":
      return you ? FOUGHT.sank.you() : FOUGHT.sank.them(who);
    case "fled":
      return you ? FOUGHT.fled.you() : FOUGHT.fled.them(who);
    case "tended": {
      const { done, needs } = note;
      return you ? WORKS_WORDS.tended.you(done, needs) : WORKS_WORDS.tended.them(who, done, needs);
    }
    case "pushed":
      if (isCompany(scene)) return WORKS_WORDS.cleared;
      return you ? WORKS_WORDS.pushed.you() : WORKS_WORDS.pushed.them(who);
  }
}

const goesTogether = (scene: Scene, before: SceneNote | undefined, note: SceneNote): boolean =>
  isCompany(scene) && before?.what === note.what;

/**
 * The fight so far in sentences. Steps one after another by the same ship are one sentence, and a
 * turn on the way somewhere isn't worth its own. Whoever was lost to something is named at the end of it.
 */
export function logLines(scene: Scene): LogLine[] {
  const lines: LogLine[] = [];
  /** The ship whose steps are being counted, how many it has gone ahead, and its line. */
  let run: { who: number; ahead: number; line: LogLine } | null = null;
  scene.log.forEach((note, key) => {
    if (note.what === "lost") {
      const last = lines.at(-1);
      if (!last) throw new Error("somebody was lost to nothing");
      last.text += FOUGHT.lost(listed(note.names), note.names.length);
      return;
    }
    if (note.what === "joined") {
      lines.push({ key, side: note.side, text: note.text });
      return;
    }
    // Everybody drifts at once, or is moved along by the machine, and once is enough to say so.
    const before = scene.log[key - 1];
    if ((note.what === "drifted" || note.what === "pushed") && goesTogether(scene, before, note))
      return;
    const side = note.what === "round" ? null : sideOf(scene, note.who);
    const who = note.what === "round" ? "" : (scene.fighters[note.who]?.name ?? "");
    const step = note.what === "moved" || note.what === "turned";
    if (step && run?.who === note.who) {
      if (note.what === "moved") run.ahead++;
      const { ahead } = run;
      const moved = { ...note, what: "moved" } as BattleNote;
      if (ahead > 0) run.line.text = sentence(scene, moved, side ?? "you", who, ahead);
      return;
    }
    const ahead = note.what === "moved" ? 1 : 0;
    const line = { key, side, text: sentence(scene, note, side ?? "you", who, ahead) };
    lines.push(line);
    run = step ? { who: note.who, ahead, line } : null;
  });
  return lines;
}

/** The last thing that happened, or nothing at the start. A new round is not an event. */
export function happened(scene: Scene): LogLine | null {
  return logLines(scene).findLast(({ side }) => side !== null) ?? null;
}

/** Damage from all the weapons that fired together, for the map and the running totals. */
export function lossFrom(scene: Scene, shot: NonNullable<ReturnType<typeof volleyAt>>): string {
  const { at, hull, rig, hands } = shot;
  if (rig > 0) return FLASH[worksIn(scene, at)](percent(rig));
  const crew = hands > 0 ? FLASH.hands(hands) : "";
  if (hull === 0) return crew;
  const holes = FLASH.hull(percent(hull));
  return crew ? FLASH.both(holes, crew) : holes;
}

/** A word or two to show over a ship as something happens to it. */
export function flashOf(
  scene: Scene,
  note: SceneNote | undefined,
): { over: number; text: string } | null {
  switch (note?.what) {
    case "fired": {
      const shot = volleyAt(scene.log.at(-1) === note ? scene.log : [note]);
      if (!shot) return null;
      const text = shot.hits === 0 ? FLASH.missed : lossFrom(scene, shot) || FLASH.hit;
      return { over: shot.at, text };
    }
    case "braced":
      return { over: note.who, text: FLASH.braced };
    case "mended":
      return { over: note.who, text: FLASH.mended(note.by) };
    case "boarded":
      return { over: note.at, text: note.won ? FLASH.taken : FLASH.thrown };
    case "struck":
      return { over: note.who, text: FLASH.struck };
    case "sank":
      return { over: note.who, text: FLASH.sank };
    case "lost":
      // Only the player's people have names that anybody has told us.
      return { over: 0, text: listed(note.names) };
    default:
      return null;
  }
}
