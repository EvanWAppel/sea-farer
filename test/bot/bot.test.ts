import { describe, expect, it } from "vitest";
import { newBot, play, think } from "../../src/bot/bot";
import { newGame } from "../../src/sim/game";
import { anchorAt, siteOf } from "../helpers/game";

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

  it.each(["steam", "solar"] as const)("can be started, and got as far, with %s", (drive) => {
    const report = play("alpha", ["muskets"], 2, 60, false, drive);
    expect(report.stuck).toBeNull();
    expect(report.minutes[0]).toBeGreaterThan(8);
    expect(report.minutes[0]).toBeLessThan(60);
  });
});

describe("at anchor beside what it came for", () => {
  it("goes back to work, if something has stopped it", () => {
    const game = newGame("campaign-1");
    const site = siteOf(game, "ore");
    anchorAt(game, site);
    Object.assign(site, { known: true, stock: site.max, unease: 0 });
    const bot = newBot(["muskets"]);
    bot.goal = { for: "site", site: site.id, at: { x: game.ship.x, y: game.ship.y } };
    game.work = null;
    expect(think(game, bot)).toEqual([{ type: "work", on: true }]);
  });
});

describe("after losing a ship", () => {
  it("doesn't go back to look at what it was lost on the way to", () => {
    const game = newGame("campaign-1");
    for (const land of game.world.islands) land.seen = false;
    // Nor home's own sites, which would be somewhere to go before looking for any.
    for (const site of game.world.sites) site.known = false;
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
