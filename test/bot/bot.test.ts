import { describe, expect, it } from "vitest";
import { newBot, play, safe, think } from "../../src/bot/bot";
import { HULLS } from "../../src/content/hulls";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { tooDeepAt } from "../../src/sim/deeps";
import { draftBetween } from "../../src/sim/depths";
import { newGame, step } from "../../src/sim/game";
import { islandById } from "../../src/sim/world";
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

describe("where it will go", () => {
  it("is anywhere its hull can sail to, and nowhere else", () => {
    const game = newGame("campaign-1");
    const home = islandById(game.world, game.home);
    const open = () => game.world.islands.filter((i) => i.region !== 0 && safe(i, game));
    // A skiff has its own cluster, and nothing across deep water.
    const near = open();
    expect(near.length).toBeGreaterThan(7);
    for (const { region } of near) expect(region).toBe(home.region);
    Object.assign(game.ship, { kind: "sloop", hands: HULLS.sloop.minHands });
    const far = open();
    expect(new Set(far.map((i) => i.region)).size).toBeGreaterThan(8);
    for (const i of far) expect(draftBetween(game.world, home, i)).not.toBe("ocean");
  });

  it("never takes it out of its depth, from an empty hold to an armed skiff", () => {
    const game = newGame("campaign-2");
    const bot = newBot(["muskets"]);
    let [ticks, wet] = [0, 0];
    while (!game.ship.gear.includes("muskets") && game.tick < 3 * 3600 * TICKS_PER_SECOND) {
      step(game, think(game, bot));
      for (let i = 1; i < 5; i++) step(game, []);
      ticks++;
      if (tooDeepAt(game) > 0) wet++;
    }
    expect(game.ship.gear).toContain("muskets");
    expect(wet / ticks).toBeLessThan(0.02);
  });
});

describe("after losing a ship", () => {
  it("doesn't go back to look at what it was lost on the way to", () => {
    const game = newGame("campaign-1");
    // In something that can cross to another region, or there would be nowhere else to look.
    Object.assign(game.ship, { kind: "sloop", hands: HULLS.sloop.minHands });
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
