/** Goods and recipes. Names and descriptions drafted by Claude for Evan's edit (T-208). */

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
} as const;

export type Good = keyof typeof GOODS;
export type Goods = Record<Good, number>;
export const GOOD_IDS = Object.keys(GOODS) as Good[];

/** Things fitted to a ship. */
export type Gear = "hold" | "sails" | "muskets";

export interface Recipe {
  name: string;
  about: string;
  needs: Partial<Goods>;
  days: number;
  makes: { good: Good; amount: number } | { gear: Gear };
}

export const RECIPES = {
  planks: {
    name: "Saw planks",
    about: "Timber that has accepted its situation.",
    needs: { timber: 6 },
    days: 0.4,
    makes: { good: "planks", amount: 4 },
  },
  canvas: {
    name: "Weave canvas",
    about: "Holds the wind, briefly, and lets it go changed.",
    needs: { fibre: 6 },
    days: 0.4,
    makes: { good: "canvas", amount: 4 },
  },
  metal: {
    name: "Smelt metal",
    about: "The ore objects at first. It passes.",
    needs: { ore: 5 },
    days: 0.5,
    makes: { good: "metal", amount: 3 },
  },
  hold: {
    name: "A second hold",
    about: "Twenty more to carry. It is slightly larger than the space it was put in.",
    needs: { planks: 8, metal: 2 },
    days: 1,
    makes: { gear: "hold" },
  },
  sails: {
    name: "Better sails",
    about: "Cut by someone who has met the wind and did not care for it. A seventh faster.",
    needs: { canvas: 6, planks: 2 },
    days: 1,
    makes: { gear: "sails" },
  },
  muskets: {
    name: "Muskets",
    about:
      "One for each hand aboard. The barrels are ours. The part that makes them go off was found.",
    needs: { metal: 5, planks: 3, salvage: 2 },
    days: 1,
    makes: { gear: "muskets" },
  },
} as const satisfies Record<string, Recipe>;

export type RecipeId = keyof typeof RECIPES;
export const RECIPE_IDS = Object.keys(RECIPES) as RecipeId[];
