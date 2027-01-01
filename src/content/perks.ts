import type { Effects } from "./trades";

/**
 * What a level lets the player pick (M12, T-1202): one of two at each level from the second on, and
 * never the other. Numbers are *start values*, words drafted by Claude for Evan's edit. The name and
 * what it does are labels, so plain; the remark is the crew's (D-066).
 */

export interface Perk {
  name: string;
  /** What it does, with its number. */
  does: string;
  remark: string;
  /** In force aboard whatever the player sails. Captains have ideas of their own. */
  effects: Partial<Effects>;
}

export const PERKS = {
  // Level 2: get more, or need less.
  hands: {
    name: "Quick hands",
    does: "The crew gathers 10% faster.",
    remark:
      "They found out that the sooner it's done, the sooner they can go back to doing fuck all.",
    effects: { gather: 1.1 },
  },
  rations: {
    name: "Short rations",
    does: "The crew eats 15% less.",
    remark: "Nobody's starving. They're just all looking at the fat one.",
    effects: { appetite: 0.85 },
  },
  // Level 3: see it sooner, or stay at it longer.
  lookout: {
    name: "Long sight",
    does: "You see islands from 15% farther off.",
    remark: "There's always somebody up the mast now. We think it started as a punishment.",
    effects: { sight: 1.15 },
  },
  tread: {
    name: "Soft steps",
    does: "Places notice you 15% slower.",
    remark: "Boots off, mouths shut. The trees still know, but they can't fucking prove it.",
    effects: { unease: 0.85 },
  },
  // Level 4: carry it, or be there.
  packing: {
    name: "Tight packing",
    does: "The hold carries 8 more.",
    remark: "Everything goes in if you swear at it from the right angle.",
    effects: { hold: 8 },
  },
  clean: {
    name: "Clean bottom",
    does: "The ship is 4% faster.",
    remark: "Scraped, tarred and admired. Yes, we've all made the joke.",
    effects: { speed: 1.04 },
  },
  // Level 5: hit them, or not be hit.
  aim: {
    name: "Steady aim",
    does: "Your shots hit 6% more often.",
    remark: "The trick is to breathe out first. Before that we'd mostly been screaming.",
    effects: { aim: 1.06 },
  },
  weave: {
    name: "Hard to hit",
    does: "Their shots hit 6% less often.",
    remark: "Whoever's steering, they're drunk. Turns out nobody can aim at that.",
    effects: { dodge: 0.94 },
  },
  // Level 6: cheap in port, or not needing one.
  yard: {
    name: "Friends in the yard",
    does: "Mending in port takes 25% less, in goods or in coin.",
    remark: "Somebody's cousin runs the yard. Somebody's going to have to marry somebody.",
    effects: { mending: 0.75 },
  },
  patches: {
    name: "Running repairs",
    does: "The crew mends 5 of the hull a day at sea, up to 50. It can't keep up with a hole.",
    remark: "It's tar, rope and a dead man's pants, and it's holding better than the ship.",
    effects: { mends: 5 },
  },
  // Level 7: where you can point, or how soon you get there.
  close: {
    name: "Close to the wind",
    does: "Under sail, the ship goes 4° closer to the wind. Does nothing with an engine.",
    remark: "Four degrees. We measured it with a plate. It was a hell of a plate.",
    effects: { noSail: -4 },
  },
  helm: {
    name: "Quick helm",
    does: "The ship turns 12% faster.",
    remark: "Dinner's on the ceiling, but Christ, did you see us miss that rock?",
    effects: { turn: 1.12 },
  },
  // Level 8: sail with fewer, or be chased less.
  few: {
    name: "Short-handed",
    does: "The ship needs about 15% fewer hands to sail properly, but always at least one.",
    remark: "Everybody does two jobs. One of them is complaining.",
    effects: { needs: 0.85 },
  },
  quiet: {
    name: "Quiet wake",
    does: "Pirates only give chase from 20% nearer.",
    remark: "No lamps, no singing, no farting on deck. The last one's still under discussion.",
    effects: { pirates: 0.8 },
  },
  // Level 9: what drives you, or what floats you.
  canvas: {
    name: "Strong rigging",
    does: "Whatever drives the ship takes 20% less damage.",
    remark: "Sewn twice, tied three times, and threatened every morning.",
    effects: { rigHurt: 0.8 },
  },
  planks: {
    name: "Thick planks",
    does: "The hull takes 10% less damage.",
    remark: "We put more boat on the outside of the boat.",
    effects: { hurt: 0.9 },
  },
  // Level 10: keep them off, or keep your own.
  rail: {
    name: "High rail",
    does: "The ship is 15% harder to board.",
    remark: "They've greased it. God knows with what, and God isn't saying.",
    effects: { rail: 1.15 },
  },
  ducking: {
    name: "Heads down",
    does: "You lose 12% fewer hands in a fight.",
    remark: "“Duck” is the whole drill. It's a good fucking drill.",
    effects: { fells: 0.88 },
  },
  // Level 11: stay put, or keep going.
  anchor: {
    name: "Deep hook",
    does: "The anchor holds in currents 25% stronger.",
    remark: "It's not caught on the bottom. It's having a talk with it.",
    effects: { anchor: 1.25 },
  },
  stream: {
    name: "Against the stream",
    does: "Currents push you 15% less, and waves, lights and tide engines do 15% less to the ship.",
    remark: "The sea wants us over there. The sea can want.",
    effects: { current: 0.85, hazards: 0.85 },
  },
  // Level 12: the last word, on sailing or on fighting.
  sailor: {
    name: "The sea's own",
    does: "The ship is 5% faster, and turns 8% faster.",
    remark: "You've started talking to it. It's started listening. Nobody's saying a damn word.",
    effects: { speed: 1.05, turn: 1.08 },
  },
  terror: {
    name: "The sea's own bastard",
    does: "Your shots hit 5% more often, and you lose 8% fewer hands in a fight.",
    remark: "There's a song about you now. It doesn't rhyme, because they were running.",
    effects: { aim: 1.05, fells: 0.92 },
  },
} as const satisfies Record<string, Perk>;

export type PerkId = keyof typeof PERKS;
export const PERK_IDS = Object.keys(PERKS) as PerkId[];

export interface PerkPair {
  /** The level that brings it. */
  level: number;
  of: readonly [PerkId, PerkId];
}

/** The choices there are, in the order they come. */
export const PERK_PAIRS: readonly PerkPair[] = [
  { level: 2, of: ["hands", "rations"] },
  { level: 3, of: ["lookout", "tread"] },
  { level: 4, of: ["packing", "clean"] },
  { level: 5, of: ["aim", "weave"] },
  { level: 6, of: ["yard", "patches"] },
  { level: 7, of: ["close", "helm"] },
  { level: 8, of: ["few", "quiet"] },
  { level: 9, of: ["canvas", "planks"] },
  { level: 10, of: ["rail", "ducking"] },
  { level: 11, of: ["anchor", "stream"] },
  { level: 12, of: ["sailor", "terror"] },
];

/** Why one can't be picked, in words that fit. */
export const PERK_BARS = {
  perk: {
    level: "That choice comes at a higher level. The crew admires your optimism.",
    chosen: "You've made that choice already, and there's no changing it. Same as the tattoo.",
    engaged: "Not in the middle of this. Pick when it's over.",
  },
} as const;
