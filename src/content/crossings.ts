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
  fitFor: "This ship is fit for this crossing.",
  battered: "This ship is one step short. It will be battered.",
  home: "This ship will be battered.",
  back: "This ship is too weak. The sea will turn it back.",
  log: [
    "This ship's too weak for that crossing. We went at it twice, and both times the sea picked us up and put us back, like a cat off a fucking table.",
    "Same beach. Same gull. He's pretending he didn't see.",
  ],
  name: "Rim crossings",
  direction: "These are for sailing outward. The way home is always open.",
  range: `Rim crossings are rated from 1, beside Arcadia, to ${NEEDS.length - 1}, on the far side.`,
  ratings: NEEDS.slice(1).map((_, i) => i + 1),
  strakes: "the first set raises crossing fitness by one unless the hull is tarred",
  fit: (n: number) => (n === 0 ? "None" : n === 1 ? "1" : `1 to ${n}`),
  label: (n: number) => `Crossing ${n}.`,
  needs: (n: number) => `Crossing ${n}. Needs ${NEEDS[n]}.`,

  rough: (
    risk: "ahead" | "in",
    n: number,
    short: number,
    result: "fit" | "back" | "battered" = "battered",
  ): string =>
    risk === "ahead"
      ? `Rough water ahead. Crossing ${n}. ${crossingWords(result, short)}`
      : `Rough water. Crossing ${n}. The ship falls short by ${short}. The hull is wearing away. Make for the shallows.`,
  edge: (n: number) => [`ROUGH WATER · CROSSING ${n}`],
  legend: `Rim crossings 1–${NEEDS.length - 1} · dashed if out of reach`,
  ocean: "The ocean is too deep. Needs a frigate.",
};

export function crossingWords(result: "fit" | "battered" | "back", short: number) {
  if (result === "fit") return CROSSINGS.fitFor;
  if (result === "back") return CROSSINGS.back;
  return short === 1 ? CROSSINGS.battered : CROSSINGS.home;
}
