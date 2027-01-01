/**
 * Holding islands: numbers are *start values*, words drafted by Claude for Evan's edit (T-408), in the
 * crew's voice (D-066).
 */
import type { Goods } from "./goods";

/** How things stand on an island you hold, best first. Each is announced when it is reached. */
export const STAGES = ["calm", "grumbling", "raids", "unrest"] as const;
export type Stage = (typeof STAGES)[number];

/** How many islands the player can keep an eye on (M12). One with an office open in its region sees to itself. */
export const COMFORT = {
  /** So many, and so many more for each level. */
  islands: 4,
  perLevel: 2,
  /** For each one over, every island that is going downhill does it this much faster, and never by more than `most`. */
  strains: 0.03,
  most: 0.45,
} as const;

export const STABILITY = {
  max: 100,
  /** Where it starts, by how the island was taken. */
  start: { agreement: 75, outpost: 65, force: 35 },
  /** Falling below these brings each stage on. At 0 the island is lost. */
  falls: { grumbling: 55, raids: 38, unrest: 18 },
  /** It has to climb this far past the line again before the stage is over. */
  relief: 6,
  /** Points a day. */
  fed: 2.5,
  hungry: -12,
  /** Visited within `lately` days, and past that, less for every further day down to `forgotten`. */
  visited: 1.5,
  lately: 5,
  each: -2.5,
  forgotten: -10,
  /** Enough hands and walls for this band, or not. */
  guarded: 0.5,
  bare: -3.5,
  /** In a region you control. */
  region: 2,
  /** Taken by force, for this many days. */
  resentful: -2,
  resents: 8,
  /** The least time in days between one warning and the next, or the revolt. */
  notice: 3 / 4,
  /** The least time in days between one island saying it is hungry and saying so again. */
  nags: 2,
  /** Share of a port's goodwill left after a revolt. */
  remembers: 0.5,
  /** How many days ahead a loss can be seen coming. */
  foresees: 60,
} as const;

export const SUPPLY = {
  /** Provisions an island eats in a day, and each hand stationed there. */
  island: 0.7,
  hand: 0.4,
  /** Goods an island makes in a day, out of whatever its sites give. */
  makes: 1.2,
  /** Coin a day from an island with a port. */
  tithe: 3,
  /** The most of any one good kept outside a storehouse, and in one. */
  room: 30,
  storehouse: 90,
} as const;

export const CLAIM = {
  /** An outpost costs this, and one hand who stays. */
  outpost: { planks: 6, canvas: 3, provisions: 4 } as Partial<Goods>,
  hands: 1,
  /** A port will talk at this much goodwill, */
  goodwill: 60,
  /** and wants this much coin, falling to this share of it as goodwill climbs from there to 100. */
  coin: 250,
  least: 0.25,
  /** The share of its usual stock it hands over on coming over to you. */
  gift: 0.1,
  /** Goodwill a port starts with, gains or loses for each coin of trade, and more for goods it lacks. */
  starts: 10,
  trade: 0.03,
  wanted: 0.1,
  /** What taking a port by force costs you in goodwill, there and across its region. */
  force: -40,
  /** What letting a port go costs you in its goodwill. */
  abandoned: -40,
  /** Goodwill runs from minus this to this. */
  most: 100,
  /** Days until an island you let go, or that threw you out, will have you back by any means. */
  wary: 5,
} as const;

/** What a holding needs by way of defence before it feels safe, by band. */
export const GUARD = { easy: 2, middling: 4, hard: 6 } as const;

export const RAIDS = {
  /** Warning, in days. */
  warning: [1, 1.6],
  /** Chance of one a day, by stage. */
  chance: { calm: 0.02, grumbling: 0.06, raids: 0.3, unrest: 0.4 },
  /** Added to that for an island with nobody on guard, and in proportion for one with too few. */
  tempting: 0.16,
  /** How strong they come, by band. GUARD, with calm islanders, holds off about two in three. */
  strength: { easy: [1.6, 3.5], middling: [2.5, 5.5], hard: [3.5, 8] },
  /** Nobody comes with less than this, however well they are watched for. */
  least: 1.6,
  /** Met at sea, their ship is between these many times as strong as the raid. */
  ship: [0.9, 1.1],
  /** Each hand's worth in defence, doubled by a fort, and what the islanders add when calm, */
  hand: 1,
  fort: 2,
  islanders: 1,
  /** and the share of that when grumbling. Any worse, and they watch. */
  grudging: 0.5,
  /** How sharply strength tells ashore, and the chance that the weaker or the stronger always has. */
  odds: { curve: 4.5, luck: 0.02 },
  /** Holding one off at worse odds than this may cost a hand, with this chance. Never the last one. */
  close: { odds: 0.75, falls: 0.5 },
  /** How near the player must be for it to be their fight. */
  near: 900,
  /** What a raid that gets through takes: share of stores, share of garrison, stability. */
  takes: { stores: 0.5, garrison: 0.5, stability: 22 },
  /** What beating one is worth. */
  beaten: 6,
  /**
   * A power's raid that gets through stays. Each point of defence costs it this many, but never more
   * than leaves this share.
   */
  stays: { costs: 0.5, least: 0.35 },
  /** An island is as good as lost to one it would hold off less often than this. */
  doomed: 0.5,
  /** The fewest days between raids on one island. */
  rest: 3,
} as const;

