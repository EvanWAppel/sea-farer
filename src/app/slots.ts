import { PLACES } from "../content/tuning";
/** One of the places the browser keeps a game in, counted from 1. */
export type Place = number;
export const ALL_PLACES: readonly Place[] = Array.from({ length: PLACES }, (_, i) => i + 1);

/**
 * Where the one test game is kept (D-080): apart from every place, so that trying something out
 * can't cost anybody a real game, and a real game is never saved over it.
 */
export const TEST_PLACE = "test";
/** Anywhere a game is kept: one of the places, or where the test game is. */
export type Slot = Place | typeof TEST_PLACE;

/**
 * The first place has the names from when there was only one, so nothing had to be moved, and a tab
 * still running that version of the page shares it properly: same game, same claim.
 */
export const named = (what: "save" | "owner", slot: Slot) =>
  slot === TEST_PLACE
    ? `sea-farer:test:${what}`
    : slot === 1
      ? `sea-farer:${what}`
      : `sea-farer:${what}:${slot}`;
export type Store = Pick<Storage, "getItem" | "setItem">;
export type Original = { slot: Slot; text: string };
export const slots: Slot[] = [...ALL_PLACES, TEST_PLACE];

/** Only game slots cross the boundary, never settings, owner tokens or unrelated browser data. */
export function previousGames(storage: Store): Original[] {
  return slots.flatMap((slot) => {
    const text = storage.getItem(named("save", slot));
    return text === null ? [] : [{ slot, text }];
  });
}
