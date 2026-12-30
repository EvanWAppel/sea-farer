/** Playtest rates. A point of sea service is one point of the ship's existing crew standing. */
export const SERVICE = {
  levels: [0, 20, 60, 120, 220, 400],
  sea: { flotilla: 0.5, hull: 1, captain: 1.25, hand: 1 },
  harvest: { flotilla: 0.1, hull: 0.15, captain: 0.25, hand: 0.5 },
  flotillas: ["First Tide", "Blue Watch", "Copper Wake", "Far Sound", "Salt Wind"],
  namesake: (name: string, n: number) => `${name} ${n}`,
} as const;