export const ASSAULT = {
  /** How strong a ship a free port sends out to defend it, by band. */
  militia: { easy: [2, 3.5], middling: [4, 7], hard: [7, 11] },
  /** The ship an island of a power's sends out, next to the strength it has. */
  garrison: [0.95, 1.05],
  /** Days until a port that saw you off can be attacked again. */
  wary: 3,
} as const;

export interface Building {
  name: string;
  about: string;
  needs: Partial<Goods>;
  days: number;
}

/** What an office costs once it stands. */
export const OFFICE = {
  /** Coin a day that each island there sends while it is open, as long as anybody on it is working. */
  dues: 6,
  /**
   * Coin a day while it is open, out of what they send first. It opens with a day's pay in hand for it
   * and for all the others.
   */
  coin: 4,
  /** Days of pay left at which the player starts hearing about it, once a day. */
  warns: 4,
} as const;

export const BUILDINGS = {
  storehouse: {
    name: "Storehouse",
    about: "Holds three times as much. The rats got a room of their own. It's the nice one.",
    needs: { planks: 8, metal: 1 },
    days: 1,
  },
  fort: {
    name: "Fort",
    about:
      "Every hand stationed here counts as two. We had to take a vote on which way the walls should face, for fuck's sake.",
    needs: { planks: 10, metal: 5 },
    days: 2,
  },
  workshop: {
    name: "Workshop",
    about: "Makes everything the workshop at home does, with more goddamn opinions.",
    needs: { planks: 8, metal: 4 },
    days: 1.5,
  },
  harbour: {
    name: "Harbour",
    about: "Mends ships and signs on hands, same as home. Worse beer.",
    needs: { planks: 12, metal: 3, canvas: 3 },
    days: 2,
  },
  yard: {
    name: "Shipyard",
    about:
      "Builds any hull there is. The slope to the water was already here. First free thing all year.",
    needs: { planks: 24, metal: 10, canvas: 6 },
    days: 3,
  },
  hall: {
    name: "Meeting hall",
    about:
      "Your portrait hangs in it, and some poor bastard has to read it the reports. That counts as a visit from you.",
    needs: { planks: 10, canvas: 6, salvage: 2 },
    days: 2,
  },
  office: {
    name: "Regional office",
    about:
      "The islands you hold in the region feed each other, and somebody goes round them in your hat, " +
      `which counts as a visit. Each island that is working sends ${OFFICE.dues} coin a day. The office costs ` +
      `${OFFICE.coin} a day while it is open. The islands still need hands and walls.`,
    needs: { planks: 20, canvas: 8, metal: 10, salvage: 2 },
    days: 3,
  },
} as const satisfies Record<string, Building>;
export type BuildingId = keyof typeof BUILDINGS;
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];

export const REGION = {
  /** Islands to hold in a region, home included, to control it. */
  hold: 3,
} as const;

/** What controlling a region gives. Each region has one, decided by the planet. */
export const BONUSES = {
  tithe: {
    name: "Tithes",
    about: "The region pays you 6 coin a day and calls it a gift. Through its teeth.",
    coin: 6,
  },
  calm: { name: "Good manners", about: "Islands you hold here settle faster.", stability: 1.5 },
  larder: { name: "Full larders", about: "Islands you hold here eat half as much.", appetite: 0.5 },
  pilots: {
    name: "Local pilots",
    about: "You sail a twelfth faster in these waters.",
    speed: 1.08,
  },
  growth: { name: "Eager soil", about: "Sites here recover twice as fast.", recovers: 2 },
  watch: {
    name: "Lookouts",
    about: "Raids here are weaker. The sneaky fucks get seen coming.",
    raids: 0.65,
  },
} as const;
export type BonusId = keyof typeof BONUSES;
export const BONUS_IDS = Object.keys(BONUSES) as BonusId[];
