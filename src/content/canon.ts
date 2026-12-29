/**
 * The disc's own writers, songs and sayings (PRD §12, D-066, T-V04).
 *
 * When the crew's voice reaches for a poet or a song, it reaches for one of these, so the same names
 * come round again. Nobody here is from our world, and nothing is quoted from it. A line said to be
 * theirs is made up too: add it under `lines` so it is said the same way twice.
 *
 * Ideas collect in `QUOTES.md` first, and come here once Evan has reviewed them. `by` records who
 * wrote the words, so Evan's can guide the rest. It is never shown to the player. Sources stay murky
 * on purpose: don't explain what an entry doesn't.
 */
export type Writer = "evan" | "claude";

export interface Line {
  says: string;
  by: Writer;
  /** The work it is from, where anybody knows. */
  work?: string;
}

export interface Source {
  name: string;
  /** Who or what, as the crew would put it. */
  what: string;
  /** Who wrote `what`. */
  by: Writer;
  works: readonly string[];
  /** Things they are held to have said. */
  lines: readonly Line[];
}

export const CANON = {
  falswand: {
    name: "Bo Falswand",
    what: "A syphilitic monk from a rim-side abbey. Had a penchant for fucking chickens, but never quite figured out how to complete the deed. With or without consent.",
    by: "evan",
    works: ["The Epic of Chortlesnard"],
    lines: [
      {
        says: "The sea knows love, pride, experience, ambition, friendship, and knowledge, but it swallows them all the same. Before the awe of the rim, they are a handful of scales in a school of minnows.",
        by: "evan",
        work: "The Epic of Chortlesnard",
      },
    ],
  },
  ebberwick: {
    name: "Tull Ebberwick",
    what: "Poet of the inner sea. Drowned, which the crew counts as a review.",
    by: "claude",
    works: ["Soundings", "A Short Book of Long Water"],
    lines: [{ says: "A wreck is a house the sea got tired of renting.", by: "claude" }],
  },
  pell: {
    name: "Mother Pell",
    what: "Wrote the almanac every boat carries and nobody has read past the weather.",
    by: "claude",
    works: ["Mother Pell's Almanac"],
    lines: [
      { says: "Red sky at night, somebody's fault.", by: "claude" },
      { says: "Never trust an island that's glad to see you.", by: "claude" },
      { says: "News keeps like fish.", by: "claude" },
    ],
  },
  vennHask: {
    name: "Orla Venn-Hask",
    what: "Rim philosopher who argued the edge was a rumour, then went to check.",
    by: "claude",
    works: ["The Edge Considered as a Rumour"],
    lines: [
      { says: "Everything is going somewhere. Ask it where and it speeds up.", by: "claude" },
    ],
  },
  draycott: {
    name: "Captain Issa Draycott-Mull",
    what: "Wrote her memoirs out of spite. Every captain has a copy and denies it.",
    by: "claude",
    works: ["Forty Years Afloat and Not One of Them Good"],
    lines: [
      { says: "A crew will forgive you anything but being right.", by: "claude" },
      { says: "A frigate is an argument with sails on.", by: "claude" },
    ],
  },
  quoit: {
    name: "Brother Anselm Quoit",
    what: "Attendant who took the machine's minutes for forty volumes. Officials quote him. Sailors use him to prop doors.",
    by: "claude",
    works: ["Minutes of the Machine"],
    lines: [{ says: "The machine was asked. The machine continued.", by: "claude" }],
  },
  faye: {
    name: "Dunmore Faye",
    what: "Wrote plays for harbour taverns. Everybody knows the dirty parts by heart.",
    by: "claude",
    works: ["The Harbourmaster's Wife", "Two Bells and a Bucket"],
    lines: [{ says: "I've had worse, and I married it.", by: "claude" }],
  },
  hymnal: {
    name: "The Wet Hymnal",
    what: "The songbook. Half work songs, half grudges set to music.",
    by: "claude",
    works: ["Haul Away the Harbourmaster", "The Bosun's Other Leg", "Home Is a Hole in the Water"],
    lines: [],
  },
} as const satisfies Record<string, Source>;

export type SourceId = keyof typeof CANON;
