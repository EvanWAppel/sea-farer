export const FLOTILLA = {
  title: "Flotilla",
  first: "First Flotilla",
  flagship: "Flagship",
  skips: (name: string) => `Captain ${name}`,
  player: "Player",
  ship: "Ship",
  noFuel: "No fuel needed",
  dash: "—",
  ships: (count: number) => `${count} ${count === 1 ? "ship" : "ships"}`,
  level: (n: number) => `Lv ${n}`,
  experience: (xp: number) => `${Math.floor(xp)} XP`,
  ratio: (used: number, total: number) => `${used}/${total}`,
  percent: (share: number) => `${Math.round(share * 100)}%`,
  crossing: (share: number) => `${Math.floor(share * 100)}%`,
  progress: "Passage progress",
  chase: (name: string) => `Closing to hail ${name}`,
  select: (name: string) => `Select ${name}`,
  details: (name: string) => `Details for ${name}`,
  home: (region: string) => `Home region · ${region}`,
} as const;

/** Notch a condition or supply gauge at this much left, unless already in alarm. */
export const LOW_SHARE = 0.5;

/** Existing alarm points on the ship inspection and battle cards. */
export const RAGGED = 35;
export const CREW_ALARM = 0.5;
