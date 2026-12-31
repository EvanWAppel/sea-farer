/**
 * Who else is afloat. Words drafted by Claude for Evan's edit (T-311), in the crew's voice (D-066).
 * Patrols are officials, and are left as stiff as they were.
 */
import type { Gear, Good } from "./goods";
import type { HullId } from "./hulls";
import type { Band } from "./tuning";

/**
 * What a boat might be fitted with, in the order they went about it: whatever there was no slot for
 * was left ashore. Skiffs are left plain, so that the first hour is about muskets.
 */
export const OUTFITS = {
  nothing: { gear: [] },
  muskets: { gear: ["muskets"] },
  /** Unarmed, and full of somebody's furniture. */
  roomy: { gear: ["hold", "hold", "hold", "sails"], least: "cutter" },
  guns: { gear: ["muskets", "guns", "guns", "sails"], least: "cutter" },
  /** Guns and no muskets, for whoever would rather not meet you. */
  distant: { gear: ["guns", "guns", "guns", "guns", "guns", "lateen", "netting"], least: "cutter" },
  broadside: {
    gear: ["muskets", "guns", "guns", "guns", "guns", "guns", "strakes", "strakes", "storm"],
    least: "cutter",
  },
  boarders: { gear: ["muskets", "grapnels", "guns", "netting", "bunks"], least: "cutter" },
  hunter: { gear: ["muskets", "chaser", "guns", "sails", "copper"], least: "cutter" },
  stout: { gear: ["muskets", "guns", "strakes", "netting", "storm", "hold"], least: "cutter" },
  /** Three ways to patrol: behind plate, behind guns, and somewhere else by now. */
  plated: {
    gear: ["muskets", "guns", "guns", "strakes", "strakes", "netting", "storm", "bunks"],
    least: "cutter",
  },
  gunned: {
    gear: ["muskets", "guns", "guns", "guns", "guns", "guns", "chaser", "sails", "strakes"],
    least: "cutter",
  },
  /** Bolted on, some of it the right way up. */
  built: {
    gear: ["guns", "guns", "guns", "guns", "guns", "strakes", "strakes", "strakes"],
    least: "cutter",
  },
  swift: { gear: ["muskets", "grapnels", "sails", "lateen", "copper"], least: "cutter" },
} as const satisfies Record<string, { gear: readonly Gear[]; least?: HullId }>;
export type OutfitId = keyof typeof OUTFITS;

export interface BoatClass {
  name: string;
  about: string;
  /** Chance of each hull, by band. Only hulls the player could face at their level are used. */
  hulls: Record<Band, Partial<Record<HullId, number>>>;
  /** Coin it carries, for a skiff. Bigger hulls carry more. */
  coin: readonly [number, number];
  /** How likely each way of fitting it out is. */
  outfits: Partial<Record<OutfitId, number>>;
  /** Whether it hails the player to ask for money. */
  tolls: boolean;
  /** How full the hold is, from least to most, and how likely each good is to be in it, by band. */
  laden: readonly [number, number];
  cargo: Record<Band, Partial<Record<Good, number>>>;
  /** Set for what sails itself, next to a ship of its size with the same aboard. */
  built?: {
    /** How fast it gets about in a fight. */
    moves: number;
    /** Share of the damage to its hull that gets through. */
    hurt: number;
  };
}

