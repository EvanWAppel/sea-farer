import { describe, expect, it } from "vitest";
import { newBot, think, wayRound } from "../../src/bot/bot";
import { DISC } from "../../src/content/tuning";
import { dist } from "../../src/sim/geometry";
import type { Site } from "../../src/sim/sites";
import { addHazard, outThere } from "../helpers/edge";

// `node scripts/edge.mjs` measures what trips to the rim pay.
describe("the bot and the hazards", () => {
  it("steers round one it knows about, on the side it is nearer to", () => {
    const game = outThere("middling");
    const { ship } = game;
    const to = { x: ship.x + 3000, y: ship.y };
    const hazard = addHazard(game, "light", 1500, 200);
    const by = wayRound(game, to);
    expect(by.y).toBeLessThan(ship.y);
    expect(dist(by, hazard)).toBeGreaterThan(hazard.reach);
    hazard.known = false;
    expect(wayRound(game, to)).toEqual(to);
  });

  it("never goes round on the side there is no coming back from", () => {
    const game = outThere();
    const { ship } = game;
    // Due east of the middle, sailing south, with the hazard a little nearer home than its way.
    Object.assign(ship, { x: DISC.radius - 4200, y: -1500 });
    const to = { x: ship.x, y: 1500 };
    const hazard = addHazard(game, "light", -100, 1500);
    const by = wayRound(game, to);
    expect(by.x).toBeLessThan(hazard.x);
    expect(Math.hypot(by.x, by.y)).toBeLessThan(DISC.radius - 3696);
  });

  it("goes straight if there is nothing in the way, or if it is where it is going", () => {
    const game = outThere("middling");
    const { ship } = game;
    const to = { x: ship.x + 3000, y: ship.y };
    addHazard(game, "light", 1500, 900);
    addHazard(game, "light", -900, 0);
    addHazard(game, "light", 4000, 0);
    addHazard(game, "light", 3000, 100);
    expect(wayRound(game, to)).toEqual(to);
  });

  it("doesn't work inside one", () => {
    const game = outThere("middling");
    const { x, y } = game.ship;
    const at = {
      region: game.region,
      island: null,
      stock: 20,
      max: 20,
      unease: 0,
      shutUntil: null,
      home: false,
    };
    const site = (id: number, off: number): Site => ({
      ...{ id, kind: "wreck", ...at, x: x + off, y, known: true },
    });
    game.world.sites = [site(0, 900), site(1, -1500)];
    game.ship.hold.provisions = 20;
    const goal = () => {
      const bot = newBot(["bunks", "hold", "muskets"]);
      think(game, bot);
      return bot.goal;
    };
    const before = goal();
    addHazard(game, "light", 900, 0);
    expect(before).not.toEqual(goal());
  });
});
