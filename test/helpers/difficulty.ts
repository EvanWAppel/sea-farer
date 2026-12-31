import type { Region } from "../../src/sim/world";
/** Independent expectations for the danger bands on either side of the disc. */
export function expectedBand({ difficulty }: { difficulty: number }) {
  return difficulty < 3 ? "easy" : difficulty < 5 ? "middling" : "hard";
}

export function seaOf(regions: readonly Region[], id: number): Region {
  const r = regions[id];
  if (!r) throw Error(`missing region ${id}`);
  return r;
}