export const BOATS = {
  trader: {
    name: "Trader",
    about: "Moves shit from where it is to where it isn't, at a markup.",
    hulls: {
      easy: { skiff: 3, cutter: 1 },
      middling: { skiff: 1, cutter: 2, sloop: 1, brig: 0.25, frigate: 0.05 },
      hard: { cutter: 2, sloop: 2, brig: 1.5, frigate: 0.5, leviathan: 0.03 },
    },
    coin: [15, 40],
    outfits: { nothing: 6.5, roomy: 3, muskets: 3.5, distant: 1, stout: 1 },
    tolls: false,
    laden: [0.3, 0.8],
    cargo: {
      easy: { timber: 3, fibre: 3, ore: 2, provisions: 3, planks: 2, canvas: 2, metal: 1 },
      middling: { ore: 2, provisions: 2, planks: 2, canvas: 2, metal: 2, salvage: 1, glow: 1 },
      hard: { provisions: 3, canvas: 1, metal: 2, salvage: 2, glow: 3 },
    },
  },
  pirate: {
    name: "Pirate",
    about: "Also a trader, in a sense they'll happily explain at gunpoint.",
    hulls: {
      easy: { skiff: 4, cutter: 1 },
      middling: { skiff: 2, cutter: 2, sloop: 1, brig: 0.1, frigate: 0.1 },
      hard: { cutter: 2, sloop: 2, brig: 0.5, frigate: 1, leviathan: 0.03 },
    },
    coin: [10, 30],
    outfits: { muskets: 4, guns: 2, broadside: 2, boarders: 2, hunter: 2 },
    tolls: true,
    laden: [0.1, 0.4],
    cargo: {
      easy: { provisions: 3, planks: 1, canvas: 2, metal: 1, salvage: 1 },
      middling: { provisions: 2, canvas: 1, metal: 2, salvage: 2, glow: 1 },
      hard: { provisions: 2, metal: 1, salvage: 2, glow: 3 },
    },
  },
  raider: {
    name: "Raider",
    about: "A pirate with an appointment.",
    hulls: {
      easy: { skiff: 4, cutter: 1 },
      middling: { skiff: 1, cutter: 2, sloop: 0.5 },
      hard: { cutter: 2, sloop: 2, brig: 0.3, frigate: 0.3 },
    },
    coin: [5, 20],
    outfits: { muskets: 3, guns: 2, boarders: 3, broadside: 1 },
    tolls: false,
    // They came to fill it.
    laden: [0, 0.2],
    cargo: {
      easy: { provisions: 2, canvas: 1 },
      middling: { provisions: 2, metal: 1, salvage: 1 },
      hard: { provisions: 2, salvage: 1, glow: 1 },
    },
  },
  militia: {
    name: "Militia",
    about:
      "Everybody on the island who could be found in time. They all have day jobs, and they're pissed.",
    hulls: {
      easy: { skiff: 1 },
      middling: { skiff: 1, cutter: 2, sloop: 0.5 },
      hard: { cutter: 2, sloop: 2, brig: 0.5 },
    },
    coin: [5, 15],
    outfits: { muskets: 4, guns: 2, stout: 2 },
    tolls: false,
    laden: [0, 0.2],
    cargo: {
      easy: { provisions: 3, timber: 1 },
      middling: { provisions: 3, planks: 1 },
      hard: { provisions: 3, metal: 1 },
    },
  },
  /** Each power has its own idea of one: see `patrols` in POWERS. */
  patrol: {
    name: "Patrol",
    about: "Making sure that the sea is still there, and still theirs.",
    hulls: {
      easy: { skiff: 2, cutter: 2 },
      middling: { skiff: 1, cutter: 2, sloop: 1 },
      hard: { cutter: 2, sloop: 2, brig: 0.5, frigate: 0.5 },
    },
    coin: [10, 25],
    outfits: { muskets: 2, guns: 2, stout: 2 },
    tolls: false,
    laden: [0.05, 0.25],
    cargo: {
      easy: { provisions: 3, canvas: 1 },
      middling: { provisions: 3, metal: 1 },
      hard: { provisions: 3, metal: 1, glow: 1 },
    },
  },
  /** They keep the machine, and are never seen anywhere else. */
  warden: {
    name: "Warden",
    about: "Made of what was left over from the machine. Nobody is aboard, and nobody has been.",
    hulls: {
      easy: { cutter: 1 },
      middling: { cutter: 2, sloop: 1, brig: 1 },
      hard: { cutter: 1, sloop: 1, brig: 2, frigate: 2, leviathan: 0.2 },
    },
    coin: [0, 0],
    outfits: { built: 1 },
    tolls: false,
    laden: [0, 0],
    cargo: { easy: { metal: 1 }, middling: { metal: 1 }, hard: { metal: 1 } },
    built: { moves: 0.6, hurt: 0.45 },
  },
} as const satisfies Record<string, BoatClass>;

export type BoatKind = keyof typeof BOATS;
/** Who turns up for a fight over an island, by what it is about. They are never seen otherwise. */
export const SENT = { raid: "raider", assault: "militia" } as const satisfies Record<
  string,
  BoatKind
>;
export const BOAT_KINDS = Object.keys(BOATS) as BoatKind[];

