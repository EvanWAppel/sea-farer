/**
 * The page about the player's own level: what it has brought, and what is still to be picked (M12,
 * T-1206). Drafted by Claude for Evan's edit. Labels and warnings, so plain; the remarks on each perk
 * are the crew's, and are with the perks (D-066).
 */
export const RECORD = {
  title: "Your record",
  close: "Back to sea",
  /** The page itself, for whoever can't see it. */
  about: "Your level, and what it brings",
  /** On the HUD, on the card about a new level, and over the choices themselves. */
  waiting: (n: number) => `${n} ${n === 1 ? "choice" : "choices"} waiting`,
  /** On the card about a new level. */
  brings:
    "You can also choose one of two things to keep. The choice can wait for as long as you like.",
  open: "See your record",
  level: (level: number) => `Level ${level}`,
  /** Beside every pair, before anything is pressed. */
  forGood: "Whichever you choose is for good, and you give up the other.",
  choose: "Choose",
  /** On the same button, once it has been pressed. */
  sure: "Choose for good",
  /** A button in full, for whoever can't see what it is under. */
  button: (does: string, name: string) => `${does}: ${name}`,
  /** Said when a button has been pressed once. */
  again: (name: string, other: string) =>
    `${name}: press it again to choose it for good. That gives up the other one: ${other}.`,
  /** And when it has been pressed twice. */
  done: (name: string) => `${name} is yours, for good.`,
  next: (level: number) => `What level ${level} opens`,
  last: "The last level",
  top: "There is no level after this one. You have everything a level can open.",
  kinds: {
    captains: "Captains",
    islands: "Islands",
    room: "On a queue",
    choice: "A choice",
  },
  captains: (n: number) => `Room for ${n}`,
  islands: (n: number) => `${n} held comfortably`,
  room: (spaces: number) => `Room for ${spaces} spaces`,
  choice: (one: string, other: string) => `${one} or ${other}`,
  held: "Islands",
  chosen: "Chosen",
  noneChosen: "Nothing yet. The first choice comes at level 2.",
} as const;
