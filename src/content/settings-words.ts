/** What each key does, by where it is to begin with. The ones that nobody can move aren't here. */
export const ACTIONS = {
  sea: {
    KeyW: "More sail",
    KeyS: "Less sail",
    KeyA: "Steer left",
    KeyD: "Steer right",
    KeyE: "Anchor, and get to work",
    KeyG: "Stop or start work",
    KeyF: "Go ashore, and leave again",
    KeyC: "Claim the island alongside",
    KeyH: "Hail a boat alongside",
    KeyB: "Feed whatever is alongside",
    KeyU: "See about the island in the middle",
    KeyP: "Patch the hull",
    KeyT: "Your islands",
    KeyO: "The other powers",
    KeyK: "Your captains",
    KeyY: "Say yes to an envoy or an offer",
    KeyN: "Say no, or later",
    KeyV: "Show where raiders are headed",
    KeyM: "Whole chart",
    Equal: "Zoom in",
    Minus: "Zoom out",
    Digit1: "Usual speed. The first choice on a card",
    Digit2: "Twice the speed. The second choice",
    Digit3: "Four times the speed. The third choice",
    Digit4: "The fourth choice on a card",
  },
  fight: {
    KeyQ: "Turn left",
    KeyW: "Go ahead",
    KeyE: "Turn right",
    KeyZ: "Pick the muskets",
    KeyX: "Pick the guns",
    KeyC: "Pick the chaser",
    Digit1: "Fire at the sails",
    Digit2: "Fire at the crew or hull",
    Digit3: "Board them",
    Digit4: "Brace",
    Digit5: "Mend the sails",
    Digit6: "Mend the hull",
    Digit7: "Run for it",
    KeyT: "Aim at the next of them",
    Digit8: "Leave a captain to it, this turn",
    Digit9: "Leave a captain to it for the whole fight",
    Digit0: "Work on the machine",
  },
} as const satisfies Record<"sea" | "fight", Record<string, string>>;
export type SeaKey = keyof typeof ACTIONS.sea;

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
      "Choose what to move, then press the key you want for it. Whatever was on that key changes places with it. Escape, Enter, Space, Tab and the arrows stay as they are.",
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
