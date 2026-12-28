import { isMoved, type MovedKeys, NONE_MOVED } from "./keys";

/** How large the words are, in percent of what the browser is set to. */
export const TEXT_SIZES = [100, 125, 150, 200] as const;
/** "system" is whatever the computer has been told about motion. */
export const MOTIONS = ["system", "less", "all"] as const;
export const PALETTE_IDS = ["usual", "clear"] as const;
const oneOf =
  (list: readonly unknown[]) =>
  (v: unknown): boolean =>
    list.includes(v);

/**
 * What the player has chosen about the page rather than the game: kept in the browser beside the
 * saves, the same for all of them, and never in a save.
 */
export interface Settings {
  /** Whether a new player is told how things work as they come up. */
  lessons: boolean;
  /** How loud the sea and what happens on it are, and the music, from 0 to 100. */
  sounds: number;
  music: number;
  /** Whether all of it is off, whatever the volumes say. */
  muted: boolean;
  text: (typeof TEXT_SIZES)[number];
  motion: (typeof MOTIONS)[number];
  palette: (typeof PALETTE_IDS)[number];
  /** Whether borders, bars and warnings have patterns that can't be overlooked. */
  strong: boolean;
  keys: MovedKeys;
}

const KEY = "sea-farer:settings";

const isVolume = (v: unknown): boolean => typeof v === "number" && v >= 0 && v <= 100;

/** For each setting, what it is until somebody changes it, and whether a value makes any sense for it. */
const KNOWN: { [K in keyof Settings]: { usual: Settings[K]; allows: (v: unknown) => boolean } } = {
  lessons: { usual: true, allows: (v) => typeof v === "boolean" },
  sounds: { usual: 70, allows: isVolume },
  music: { usual: 50, allows: isVolume },
  muted: { usual: false, allows: (v) => typeof v === "boolean" },
  text: { usual: 100, allows: oneOf(TEXT_SIZES) },
  motion: { usual: "system", allows: oneOf(MOTIONS) },
  palette: { usual: "usual", allows: oneOf(PALETTE_IDS) },
  strong: { usual: false, allows: (v) => typeof v === "boolean" },
  keys: { usual: NONE_MOVED, allows: isMoved },
};

/** Read settings from whatever was stored. What is missing or makes no sense is as usual again. */
export function readSettings(text: string | null): Settings {
  let stored: unknown = null;
  try {
    stored = JSON.parse(text ?? "null");
  } catch (error) {
    console.warn("the settings can't be read, so they are as usual", error);
  }
  const from = (typeof stored === "object" && stored !== null ? stored : {}) as Record<
    string,
    unknown
  >;
  const read = Object.entries(KNOWN).map(([name, { usual, allows }]) => [
    name,
    Object.hasOwn(from, name) && allows(from[name]) ? from[name] : usual,
  ]);
  return Object.fromEntries(read) as Settings;
}

let current: Settings | null = null;
const listeners = new Set<() => void>();

export function settings(): Settings {
  if (current) return current;
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch (error) {
    console.warn("storage is blocked, so the settings are as usual", error);
  }
  current = readSettings(text);
  return current;
}

/** Change some of them, here and now, and for the next time if the browser will keep them. */
export function change(some: Partial<Settings>): void {
  current = { ...settings(), ...some };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch (error) {
    console.warn("the settings can't be stored, and will last until the page is closed", error);
  }
  for (const tell of listeners) tell();
}

/** Keep up with what is changed in other tabs. Otherwise the next change here would undo it. */
export function followOthers(): void {
  window.addEventListener("storage", ({ key, newValue }) => {
    // Without a key, everything has been cleared.
    if (key !== KEY && key !== null) return;
    current = readSettings(newValue);
    for (const tell of listeners) tell();
  });
}

/** Be told of every change. Returns how to stop. */
export function onChange(tell: () => void): () => void {
  listeners.add(tell);
  return () => listeners.delete(tell);
}