/** *Start values*, tuned by playtest and the bot. */
export const TRAFFIC = {
  /** Boats kept afloat around the player, by band. */
  boats: { hub: 6, easy: 7, middling: 9, hard: 8 },
  /** Share of them that are pirates. */
  pirates: { hub: 0, easy: 0.25, middling: 0.4, hard: 0.5 },
  /** This near an island of a power's, the waters are that power's: this share of the boats there are */
  waters: 2200,
  /** patrols, and this share of the traders are under its flag. */
  patrols: 0.25,
  theirs: 0.6,
  /** They appear this far off, out of sight, and are forgotten past `gone`. */
  appear: [2100, 5200],
  gone: 7500,
  /**
   * One that has had dealings with the player, and wants no more, is forgotten past this. In a cluster
   * it has nowhere else to go, and would keep the place of somebody new.
   */
  shunned: 2600,
  /** This much open water around the place they appear, or are bound for. */
  clear: 150,
  /** They only go to places within this share of the disc's radius, and are dropped past `lost`. */
  safe: 0.78,
  lost: 0.9,
  /** In sight of the player, they are kept until this near the rim. */
  over: 0.97,
  /** How far off a boat can be made out. */
  sight: 2000,
  /** Alongside: close enough to talk. */
  hail: 260,
  /** A pirate that likes its chances gives chase from here, and gives up past `shake`. */
  chase: 1300,
  shake: 2100,
  /** A pirate likes its chances against anyone it is at least this many times as strong as. */
  bold: 0.9,
  /** Days a boat leaves the player alone after dealing with them. */
  shy: 3,
  /** Days until any other pirate tries. */
  quiet: 1,
  /** How strong they are next to the player, from weakest to strongest, by band. */
  match: { hub: [0.4, 0.8], easy: [0.45, 1.05], middling: [0.6, 1.4], hard: [0.8, 2] },
  /** The biggest hull that turns up when none of the usual ones would do. */
  biggest: { easy: "frigate", middling: "frigate", hard: "leviathan" },
  /** The worst their hulls and sails can be, to make a match. Sound is 100. */
  worn: 45,
  /** Traders pick from this many of the nearest ports, and stay about this many days in each. */
  calls: 4,
  stay: 0.4,
  /** With no ports to go to, an island this big will do. */
  haven: 150,
  /** Pirates go from point to point, this far from the middle of the player's region. */
  prowl: 3200,
  /** Ticks between a boat's thoughts about its course, */
  think: 30,
  /** and while it is turning faster than this many radians a second. */
  turning: 3,
  swinging: 0.15,
} as const;

export const HAGGLE = {
  /** Traders at sea charge this much over the ordinary value, and pay this much of it. */
  asks: 1.35,
  gives: 0.7,
  /** A pirate wants this share of the player's coin, but at least `least`. */
  toll: 0.4,
  least: 8,
  /** Demanding: they always give in at this many times their strength, and never below `never`. */
  sure: 2.2,
  never: 0.7,
  /** Other boats have heard of islands up to this far away, and mention one of the nearest few. */
  hearsay: 7000,
  mentions: 3,
  /** How often a trader with news of a port tells that, rather than of an island nobody has charted. */
  newsy: 0.5,
} as const;

/** How strong they look, by how many times the player's strength they have at least. */
export const LOOKS: readonly (readonly [number, string])[] = [
  [1.8, "Leave them to it"],
  [1.2, "Stronger than you"],
  [0.8, "About your size"],
  [0.45, "Weaker than you"],
  [0, "Held together by optimism"],
];

/** One word from each makes a boat's name: what a tired crew or a proud idiot would paint on one (D-066). */
export const BOAT_NAMES = {
  first: [
    "Second",
    "Tolerable",
    "Bastard's",
    "Sorry",
    "Half-Assed",
    "Drunk",
    "Unpaid",
    "Last",
    "Shit",
  ],
  last: ["Mortgage", "Kate", "Luck", "Creek", "Idea", "Bucket", "Excuse", "Divorce"],
} as const;

