import type { Good } from "./goods";

/**
 * Places to work, and what the crew makes of them as you outstay your welcome.
 * The first sample of the crew's voice (D-066, T-V02): drafted by Claude for Evan to react to.
 * Names stay plain until Evan settles who names things.
 */
export interface SiteWords {
  good: Good;
  name: string;
  /** Shown while nothing is wrong yet. */
  quiet: string;
  /** It has noticed you: better finds from here on. */
  noticed: string;
  /** Last warning: anything after this may cost you. */
  uneasy: string;
  /** Shut, after a strange trade. */
  closed: string;
}

export const SITE_KINDS = {
  timber: {
    good: "timber",
    name: "Stand of timber",
    quiet: "Trees. Just trees, doing jack shit.",
    noticed: "The trees have quit moving. There's still wind. Nobody likes that.",
    uneasy: "The stumps are warm, and one has your initials on it. Fuck this wood.",
    closed: "The wood's closed. Some asshole rolled up the path and took it home.",
  },
  fibre: {
    good: "fibre",
    name: "Reed beds",
    quiet: "Reeds, standing around like they're owed money.",
    noticed: "Every reed is leaning toward the boat. Nosy little shits.",
    uneasy: "The reeds are humming the song people play at funerals. Time to go.",
    closed: "The reeds went back under. They'll be up when they feel like it.",
  },
  ore: {
    good: "ore",
    name: "Ore face",
    quiet: "A hill with its guts showing.",
    noticed: "The hill knows you're here. It's being quiet about it, which is worse.",
    uneasy:
      "The hill has started counting down, the patient son of a bitch. Be gone before it gets to one.",
    closed: "The hill is lying down. Leave it the fuck alone.",
  },
  garden: {
    good: "provisions",
    name: "Kept garden",
    quiet: "Rows of vegetables, all freshly watered by nobody at all.",
    noticed: "Somebody's laid a table for you. There isn't anybody here.",
    uneasy:
      "There's a place laid for each of you, and one more. Nobody wants to stay and meet one more.",
    closed: "The gate's shut. There was never a gate. Don't think about it.",
  },
  fish: {
    good: "provisions",
    name: "Shoal",
    quiet: "Fish, getting on with it.",
    noticed: "The fish are taking turns to get caught. Fish don't do that.",
    uneasy: "The fish have formed a line and, shit, you're in it. Go before it's your turn.",
    closed: "The shoal has knocked off for the day.",
  },
  wreck: {
    good: "salvage",
    name: "Wreck",
    quiet:
      "A ship that's finished. Ebberwick called a wreck a house the sea got tired of renting. Ebberwick drowned.",
    noticed: "There's a light on below decks. Nobody is going down to check.",
    uneasy: "The wreck wants to know which of you is the new captain. Hell no. We're leaving.",
    closed: "The wreck sailed. It left a note saying when it'll be back, the smug bastard.",
  },
  glow: {
    good: "glow",
    name: "Lit water",
    quiet: "Something down there is switched on.",
    noticed: "The light is following the boat around like a bad smell.",
    uneasy:
      "The light is now the exact shape of the boat. It's trying you on. Let's go before it fits.",
    closed: "It's dark here now. On purpose. You can tell.",
  },
  coal: {
    good: "coal",
    name: "Coal seam",
    quiet: "A black stripe down a cliff. It has never once offered to help.",
    noticed: "The seam's warm. Nobody lit it. Nobody'd fucking dare.",
    uneasy: "Smoke's coming out of the cliff, in letters. Don't wait for the end of the word.",
    closed: "The seam has gone back into the cliff and drawn it shut.",
  },
  bitumen: {
    good: "bitumen",
    name: "Bitumen pit",
    quiet: "Black stuff under the ashes. It comes up in great sticky slabs, and so do your boots.",
    noticed: "We've pulled a sandal out of it. The little buckle's still done up.",
    uneasy:
      "Something down there’s got the other end of the fucking shovel. Let it keep the shovel.",
    closed: "The pit’s sealed over. The shovel’s still in it.",
  },
  oil: {
    good: "oil",
    name: "Oil seep",
    quiet: "It comes up out of the ground by itself, and looks sorry it did.",
    noticed: "The seep's quit bubbling. You can hear the bastard listening.",
    uneasy: "Your reflection in it is a second late, and catching up. Go. Shit, go.",
    closed: "It's all drained off down a hole that wasn't there before, and isn't now.",
  },
} as const satisfies Record<string, SiteWords>;

export type SiteKind = keyof typeof SITE_KINDS;
export const SITE_KIND_IDS = Object.keys(SITE_KINDS) as SiteKind[];
