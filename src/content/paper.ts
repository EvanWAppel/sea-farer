/**
 * What menus, cards and the HUD are written on (T-L03): paper that has been at sea. All *start values*,
 * for Evan's eye. Distances are in pixels of the page, on a card; a page of a menu has them larger.
 */
export const SHEET = {
  /** Clean paper. The page's styles have the same in `--sheet`. */
  clean: "#faf3e4",
  /**
   * What a stain is made of, and the darkest that paper gets anywhere words can be. No channel of
   * it is over the clean paper's, so stains laid over stains only come nearer to it, and never pass it.
   */
  stain: "#f9eac5",
  /** Burnt, from the torn edge inward. No words go there. */
  char: "#3b281b",
  brown: "#7d5834",
  toast: "#c9a068",
} as const;

export const SINGE = {
  /** Different edges there are for cards, and for what is as big as a page. */
  kinds: { card: 4, page: 2 },
  /** How long a side goes on before it repeats, and how much of a sheet its edge takes up. */
  side: 240,
  band: 28,
  /** How far apart the points along it are. Goes into everything above and `corner`. */
  step: 2,
  /** How far in from the outside it may be dark. The styles keep words out of there. */
  dark: 9,
  /** How far along each side a corner is worn round. */
  corner: 6,
  /** Torn off everywhere, more where it is ragged, and more again where a piece has gone. */
  torn: { least: 0.8, ragged: 1.5, bite: 3 },
  /** How far in it is burnt, from where it was lucky to where it wasn't. */
  burnt: [1.6, 7],
  /**
   * From the furthest in to the edge itself: the colour, how strong, and how much of the way in it
   * goes. Each is laid over the ones before it. The last is only there where it burnt well.
   */
  layers: [
    ["toast", 0.3, 1.15],
    ["toast", 0.45, 0.85],
    ["brown", 0.4, 0.58],
    ["brown", 0.6, 0.36],
    ["char", 0.75, 0.17],
  ],
  /** Where the damp got to, between these, and how strong it is there and on the way. */
  damp: { line: [12, 25], at: 0.8, before: 0.4 },
} as const;

export const STAINS = {
  /** How many brown specks there are in a patch of foxing, and how big, in hundredths of it. */
  specks: 70,
  speck: [0.3, 1.5],
  /** Uneven patches on the clean paper, how big, and how strong, in a square of it this far across. */
  mottle: { across: 480, patches: 26, big: [40, 130], strong: 0.5 },
} as const;
