/** The places games are kept in, on the title page and in the menu. Drafts, for Evan's edit. */

const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

export const PLACE = {
  title: "Your games",
  name: (place: number) => `Place ${place}`,
  /** In the menu at sea. */
  of: (place: number, all: number) => `Kept in place ${place} of ${all}`,
  empty: "Empty",
  beforeRedraw: "This save is from before the disc was redrawn, so you need to start a new game.",
  allEmpty: (all: number) => `There is room here for ${all} games. There are none yet.`,

  day: (day: number) => `Day ${day}`,
  held: (regions: number, islands: number) =>
    islands === 0
      ? "no islands held yet"
      : `${count(regions, "region", "regions")} and ${count(islands, "island", "islands")} held`,
  /** Which planet it is on. Nearly every game is on the same one, so it isn't what tells them apart. */
  on: (planet: string) => `on ${planet}`,
  settled: "The machine is settled.",
  played: (when: string) => `Last played ${when}.`,
  playedOnce: "When it was last played isn't known.",
  bad: (why: string) =>
    `${why} It stays here until you delete it. You can save it to a file just as it is.`,

  play: "Play",
  more: "More",
  copy: (to: number) => `Copy to place ${to}`,
  copyNowhere: "No empty place to copy to",
  export: "Save to a file",
  replace: "Replace with a save file",
  delete: "Delete",

  /** A game, wherever one has to be told from another: by its player or ship, day and planet. */
  game: ({
    player,
    called,
    day,
    planet,
  }: {
    player?: string;
    called: string;
    day: number;
    planet: string;
  }) => `“${player ?? called}”, day ${day}, on ${planet}`,
  /** and whatever is in a place, when it won't open. */
  whatever: (place: number) => `what is in place ${place}`,
  deleteAsk: (what: string) =>
    `Delete ${what}? There is no getting it back, unless you have it in a file.`,
  deleteYes: "Delete it",
  replaceAsk: (old: string, by: string) =>
    `Replace ${old} with ${by}? There is no getting the old one back, unless you have it in a file.`,
  replaceYes: "Replace it",
  keep: "Keep it",

  copied: (from: number, to: number) => `Place ${from} is copied to place ${to}.`,
  deleted: (place: number) => `Place ${place} is empty now.`,
  /** Another tab got there first. */
  changed: "That place has changed in another tab. This is what is there now.",
  noRoom:
    "There is no room left in this browser for another copy. Deleting a game makes room. Save it to a file first if you might want it.",

  /** Where a new one goes. */
  goesIn: (place: number) => `A new game goes in place ${place}.`,
  full: (all: number) =>
    `All ${all} places are taken. To begin another game, delete one of these first, under “More”. Save it to a file if you might want it again.`,
  fullOpen: "To open a save file, choose a game for it to replace, under “More”.",
} as const;
