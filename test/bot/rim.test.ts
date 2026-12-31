import { describe, expect, it } from "vitest";
import { WANT } from "../../src/bot/campaign";
import { newLandlord, rule } from "../../src/bot/empire";
import { heed } from "../../src/bot/rim";
import { DISC } from "../../src/content/tuning";
import { windAt } from "../../src/sim/fields";
import { type Game, step } from "../../src/sim/game";
import { edgeRisk } from "../../src/sim/pilot";
import { ticksIn } from "../../src/sim/state";
import { outThere } from "../helpers/edge";
import { noPowers } from "../helpers/game";

/** A skiff so far out to the east, on a wind that blows that way. */
function out(share: number): Game {
  const game = outThere();
  noPowers(game);
  Object.assign(game.ship, {
    x: DISC.radius - 16800 * (1 - share),
    y: 0,
    heading: 0,
    speed: 100,
    sail: 2,
  });
  game.world.wind.heading -= windAt(game.world.wind, game.ship, 0).to;
  return game;
}

/** The first place on the way out with this risk. */
function where(risk: string): Game {
  for (let share = 0.5; share < 1; share += 0.002) {
    const game = out(share);
    if (edgeRisk(game) === risk) return game;
  }
  throw new Error(`never ${risk}`);
}

describe("a ship near the rim", () => {
  it("turns back while it can, and anchors when it can't", () => {
    expect(heed(out(0.4))).toBeNull();
    expect(heed(where("near"))?.map((o) => o.type)).toContain("rudder");
    expect(heed(where("last"))).toEqual([{ type: "anchor", down: true }]);
  });

  it("stays at anchor until the wind lets it back, and for more than a lull", () => {
    const waits = (share: number, wind = 0) => {
      const game = out(share);
      game.ship.anchored = true;
      game.world.wind.heading += wind;
      return [edgeRisk(game), heed(game)?.length === 0];
    };
    expect(waits(0.87)).toEqual(["none", true]);
    expect(waits(0.87, Math.PI)).toEqual(["none", false]);
    expect(waits(0.85)).toEqual(["none", false]);
  });

  it("makes for the middle from farther out than anything it wants", () => {
    const game = out(0.85);
    Object.assign(game.ship, { heading: Math.PI });
    expect(edgeRisk(game)).toBe("none");
    expect(heed(game)).not.toBeNull();
    game.ship.x = DISC.radius - 3024;
    expect(heed(game)).toBeNull();
  });

  it("is seen to before anything else a campaign has in mind", () => {
    const game = where("last");
    game.ship.gear = ["muskets"];
    const me = newLandlord(WANT);
    // It has done its arming.
    me.armer.plan = [];
    expect(rule(game, me)).toEqual([{ type: "anchor", down: true }]);
  });

  it("keeps a ship at anchor there, wherever it would sooner be", () => {
    const game = out(0.9);
    Object.assign(game.ship, { anchored: true, sail: 0, speed: 0, gear: ["muskets"] });
    game.ship.hold.provisions = 8;
    const me = newLandlord(WANT);
    me.armer.plan = [];
    me.errand = { why: "look", island: null, site: null, at: { x: 0, y: 0 } };
    const sets = () => {
      for (let i = 0; i < 400 && game.ship.anchored; i++) step(game, rule(game, me));
      return !game.ship.anchored;
    };
    expect(sets()).toBe(false);
    game.world.wind.heading += Math.PI;
    expect(sets()).toBe(true);
  });

  it("isn't lost over it on the way to somewhere a campaign wants to look at", () => {
    const game = out(0.7);
    game.ship.hold.provisions = 60;
    game.ship.gear = ["muskets"];
    const me = newLandlord(WANT);
    me.armer.plan = [];
    const at = { x: DISC.radius - 3360, y: 0 };
    for (const end = game.tick + ticksIn(1); game.tick < end; ) {
      me.errand = { why: "look", island: null, site: null, at };
      step(game, rule(game, me));
      for (let i = 1; i < 5; i++) step(game, []);
    }
    expect(game.losses).toBe(0);
  });
});
