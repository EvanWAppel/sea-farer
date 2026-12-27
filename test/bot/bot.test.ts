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
  it.each(["crew-18", "crew-28"])("goes on to fight, and to take a bigger ship: %s", (seed) => {
    const report = play(seed, ["muskets"], 2, 70, true);
    expect(report.stuck).toBeNull();
    expect(report.fights.won).toBeGreaterThan(0);
    expect(report.bigger).not.toBeNull();
  });
});
