export const GENDER_IDS = ["man", "woman", "neither"] as const;
export type Gender = (typeof GENDER_IDS)[number];

export const GENDER = {
  label: "Gender",
  names: { man: "Man", woman: "Woman", neither: "Neither" },
  pronouns: { man: "he", woman: "she", neither: "they" },
  preview: (signature: string, gender: Gender) => `${signature} (${GENDER.pronouns[gender]})`,
} as const;
