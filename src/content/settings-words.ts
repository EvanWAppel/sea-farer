/** The page of settings. Drafts, for Evan's edit. */
export const SETTINGS = {
  title: "Settings",
  /** What they apply to. */
  about: "These are kept in this browser, and are the same for every game in it.",
  close: "Done",
  lessons: {
    title: "Being told things",
    on: "Tell me how things work as they come up",
  },
  sound: {
    title: "Sound",
    sounds: "The sea, and what happens on it",
    music: "Music",
    percent: (n: number) => `${n}%`,
    muted: "No sound at all (J)",
    /** The key that does the same from anywhere, and what is shown when it has. */
    key: ["J", "Sound off, or on again"],
    isOff: "Sound off",
    isOn: "Sound on",
    /** With both volumes at nothing, there is nothing to turn back on. */
    isLow: "Sound on, but both volumes are at 0%",
  },
} as const;
