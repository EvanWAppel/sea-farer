/** The first island contact. Arcadia has enough of everything and gets very few visitors. */
export const FORMER_HOME = "Mild Biscuit";
export const ARCADIA = "Arcadia";
export const CLARA = {
  name: "Clara",
  portrait: "contacts/clara.jpg",
  description: "Clara, a smiling brown-haired farm woman on the beach",
  reply:
    "Oh, hello. That's going to be fine. Nobody ever wanted to conquer us before. Do you want some help?",
} as const;

export const ARRIVAL = {
  name: "Character name",
  hint: "Your saved games will use this name.",
  land: "Go ashore",
  cancel: "Cancel",
  beach: `On the beach at ${ARCADIA}`,
  claim: (name: string) =>
    `I am ${name}, and I am here to claim this island. For my empire, my megalomaniacal lust knows no bounds. Kneel before me, subjects.`,
  yes: "Yes, please",
  no: "No, thank you",
  help: "You can turn tutorial cards on or off in Settings.",
} as const;
