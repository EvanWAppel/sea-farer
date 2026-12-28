import { describe, expect, it } from "vitest";
import { newBot, play, think } from "../../src/bot/bot";
import { newGame } from "../../src/sim/game";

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
  }, 180_000);
});

describe("after losing a ship", () => {
  it("doesn't go back to look at what it was lost on the way to", () => {
    const game = newGame("campaign-1");
    for (const land of game.world.islands) land.seen = false;
    const bot = newBot(["muskets"]);
    think(game, bot);
    const first = bot.goal;
    expect(first?.for).toBe("look");
    think(game, bot);
    expect(bot.goal).toBe(first);
    game.losses++;
    think(game, bot);
    expect(bot.goal).toMatchObject({ for: "look" });
    expect(bot.goal?.at).not.toEqual(first?.at);
  });

  it("doesn't go round an island that has already cost it one", () => {
    const game = newGame("campaign-1");
    const bot = newBot(["muskets"]);
    const [island] = game.world.islands.filter((i) => i.id !== game.home);
    const { id, x, y } = island as { id: number; x: number; y: number };
    bot.goal = { for: "look", at: { x, y }, near: 200, island: id };
    game.losses++;
    think(game, bot);
    expect(bot.visited).toContain(id);
  });
});
