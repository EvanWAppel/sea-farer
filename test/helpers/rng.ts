import type { Rng } from "../../src/sim/rng";

/** Make the next numbers from the generator come out low, so everything hits. */
export function luckyRng(test: (rng: Rng) => boolean): Rng {
  for (let s = 0; s < 100_000; s++) if (test({ s })) return { s };
  throw new Error("no luck at all");
}
