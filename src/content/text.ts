/** Everything the game says. Drafted by Claude for Evan's edit (T-208). */

export const TITLE = {
  name: "Sea Farer",
  tagline: "The planet is flat, the sea is leaving, and all of it could be yours.",
  resume: "Continue",
  start: "New planet",
  seed: "Planet name",
  seedHint: "The same name always makes the same planet.",
  replace: "This replaces your saved game.",
  replaceYes: "Replace it",
  replaceNo: "Keep it",
  open: "Open a save file",
  noStorage: "Your browser is blocking storage, so games can only be saved to a file.",
} as const;

export const SEED_WORDS = {
  first: ["Brim", "Tilt", "Saucer", "Ladle", "Trivet", "Gasket", "Colander", "Plughole"],
  last: ["Major", "Minor", "Secundus", "Regardless", "Pending", "Again", "Proper", "Adjacent"],
} as const;

export const HUD = {
  day: "Day",
  knots: "knots",
  sails: ["Sails furled", "Half sail", "Full sail"],
  anchored: "At anchor",
  aground: "Against the rocks",
  pause: "Pause",
  menu: "Menu",
  map: "Chart",
  closeMap: "Close chart",
  resume: "Back to sea",
  save: "Save to a file",
  quit: "Save and leave",
  abandon: "Leave without saving",
  wind: "Wind",
  heading: "Heading",
} as const;

export const KEYS: readonly (readonly [string, string])[] = [
  ["W / S", "More or less sail"],
  ["A / D", "Steer"],
  ["E", "Anchor"],
  ["Space", "Pause"],
  ["1 2 3", "Speed"],
  ["M", "Whole chart"],
  ["+ / −", "Zoom"],
  ["Esc", "Menu"],
];

export const NOTICE = {
  aground: (island: string) => `You have found ${island}, mostly with the front of the boat.`,
  anchorDragged:
    "The anchor finds nothing willing to be held on to. The current is too strong here.",
  entered: (region: string) => `Now entering ${region}.`,
  lost:
    "You go over the edge. The view is remarkable. Some time later you wash up at home, in a " +
    "different boat, and nobody wants to discuss it.",
  saveFailed: "Your browser refused to save the game. Use “Save to a file” in the menu.",
  savedElsewhere: "This game has moved on in another tab, so this one has stopped saving.",
} as const;
