const NEEDS = [
  "",
  "a cutter, or a skiff with an engine",
  "a sloop, or a cutter with an engine or iron strakes",
  "a brig, or a sloop with an engine or iron strakes",
  "a brig with an engine or iron strakes, or a diesel sloop",
  "a diesel brig, or a brig with steam and iron strakes",
  "a diesel brig with iron strakes, or a frigate",
];
export const CROSSINGS = {
  name: "Rim crossings",
  range: `Rim crossings run from 1 beside Arcadia to ${NEEDS.length - 1} on the far side.`,
  ratings: NEEDS.slice(1).map((_, i) => i + 1),
  strakes: "the first set raises crossing fitness by one unless the hull is tarred",
  fit: (n: number) => (n === 0 ? "None" : n === 1 ? "1" : `1 to ${n}`),
  label: (n: number) => `Crossing ${n}.`,
  needs: (n: number) => `Crossing ${n}. Needs ${NEEDS[n]}.`,
  cut: (n: number, home: string) => `It can't cross to ${home}. Crossing ${n}. Needs ${NEEDS[n]}.`,
  rough: (risk: "ahead" | "in", n: number, short: number) =>
    `Rough water${risk === "ahead" ? " ahead" : ""}. Crossing ${n}. The ship falls short by ${short}. ${risk === "ahead" ? "Turn back." : "The hull is wearing away. Make for the shallows."}`,
  edge: (n: number) => [`ROUGH WATER · CROSSING ${n}`],
  legend: `Rim crossings 1–${NEEDS.length - 1} · dashed if out of reach`,
  ocean: "The ocean is too deep. Needs a frigate.",
};
