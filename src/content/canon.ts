/**
 * The disc's own writers, songs and sayings (PRD §12, D-066, T-V04).
 *
 * When the crew's voice reaches for a poet or a song, it reaches for one of these, so the same names
 * come round again. Nobody here is from our world, and nothing is quoted from it. A line said to be
 * theirs is made up too: add it under `lines` so it is said the same way twice.
 * Working names, drafted by Claude for Evan's edit.
 */
export interface Source {
  name: string;
  /** Who or what, as the crew would put it. */
  what: string;
  works: readonly string[];
  /** Things they are held to have said. */
  lines: readonly string[];
}

export const CANON = {
  ebberwick: {
    name: "Tull Ebberwick",
    what: "Poet of the inner sea. Drowned, which the crew counts as a review.",
    works: ["Soundings", "A Short Book of Long Water"],
    lines: ["A wreck is a house the sea got tired of renting."],
  },
  pell: {
    name: "Mother Pell",
    what: "Wrote the almanac every boat carries and nobody has read past the weather.",
    works: ["Mother Pell's Almanac"],
    lines: [
      "Red sky at night, somebody's fault.",
      "Never trust an island that's glad to see you.",
      "News keeps like fish.",
    ],
  },
  vennHask: {
    name: "Orla Venn-Hask",
    what: "Rim philosopher who argued the edge was a rumour, then went to check.",
    works: ["The Edge Considered as a Rumour"],
    lines: ["Everything is going somewhere. Ask it where and it speeds up."],
  },
  draycott: {
    name: "Captain Issa Draycott-Mull",
    what: "Wrote her memoirs out of spite. Every captain has a copy and denies it.",
    works: ["Forty Years Afloat and Not One of Them Good"],
    lines: [
      "A crew will forgive you anything but being right.",
      "A frigate is an argument with sails on.",
    ],
  },
  quoit: {
    name: "Brother Anselm Quoit",
    what: "Attendant who took the machine's minutes for forty volumes. Officials quote him. Sailors use him to prop doors.",
    works: ["Minutes of the Machine"],
    lines: ["The machine was asked. The machine continued."],
  },
  faye: {
    name: "Dunmore Faye",
    what: "Wrote plays for harbour taverns. Everybody knows the dirty parts by heart.",
    works: ["The Harbourmaster's Wife", "Two Bells and a Bucket"],
    lines: ["I've had worse, and I married it."],
  },
  hymnal: {
    name: "The Wet Hymnal",
    what: "The songbook. Half work songs, half grudges set to music.",
    works: ["Haul Away the Harbourmaster", "The Bosun's Other Leg", "Home Is a Hole in the Water"],
    lines: [],
  },
} as const satisfies Record<string, Source>;

export type SourceId = keyof typeof CANON;
