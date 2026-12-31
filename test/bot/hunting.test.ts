import { describe, expect, it } from "vitest";
import { play, type Report } from "../../src/bot/bot";

describe("a whole M3 game", () => {
  // One planet alone comes down to luck. Keep the same search through crew-1 to crew-12,
  // stopping at the second win. Each milestone can also be run on its own.
  // Nobody at home will fight, and an engine makes a skiff fit for the first crossing (O2b, P2).
  const played = new Map<number, Report>();
  it.each([1, 2])("goes on to win fights on a different planet, win %i", (needed) => {
    let won = 0;
    for (let n = 1; n <= 12 && won < needed; n++) {
      const report = played.get(n) ?? play(`crew-${n}`, ["muskets"], 2, 70, true, "steam");
      played.set(n, report);
      expect(report.stuck).toBeNull();
      if (report.fights.won > 0) won++;
    }
    expect(won).toBeGreaterThanOrEqual(needed);
  });
});
