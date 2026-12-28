import { describe, expect, it } from "vitest";
import { play } from "../../src/bot/bot";

// `pnpm bot` measures balance over many planets. These only prove that the milestone can be played
// from an empty hold to an armed skiff, by the same orders a player gives.
describe("a whole M2 game", () => {
  it.each(["alpha", "beta", "gamma"])("ends with an armed skiff: %s", (seed) => {
    const report = play(seed, ["muskets"]);
    expect(report.stuck).toBeNull();
    expect(report.minutes[0]).toBeGreaterThan(8);
    expect(report.minutes[0]).toBeLessThan(60);
    expect(report.trips).toBeGreaterThanOrEqual(2);
  });
});

describe("a whole M3 game", () => {
  // One planet alone comes down to luck, and any new number would change which. So it tries planets
  // until it has seen enough.
  it("goes on to win fights, and to take a bigger ship on one planet or another", () => {
    let [won, bigger] = [0, 0];
    for (let n = 1; n <= 12 && (won < 3 || bigger < 1); n++) {
      const report = play(`crew-${n}`, ["muskets"], 2, 70, true);
      expect(report.stuck).toBeNull();
      if (report.fights.won > 0) won++;
      if (report.bigger !== null) bigger++;
    }
    expect(won).toBeGreaterThanOrEqual(3);
    expect(bigger).toBeGreaterThanOrEqual(1);
  }, 400_000);
});
