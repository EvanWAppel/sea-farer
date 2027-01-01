import { FITTINGS, type FittingId } from "./fittings";

/**
 * Goods and recipes. Names and descriptions drafted by Claude for Evan's edit (T-208), the
 * descriptions in the crew's voice (D-066).
 */

/** `value` is what one is worth in coin where it is neither short nor plentiful. */
export const GOODS = {
  timber: { name: "Timber", weight: 2, value: 3 },
  fibre: { name: "Fibre", weight: 1, value: 2 },
  ore: { name: "Ore", weight: 3, value: 4 },
  provisions: { name: "Provisions", weight: 1, value: 2 },
  salvage: { name: "Salvage", weight: 2, value: 9 },
  glow: { name: "Glow", weight: 1, value: 14 },
  planks: { name: "Planks", weight: 1, value: 6 },
  canvas: { name: "Canvas", weight: 1, value: 5 },
  metal: { name: "Metal", weight: 2, value: 9 },
  // Fuel, burned straight out of the hold (D-073).
  coal: { name: "Coal", weight: 1, value: 3 },
  bitumen: { name: "Bitumen", weight: 1, value: 6 },
  oil: { name: "Oil", weight: 1, value: 8 },
  longBox: { name: "Bev's long box", weight: 2, value: 40 },
} as const;

export type Good = keyof typeof GOODS;
export type Goods = Record<Good, number>;
export const GOOD_IDS = Object.keys(GOODS) as Good[];
/** What the crew runs on, which stays aboard when the whole hold is stored at once. So does whatever drives it. */
export const STAYS_ABOARD: readonly Good[] = ["provisions"];

/** Things fitted to a ship. */
export type Gear = FittingId;

export interface Recipe {
  name: string;
  about: string;
  needs: Partial<Goods>;
  days: number;
  /** The level the player must have reached to queue it, and the spaces it takes on a queue. */
  level: number;
  spaces: number;
  makes: { good: Good; amount: number } | { gear: Gear };
}

export const RECIPES = {
  planks: {
    name: "Saw planks",
    about: "Timber with the argument sawed out of it.",
    needs: { timber: 6 },
    days: 0.4,
    level: 1,
    spaces: 1,
    makes: { good: "planks", amount: 4 },
  },
  canvas: {
    name: "Weave canvas",
    about:
      "It's fibre that's been soaked, beaten and stretched until it does as it's told. We've all had jobs like that.",
    needs: { fibre: 6 },
    days: 0.4,
    level: 1,
    spaces: 1,
    makes: { good: "canvas", amount: 4 },
  },
  metal: {
    name: "Smelt metal",
    about: "The ore objects at first. The fire doesn't give a shit.",
    needs: { ore: 5 },
    days: 0.5,
    level: 1,
    spaces: 1,
    makes: { good: "metal", amount: 3 },
  },
  hold: {
    name: FITTINGS.hold.name,
    about: FITTINGS.hold.about,
    needs: { planks: 8, metal: 2 },
    days: 1,
    level: 1,
    spaces: 2,
    makes: { gear: "hold" },
  },
  bunks: {
    name: FITTINGS.bunks.name,
    about: FITTINGS.bunks.about,
    needs: { planks: 8, canvas: 4 },
    days: 1,
    level: 1,
    spaces: 2,
    makes: { gear: "bunks" },
  },
  sails: {
    name: FITTINGS.sails.name,
    about: FITTINGS.sails.about,
    needs: { canvas: 6, planks: 2 },
    days: 1,
    level: 1,
    spaces: 2,
    makes: { gear: "sails" },
  },
  storm: {
    name: FITTINGS.storm.name,
    about: FITTINGS.storm.about,
    needs: { canvas: 10, metal: 1 },
    days: 1,
    level: 3,
    spaces: 2,
    makes: { gear: "storm" },
  },
  lateen: {
    name: FITTINGS.lateen.name,
    about: FITTINGS.lateen.about,
    needs: { canvas: 8, planks: 4 },
    days: 1,
    level: 2,
    spaces: 2,
    makes: { gear: "lateen" },
  },
  muskets: {
    name: FITTINGS.muskets.name,
    about: FITTINGS.muskets.about,
    needs: { metal: 5, planks: 3, salvage: 2 },
    days: 1,
    level: 1,
    spaces: 2,
    makes: { gear: "muskets" },
  },
  guns: {
    name: FITTINGS.guns.name,
    about: FITTINGS.guns.about,
    needs: { metal: 12, planks: 4, salvage: 1 },
    days: 1.5,
    level: 2,
    spaces: 3,
    makes: { gear: "guns" },
  },
  chaser: {
    name: FITTINGS.chaser.name,
    about: FITTINGS.chaser.about,
    needs: { metal: 9, salvage: 2 },
    days: 1.5,
    level: 3,
    spaces: 3,
    makes: { gear: "chaser" },
  },
  grapnels: {
    name: FITTINGS.grapnels.name,
    about: FITTINGS.grapnels.about,
    needs: { metal: 4, fibre: 6 },
    days: 0.5,
    level: 2,
    spaces: 2,
    makes: { gear: "grapnels" },
  },
  strakes: {
    name: FITTINGS.strakes.name,
    about: FITTINGS.strakes.about,
    needs: { metal: 12, planks: 4 },
    days: 2,
    level: 3,
    spaces: 2,
    makes: { gear: "strakes" },
  },
  netting: {
    name: FITTINGS.netting.name,
    about: FITTINGS.netting.about,
    needs: { fibre: 10, canvas: 4 },
    days: 0.5,
    level: 2,
    spaces: 2,
    makes: { gear: "netting" },
  },
  copper: {
    name: FITTINGS.copper.name,
    about: FITTINGS.copper.about,
    needs: { metal: 10, salvage: 2 },
    days: 2,
    level: 4,
    spaces: 2,
    makes: { gear: "copper" },
  },
  keel: {
    name: FITTINGS.keel.name,
    about: FITTINGS.keel.about,
    needs: { metal: 8, planks: 6, salvage: 4 },
    days: 2,
    level: 4,
    spaces: 2,
    makes: { gear: "keel" },
  },
} as const satisfies Record<string, Recipe>;

export type RecipeId = keyof typeof RECIPES;
export const RECIPE_IDS = Object.keys(RECIPES) as RecipeId[];
