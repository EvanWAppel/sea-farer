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
  // One planet alone comes down to luck, and any new number would change which.
  it("goes on to win a fight more often than not, and to take a bigger ship now and then", () => {
    const reports = [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
      play(`crew-${n}`, ["muskets"], 2, 70, true),
    );
    expect(reports.map((r) => r.stuck)).toEqual(reports.map(() => null));
    expect(reports.filter((r) => r.fights.won > 0).length).toBeGreaterThanOrEqual(5);
    expect(reports.filter((r) => r.bigger !== null).length).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
