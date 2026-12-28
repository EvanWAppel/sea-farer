import { describe, expect, it } from "vitest";
import { play } from "../../src/bot/bot";

// Slow, so it has a file to itself: files are run side by side.
describe("a whole M3 game", () => {
  // One planet alone comes down to luck, and any new number would change which. So it tries planets
  // until it has seen enough. `pnpm bot 12 muskets 2 hunt` says how often it goes well, and how
  // often it ends in a bigger ship, which takes longer than there is here.
  it("goes on to win fights on one planet and another", () => {
    let won = 0;
    for (let n = 1; n <= 12 && won < 2; n++) {
      const report = play(`crew-${n}`, ["muskets"], 2, 70, true);
      expect(report.stuck).toBeNull();
      if (report.fights.won > 0) won++;
    }
    expect(won).toBeGreaterThanOrEqual(2);
  }, 180_000);
});
