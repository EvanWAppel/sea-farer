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
}

const KEY = "sea-farer:settings";

const isVolume = (v: unknown): boolean => typeof v === "number" && v >= 0 && v <= 100;

/** For each setting, what it is until somebody changes it, and whether a value makes any sense for it. */
const KNOWN: { [K in keyof Settings]: { usual: Settings[K]; allows: (v: unknown) => boolean } } = {
  lessons: { usual: true, allows: (v) => typeof v === "boolean" },
  sounds: { usual: 70, allows: isVolume },
  music: { usual: 50, allows: isVolume },
  muted: { usual: false, allows: (v) => typeof v === "boolean" },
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

/** Be told of every change. Returns how to stop. */
export function onChange(tell: () => void): () => void {
  listeners.add(tell);
  return () => listeners.delete(tell);
}
