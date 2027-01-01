/**
 * Things fitted to ships. Numbers are *start values*, words drafted by Claude for Evan's edit (T-507),
 * in the crew's voice (D-066).
 */
import type { HullId, Slot } from "./hulls";
import type { Effects } from "./trades";

export interface Fitting {
  name: string;
  about: string;
  slot: Slot;
  /** The most of these one ship can use. 1 if left out. */
  most?: number;
  /** The smallest hull that will take it. */
  least?: HullId;
  /** Room it adds to the hold, as a share of the hull's own, and never less than FITTED.room. */
  room?: number;
  /** Share more hands it makes berths for. */
  berths?: number;
  effects?: Partial<Effects>;
  /** Recovered machinery: found or taken, never made. */
  found?: true;
  /** Of no use by itself, aboard or anywhere: something is made with it. It stays in the locker. */
  part?: true;
}

export const FITTED = { room: 20 };

export const FITTINGS = {
  // Arms. What each does in a fight is in battle.ts.
  muskets: {
    name: "Muskets",
    about:
      "One for each hand aboard. We made the barrels. The bit that goes bang came out of a wreck, and nobody's asked whose it was.",
    slot: "arms",
  },
  guns: {
    name: "Deck guns",
    about:
      "They fire out of the sides, and knock holes in the other ship. Loud as hell. Our deck takes it personally.",
    slot: "arms",
    most: 5,
    least: "cutter",
  },
  chaser: {
    name: "A bow chaser",
    about: "One long gun that points where you're going. Nice to have something in common.",
    slot: "arms",
    least: "cutter",
  },
  grapnels: {
    name: "Grapnels",
    about: "Hooks on ropes. You can board from a hex farther off, and they're not going anywhere.",
    slot: "arms",
  },

  // Sails.
  sails: {
    name: "Better sails",
    about: "Cut by somebody who's met the wind and thinks it's an asshole.",
    slot: "sails",
    effects: { speed: 1.15 },
  },
  storm: {
    name: "Storm canvas",
    about:
      "Thick, grey and doesn't give a shit. Shot and storms do it half as much damage, and are sorry they asked.",
    slot: "sails",
    effects: { rigHurt: 0.5 },
  },
  lateen: {
    name: "Lateen rig",
    about: "Sails closer to the wind, by not telling it.",
    slot: "sails",
    effects: { noSail: -12, turn: 1.08 },
  },

  // Plate.
  strakes: {
    name: "Iron strakes",
    about:
      "A second hull, for the first one to hide behind. It makes the ship slower, and nobody's complained.",
    slot: "plate",
    most: 2,
    effects: { hurt: 0.7, speed: 0.97 },
  },
  netting: {
    name: "Boarding nets",
    about: "Strung along the rail. Visitors are asked to wait in them.",
    slot: "plate",
    effects: { rail: 1.3 },
  },
  copper: {
    name: "Copper bottom",
    about: "Nothing grows on it. Things have tried, and sent word to the others.",
    slot: "plate",
    effects: { speed: 1.06, current: 0.85 },
  },
  keel: {
    name: "A deeper keel",
    about:
      "It reaches down to where the sea hasn't heard it's supposed to be leaving, so the current can't push you about as much. It's slower, though, and it turns like a fucking church.",
    slot: "plate",
    least: "cutter",
    effects: { current: 0.6, hazards: 0.5, speed: 0.94, turn: 0.85 },
  },

  // Holds.
  hold: {
    name: "A second hold",
    about: "It's slightly bigger than the space it went into. Nobody measure it.",
    slot: "hold",
    most: 4,
    room: 0.25,
  },
  bunks: {
    name: "Bunks",
    about:
      "Beds for a third more hands, if they sleep in shifts. Now they dream in shifts too, and somebody has to go second.",
    slot: "hold",
    berths: 0.33,
  },

  // Gadgets. Each helps, and each does something else as well.
  engine: {
    name: "The quiet engine",
    about:
      "Pushes a little, whatever the wind says. Nobody feeds it. The food goes down anyway, the greedy shit.",
    slot: "gadget",
    found: true,
    effects: { thrust: 0.3, appetite: 1.3 },
  },
  compass: {
    name: "The second compass",
    about: "Points at land you haven't seen. It tugs, and the helm goes with it.",
    slot: "gadget",
    found: true,
    effects: { sight: 1.5, turn: 0.9 },
  },
  pump: {
    name: "The patient pump",
    about:
      "Mends the hull while you sleep. Nobody knows what it uses, but there's less room in the hold than there was.",
    slot: "gadget",
    found: true,
    effects: { mends: 25, hold: -10 },
  },
  scales: {
    name: "The kind scales",
    about: "Cargo weighs less by day. At night it wants some of that back, with interest.",
    slot: "gadget",
    found: true,
    effects: { dayWeight: 0.65, nightWeight: 1.15 },
  },
  lamp: {
    name: "The loud lamp",
    about: "Pirates stay the hell away from it. So does whatever you came here to gather.",
    slot: "gadget",
    found: true,
    effects: { pirates: 0.55, unease: 1.3 },
  },
  hook: {
    name: "The other anchor",
    about: "Holds in water that nothing holds in. It remembers the current, and brings some along.",
    slot: "gadget",
    found: true,
    effects: { anchor: 1.8, current: 1.15 },
  },
  glass: {
    name: "The slow glass",
    about: "Look through it and shots arrive late. Theirs do, and so do yours.",
    slot: "gadget",
    found: true,
    effects: { dodge: 0.8, aim: 0.92 },
  },
  hands: {
    name: "The spare hands",
    about: "A box of them. They know ropes. Best not to count the fuckers after dark.",
    slot: "gadget",
    found: true,
    effects: { needs: 0.7, sight: 0.9 },
  },

  foghorn: {
    name: "Foghorn",
    about: "Small craft keep clear. Everybody hears it.",
    slot: "gadget",
    found: true,
  },
  bigLamp: {
    name: "Big lamp",
    about: "Lights more of the chart in fog and dark.",
    slot: "gadget",
    found: true,
  },
  // What a nuclear engine is made round.
  core: {
    name: "The warm box",
    about:
      "Heavy, sealed, and warm all the way through. The dial goes up to nine, and after nine there's a word. A shipyard could build an engine round it.",
    slot: "gadget",
    found: true,
    part: true,
  },
} as const satisfies Record<string, Fitting>;

export type FittingId = keyof typeof FITTINGS;
export const FITTING_IDS = Object.keys(FITTINGS) as FittingId[];
/** The ones that can only be found. */
export const GADGET_IDS = FITTING_IDS.filter((id) => {
  const { slot, part }: Fitting = FITTINGS[id];
  return slot === "gadget" && !part && id !== "bigLamp" && id !== "foghorn";
});

/** Where gadgets turn up. */
export const GADGETS = {
  /** Chance of one with each load from a wreck once it is uneasy, by band. */
  wreck: { easy: 0.02, middling: 0.05, hard: 0.08 },
  /** Chance that another boat has one fitted, by band. */
  boat: { hub: 0, easy: 0.02, middling: 0.06, hard: 0.15 },
  /** Coin one is worth, next to the goods that other fittings take. */
  worth: 100,
} as const;
