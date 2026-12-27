/** What captains are called when they are talked about (M7). Every word here is a draft. */

export const CAPTAIN_WORDS = {
  orders: {
    supply: "Supply run",
    patrol: "Patrol",
    escort: "Escort",
    raid: "Raiding",
  },
  idle: "Waiting to be told",
  moods: { content: "Content", sour: "Unhappy", "for-sale": "Open to offers" },
} as const;
