import { describe, expect, it } from "vitest";
import { findFault } from "../../src/sim/faults";
import { thePlanet } from "../../src/sim/frozen";
import { newGame } from "../../src/sim/game";
import { bandOf, bandOrHub, easyAtHub } from "../../src/sim/regions";
import { generateWorld, islandById } from "../../src/sim/world";
import { expectedBand } from "../helpers/difficulty";

describe("a sea's difficulty", () => {
  it("changes band at three and five even in the same ring", () => {
    const sea = thePlanet().world.regions.find((r) => r.ring === "rim");
    if (!sea) throw new Error("no rim sea");
    for (const [difficulty, expected] of [
      "easy",
      "easy",
      "easy",
      "middling",
      "middling",
      "hard",
      "hard",
      "hard",
      "hard",
      "hard",
    ].entries()) {
      const region = { ...sea, difficulty };
      expect(bandOf(region)).toBe(expected);
      expect(bandOrHub(region)).toBe(expected);
    }
  });

  it("follows the route on both generated and thawed planets", () => {
    for (const world of [generateWorld("bands"), thePlanet().world]) {
      const home = islandById(world, world.home).region;
      for (const region of world.regions) {
        const { id, ring } = region;
        expect(region.difficulty).toBe(
          ring === "rim"
            ? Math.min(Math.abs(id - home), 12 - Math.abs(id - home))
            : ring === "stopover"
              ? [2, 4, 5, 6, 2, 4, 5, 8, 8, 8, 8][id - 25]
              : { inner: 8, deep: 7, hub: 9 }[ring],
        );
        expect(bandOf(region)).toBe(ring === "hub" ? "hard" : expectedBand(region));
        expect(bandOrHub(region)).toBe(ring === "hub" ? "hub" : expectedBand(region));
        expect(easyAtHub(bandOrHub(region))).toBe(ring === "hub" ? "easy" : expectedBand(region));
      }
    }
  });

  it("rejects missing, fractional and out-of-range saved difficulties", () => {
    const game = newGame("bad difficulty");
    const [region] = game.world.regions;
    if (!region) throw new Error("no region");
    for (const difficulty of [undefined, -1, 1.5, 10]) {
      Object.assign(region, { difficulty });
      expect(findFault(game)).toBe("regions");
    }
  });
});
