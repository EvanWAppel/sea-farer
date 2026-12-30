import { parseSave, SaveError } from "../sim/save";
import { ALL_PLACES, named, type Slot, TEST_PLACE } from "./storage";

type Store = Pick<Storage, "getItem" | "setItem">;
type Original = { slot: Slot; text: string };
const slots: Slot[] = [...ALL_PLACES, TEST_PLACE];

/** Only game slots cross the boundary, never settings, owner tokens or unrelated browser data. */
export function previousGames(storage: Store): Original[] {
  return slots.flatMap((slot) => {
    const text = storage.getItem(named("save", slot));
    return text === null ? [] : [{ slot, text }];
  });
}

/** Bring old dev saves across once. Keep the originals for recovery and never replace a game. */
export function mergeGames(storage: Store, originals: Original[]): Slot[] {
  const pending: Slot[] = [];
  for (const { slot, text } of originals) {
    if (!slots.includes(slot) || typeof text !== "string") throw Error("Unexpected save slot");
    const trial = slot === TEST_PLACE;
    try {
      const game = parseSave(text, trial);
      const marker = `sea-farer:imported:${slot}`;
      const revision = JSON.stringify([game.seed, game.tick, game.called, JSON.parse(text).played]);
      if (storage.getItem(marker) === revision) continue;
      const candidates: Slot[] = trial ? [slot] : [slot, ...ALL_PLACES.filter((p) => p !== slot)];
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
