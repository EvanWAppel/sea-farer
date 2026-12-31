import { seedRng } from "../sim/rng";
import { BeforeRedrawError, parseSave, SaveError } from "../sim/save";
import {
  ALL_PLACES,
  named,
  type Original,
  type Slot,
  type Store,
  slots,
  TEST_PLACE,
} from "./slots";

export { previousGames } from "./slots";

/** A redraw refusal is final. Remember only the revision, never a second copy of the save. */
function readOriginal(storage: Store, { slot, text }: Original, beforeRedraw: Slot[]) {
  try {
    return parseSave(text, slot === TEST_PLACE);
  } catch (error) {
    if (!(error instanceof BeforeRedrawError)) throw error;
    const key = `sea-farer:before-redraw:${slot}`;
    const revision = `${text.length}:${seedRng(text).s}`;
    if (storage.getItem(key) !== revision) {
      storage.setItem(key, revision);
      beforeRedraw.push(slot);
    }
    return null;
  }
}

/** Bring old dev saves across once. Keep the originals for recovery and never replace a game. */
export function mergeGames(storage: Store, originals: Original[], beforeRedraw?: Slot[]): Slot[] {
  const pending: Slot[] = [];
  for (const original of originals) {
    const { slot, text } = original;
    if (!slots.includes(slot) || typeof text !== "string") throw Error("Unexpected save slot");
    try {
      const game = readOriginal(storage, original, beforeRedraw ?? pending);
      if (!game) continue;
      const marker = `sea-farer:imported:${slot}`;
      const revision = JSON.stringify([game.seed, game.tick, game.called, JSON.parse(text).played]);
      if (storage.getItem(marker) === revision) continue;
      const candidates: Slot[] =
        slot === TEST_PLACE ? [slot] : [slot, ...ALL_PLACES.filter((p) => p !== slot)];
      const read = (s: Slot) => storage.getItem(named("save", s));
      if (!candidates.some((s) => read(s) === text)) {
        const free = candidates.find((s) => read(s) === null);
        if (free === undefined) {
          pending.push(slot);
          continue;
        }
        storage.setItem(named("save", free), text);
      }
      storage.setItem(marker, revision);
    } catch (error) {
      if (!(error instanceof SaveError || error instanceof DOMException)) throw error;
      console.warn("Original retained in dev storage", slot, error);
      pending.push(slot);
    }
  }
  return pending;
}

/** An older library reports all refusals together. Only recheck the originals it refused. */
export function legacyResult(storage: Store, sent: Original[], refused: Slot[]) {
  const beforeRedraw: Slot[] = [];
  const pending = refused.filter((slot) => {
    const original = sent.find((g) => g.slot === slot);
    if (!original) return true;
    try {
      return readOriginal(storage, original, beforeRedraw) !== null;
    } catch (error) {
      if (!(error instanceof SaveError || error instanceof DOMException)) throw error;
      console.warn("Original retained in dev storage", slot, error);
      return true;
    }
  });
  return { pending, beforeRedraw };
}