/** What is said alongside. Any line of a list will do. */
export const MEETING_WORDS = {
  /** When the player hails them. */
  greeting: {
    trader: [
      "They slow down, in case you're money.",
      "They wave. It's a professional wave, and commits them to jack shit.",
      "They come alongside and ask if you're buying, selling or lost.",
      "They've been out here a long time and are sick of each other's faces. Yours will do.",
      "They are pleased to meet you, subject to the usual conditions.",
    ],
    pirate: [
      "They're surprised to be hailed. That's usually their job.",
      "They say it's their day off. They don't say from what, and you don't ask.",
      "They want it noted that you started this shit.",
      "They look over your boat like one of you is about to sign for it.",
    ],
    patrol: [
      "They ask you to state your business. You say sailing. They write down a longer word.",
      "They are on patrol. They have been past here twice, and it was fine both times.",
      "They salute. It isn't clear whom, so you salute somebody as well.",
      "They have a list of ships to look out for. They look for yours on it, slowly.",
    ],
  },
  /** When they hail the player, and what they want. */
  toll: {
    lines: [
      "They explain that this is a toll road. You point at the sea. They say it's a wide fucking road.",
      "They're collecting for a good cause. They're the cause.",
      "They've worked out what you'd pay to be anywhere else, and rounded up.",
      "They regret the inconvenience, and have a form for it. The form has a fee.",
    ],
    ask: (coin: number) => `They want ${coin} coin to have never seen you.`,
  },
  /** An island nobody had told you about. */
  rumour: [
    (island: string) =>
      `They mark ${island} on your chart. They'd rather not say how they know, and you'd rather not hear.`,
    (island: string) => `They've been to ${island}. It was there at the time.`,
    (island: string) => `They say to try ${island}. Try what, they don't say.`,
    (island: string) => `${island} comes up twice in conversation, so you write it down.`,
    (island: string) =>
      `Somebody they owe money to lives on ${island}. Go say hi. Don't mention them.`,
  ],
  /** The same, of one that the ship can't get to, and the hull that could. */
  rumourFar: (island: string, hull: string) =>
    `They mark ${island} on your chart, look over your boat, and laugh their asses off. The water on the way is too deep for it. You'd want a ${hull}.`,
  /** What is moving the price of something in a port, and which way. */
  news: (island: string, about: string, good: string, dear: boolean) =>
    `They were at ${island} lately. ${about} Ask for ${good} there: it is ${dear ? "dear" : "cheap"}.`,
  /** And that too, of a port that the ship can't get to. */
  newsFar: (hull: string) =>
    `Not in that boat, though. The water on the way is too deep, and you'd be bailing with your goddamn hat. You'd want a ${hull}.`,
  /** When there is nothing left to tell. Stranger in harder waters. */
  gossip: {
    easy: [
      "Timber is up. Their opinion of timber is down.",
      "The tide went out on Tuesday and has asked for an extension.",
      "Their dumbass cousin bought a jetty. It's two feet higher than it was when he bought it.",
      "A man in the last port sells maps of where the water used to be. He has had to reprint.",
      "Someone has been numbering the gulls. The gulls have started answering to it.",
    ],
    middling: [
      "They passed a lighthouse going the other way.",
      "They dropped a coin overboard last month. It came back, with change. Nobody's spending it.",
      "Their compass has been right all week, and it's scaring the shit out of everybody.",
      "An island they trade with has stopped receiving visitors. It has asked to be written to.",
      "They hired a new hand in the fog. In better light he's a very good drawing of one. Works hard, though.",
    ],
    hard: [
      "They've met you before. It went well. They ask you not to fuck it up this time.",
      "They were here first, and then they were here again, and they'd like to stop now.",
      "The sea has asked them how much they weigh. They gave a false name.",
      "They used to have a larger ship. It is still out there, they say, being larger.",
      "At night you can hear the water land. They will not say on what, only that it says thank you.",
    ],
  },
  /** Asked for their coin, and handing it over. */
  gaveIn: [
    "They hand it over without counting it, so now you get to, like a clerk.",
    "They pay, and ask for a receipt. You find that you have written one.",
    "They say they were going to throw it away anyway, and by the end they believe it.",
  ],
  /** Asked for their coin, and keeping it. */
  stoodUp: [
    "They think about it for as long as is polite. Fuck no.",
    "They ask: or what? You were hoping nobody would ask that.",
    "They laugh, then see you're serious, then laugh harder.",
  ],
  parted: {
    trader: [
      "You part on good terms, which are the only ones they stock.",
      "They wish you a level sea.",
      "They leave in the direction they were going, but faster.",
    ],
    pirate: [
      "They thank you for your business. The balls on them.",
      "They leave. You count the crew, then the spoons.",
      "They say you should do this again. Hard to tell who that's a threat to.",
    ],
    patrol: [
      "They note the time, and that you left.",
      "They wish you a safe voyage, in the tone of a regulation.",
      "They go back to looking at the sea, which has not moved. That goes in the book.",
    ],
  },
  /** A toll refused. */
  refusedToll: [
    "They are disappointed. They begin loading the disappointment.",
    "They say they'd hoped to avoid this. They've clearly practised the hell out of it.",
  ],
} as const;
