/** In reading order, including the tenth answer at the plinth. */
export const ANSWER_KEYS = "1234567890";

/** What each key does, by where it is to begin with. The ones that nobody can move aren't here. */
export const ACTIONS = {
  sea: {
    KeyW: "More sail, or engine",
    KeyS: "Less sail, or engine",
    KeyA: "Steer left",
    KeyD: "Steer right",
    KeyE: "Anchor, and get to work",
    KeyG: "Stop or start work",
    KeyF: "Go ashore, and leave again",
    KeyQ: "Store cargo and resupply",
    KeyC: "Claim the island alongside",
    KeyH: "Hail a boat alongside",
    KeyB: "Feed whatever is alongside",
    KeyU: "See about the island in the middle",
    KeyP: "Patch the hull",
    KeyX: "Wait out a storm, at anchor",
    KeyT: "Your islands",
    KeyO: "The other powers",
    KeyK: "Your captains",
    KeyI: "Your record",
    KeyY: "Say yes to an envoy or an offer",
    KeyN: "Say no, or later",
    KeyV: "Show where raiders are headed",
    KeyM: "Whole chart",
    Equal: "Zoom in",
    Minus: "Zoom out",
    KeyR: "Back to the ship, when looking elsewhere",
    Digit1: "Usual speed. The first answer",
    Digit2: "Twice the speed. The second choice",
    Digit3: "Four times the speed. The third choice",
    Digit4: "The fourth answer",
    KeyL: "Put away the tutorial card",
    KeyJ: "Sound off, or on again",
  },
  fight: {
    KeyQ: "Turn left",
    KeyW: "Go ahead",
    KeyE: "Turn right",
    KeyZ: "Aim at the sails or engine",
    KeyX: "Aim at the ship",
    KeyC: "Hold fire",
    Digit1: "Fire at the sails or engine",
    Digit2: "Fire at the ship",
    Digit3: "Board them",
    Digit4: "Brace",
    Digit5: "Mend the sails or engine",
    Digit6: "Mend the hull",
    Digit7: "Run for it",
    KeyT: "Aim at the next of them",
    Digit8: "Leave a captain to it, this turn",
    Digit9: "Leave a captain to it for the whole fight",
    Digit0: "Work on the machine or stop pursuit",
    KeyL: "Put away the tutorial card",
    KeyJ: "Sound off, or on again",
  },
} as const satisfies Record<"sea" | "fight", Record<string, string>>;
export type SeaKey = keyof typeof ACTIONS.sea;

/** The page of settings. Drafts, for Evan's edit. */
export const SETTINGS = {
  title: "Settings",
  /** What they apply to. */
  about: "The settings below are kept in this browser and apply to every game.",
  close: "Done",
  lessons: {
    title: "Being told things",
    on: "Show tutorial cards, which explain things as they come up",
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
  looks: {
    title: "Text, colours and motion",
    text: "Size of the text",
    percent: (n: number) => `${n}%`,
    motion: "Motion",
    motions: {
      system: "As this computer is set",
      less: "Less: only what is really moving",
      all: "All of it",
    },
    colours: "Colours",
    palettes: {
      usual: "The usual ones",
      clear: "Easier to tell apart",
    },
    strong: "Stronger patterns on borders, bars and warnings",
  },
  keys: {
    title: "Keys",
    about:
      "Choose what you want to move, then press the new key for it. If that key was doing something else, the two change places. Escape, Enter, Space, Tab and the arrows stay as they are.",
    sets: { sea: "At sea and ashore", fight: "In a fight" },
    /** The button for one, to somebody who hears it. */
    move: (does: string, key: string) => `${does}: ${key}`,
    waiting: "Press a key",
    asks: (does: string) => `Press the key for “${does}”. Escape leaves it as it was.`,
    moved: (does: string, key: string) => `“${does}” is on ${key} now.`,
    swapped: (does: string, key: string, other: string, at: string) =>
      `“${does}” is on ${key} now, and “${other}” is on ${at}.`,
    same: (does: string, key: string) => `“${does}” was on ${key} already.`,
    left: (does: string, key: string) => `“${does}” is still on ${key}.`,
    fixed: "That key always does the same, and can't be used. Press another, or Escape.",
    unfit: "That key can't be used. Press a letter, a digit or a sign, or Escape.",
    reset: {
      name: "Put every key back",
      about: "Every key goes back to where it was to begin with, at sea and in fights.",
      keep: "Leave them",
      sure: "Put them back",
      done: "Every key is where it was to begin with.",
    },
  },
} as const;
