import { FLASH, FOUGHT } from "../content/fight-words";
import type { BattleNote, Side } from "../sim/state";
import { type Scene, sideOf } from "./replay";

export interface LogLine {
  /** Which note it began with: steady, so the page can tell an old line from a new one. */
  key: number;
  side: Side | null;
  text: string;
}

const percent = (n: number) => Math.max(1, Math.round(n));

function sentence(note: BattleNote, side: Side, who: string, run: number): string {
  const you = side === "you";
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
      const { hits, shots, lost, aim } = note;
      if (hits === 0) return you ? FOUGHT.missed.you(shots) : FOUGHT.missed.them(who, shots);
      if (aim === "rig" && lost === 0) return you ? FOUGHT.bare.you(hits) : FOUGHT.bare.them(who);
      if (aim === "rig")
        return you
          ? FOUGHT.sails.you(hits, shots, percent(lost))
          : FOUGHT.sails.them(who, hits, shots, percent(lost));
      if (aim === "hull") {
        const { felled = 0 } = note;
        const worse = you
          ? FOUGHT.hull.you(hits, shots, percent(lost))
          : FOUGHT.hull.them(who, hits, shots, percent(lost));
        return felled > 0 ? worse + FOUGHT.splinters[you ? "you" : "them"](felled) : worse;
      }
      if (lost === 0) return you ? FOUGHT.grazed.you(hits) : FOUGHT.grazed.them(who, hits);
      return you ? FOUGHT.felled.you(lost) : FOUGHT.felled.them(who, lost);
    }
    case "braced":
      return you ? FOUGHT.braced.you() : FOUGHT.braced.them(who);
    case "mended": {
      const words = FOUGHT.mended[note.part];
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
  }
}

/**
 * The fight so far in sentences. Steps one after another by the same ship are one sentence, and a
 * turn on the way somewhere isn't worth its own.
 */
export function logLines(scene: Scene): LogLine[] {
  const lines: LogLine[] = [];
  /** The ship whose steps are being counted, how many it has gone ahead, and its line. */
  let run: { who: number; ahead: number; line: LogLine } | null = null;
  scene.log.forEach((note, key) => {
    const side = note.what === "round" ? null : sideOf(scene, note.who);
    const who = note.what === "round" ? "" : (scene.fighters[note.who]?.name ?? "");
    const step = note.what === "moved" || note.what === "turned";
    if (step && run?.who === note.who) {
      if (note.what === "moved") run.ahead++;
      const { ahead } = run;
      const moved = { ...note, what: "moved" } as BattleNote;
      if (ahead > 0) run.line.text = sentence(moved, side ?? "you", who, ahead);
      return;
    }
    const ahead = note.what === "moved" ? 1 : 0;
    const line = { key, side, text: sentence(note, side ?? "you", who, ahead) };
    lines.push(line);
    run = step ? { who: note.who, ahead, line } : null;
  });
  return lines;
}

/** The last thing that happened, or nothing at the start. A new round is not an event. */
export function happened(scene: Scene): LogLine | null {
  return logLines(scene).findLast(({ side }) => side !== null) ?? null;
}

/** A word or two to show over a ship as something happens to it. */
export function flashOf(note: BattleNote | undefined): { over: number; text: string } | null {
  switch (note?.what) {
    case "fired": {
      const { at: over, lost, hits, aim } = note;
      if (hits === 0) return { over, text: FLASH.missed };
      if (lost === 0) return { over, text: FLASH.hit };
      if (aim === "crew") return { over, text: FLASH.hands(lost) };
      return { over, text: FLASH[aim === "rig" ? "sails" : "hull"](percent(lost)) };
    }
    case "braced":
      return { over: note.who, text: FLASH.braced };
    case "mended":
      return { over: note.who, text: FLASH.mended(note.by) };
    case "boarded":
      return { over: note.at, text: note.won ? FLASH.taken : FLASH.thrown };
    case "struck":
      return { over: note.who, text: FLASH.struck };
    default:
      return null;
  }
}
