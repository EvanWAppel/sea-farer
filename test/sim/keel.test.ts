import { describe, expect, it } from "vitest";
import { FITTINGS } from "../../src/content/fittings";
import { DISC } from "../../src/content/tuning";
import { windAt } from "../../src/sim/fields";
import { barToFit } from "../../src/sim/fittings";
import { TAU } from "../../src/sim/geometry";
import { handlingOf } from "../../src/sim/handling";
import { canReturn, edgeRisk } from "../../src/sim/pilot";
import { weather } from "../../src/sim/rim";
import { addHazard, outThere } from "../helpers/edge";
import { ofType, run } from "../helpers/game";

/** Off by itself, this far out, in a cutter with or without the keel. */
function cutter(share: number, keel: boolean, way = 0) {
  const game = outThere();
  const at = {
    x: (DISC.radius - 16800 * (1 - share)) * Math.cos(way),
    y: (DISC.radius - 16800 * (1 - share)) * Math.sin(way),
  };
  Object.assign(game.ship, at, { kind: "cutter", hands: 6, gear: keel ? ["keel"] : [] });
  game.world.wind.heading -= windAt(game.world.wind, game.ship, 0).to;
  return game;
}

/** Where there is no way back from, on average around the disc. */
const limit = (keel: boolean) => {
  let sum = 0;
  for (let way = 0; way < 8; way++) {
    let share = 0.7;
    while (share < 1 && canReturn(cutter(share, keel, (way / 8) * TAU))) share += 0.01;
    sum += share / 8;
  }
  return sum;
};

describe("a deeper keel", () => {
  it("goes in anything bigger than a skiff", () => {
    const { ship } = cutter(0.7, false);
    expect(barToFit(ship, "keel")).toBeNull();
    expect(barToFit({ ...ship, kind: "skiff" }, "keel")).not.toBeNull();
  });

  it("gives the current less to hold on to, and costs speed and turning", () => {
    const [bare, fitted] = [handlingOf(cutter(0.7, false)), handlingOf(cutter(0.7, true))];
    expect(fitted.current).toBeCloseTo(FITTINGS.keel.effects.current);
    expect(fitted.speed).toBeLessThan(bare.speed);
    expect(fitted.turn).toBeLessThan(bare.turn);
  });

  it("halves what hazards do", () => {
    const burnt = (keel: boolean) => {
      const game = cutter(0.7, keel);
      addHazard(game, "light", -300, 0);
      Object.assign(game, { tick: 0 });
      game.ship.sail = 2;
      for (let i = 0; i < 30; i++) weather(game);
      return 100 - game.ship.rig;
    };
    expect(burnt(true)).toBeCloseTo(burnt(false) / 2);
  });

  it("puts the point of no return further out, and not beyond the edge", () => {
    expect(limit(true)).toBeGreaterThan(limit(false) + 0.02);
    expect(limit(true)).toBeLessThan(0.98);
  });

  it("is warned later, by the same rule, and can still go over", () => {
    const risks = (keel: boolean) => {
      const game = cutter(0.8, keel, Math.PI / 2);
      Object.assign(game.ship, { sail: 2, heading: Math.PI / 2, speed: 110 });
      game.world.wind.heading += Math.PI / 2;
      const seen: Record<string, number> = {};
      const events = [];
      for (let s = 0; s < 45 * 30 && game.losses === 0; s++) {
        seen[edgeRisk(game)] ??= Math.hypot(game.ship.x, game.ship.y) / DISC.radius;
        events.push(...run(game, 1));
      }
      expect(ofType(events, "lost-over-rim")).toHaveLength(1);
      return seen;
    };
    const [bare, fitted] = [risks(false), risks(true)];
    expect(Object.keys(fitted)).toContain("near");
    expect(Object.keys(fitted)).toContain("lost");
    expect(fitted.lost).toBeGreaterThanOrEqual(bare.lost as number);
  });
});
