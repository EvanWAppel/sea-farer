import { describe, expect, it } from "vitest";
import { HUSH } from "../../src/content/rim";
import { DISC } from "../../src/content/tuning";
import { calmAt, swim } from "../../src/sim/beasts";
import { dist, TAU } from "../../src/sim/geometry";
import { handlingOf, windOver } from "../../src/sim/handling";
import { canReturn, sailToward } from "../../src/sim/pilot";
import { ticksIn } from "../../src/sim/state";
import { addBeast, outThere } from "../helpers/edge";
import { run } from "../helpers/game";

describe("the hush", () => {
  it("takes nearly all of the wind out of where it is, and none from beyond", () => {
    const game = outThere("middling");
    const before = windOver(game, game.ship).strength;
    const hush = addBeast(game, "hush", 0);
    expect(calmAt(game, hush)).toBe(HUSH.wind);
    expect(windOver(game, game.ship).strength).toBeCloseTo(before * HUSH.wind);
    expect(calmAt(game, { x: hush.x + HUSH.reach + 1, y: hush.y })).toBe(1);
    const rim = calmAt(game, { x: hush.x + HUSH.reach * (1 - HUSH.rim / 2), y: hush.y });
    expect(rim).toBeCloseTo((1 + HUSH.wind) / 2);
  });

  it("leaves a boat its oars, so it can be rowed out of", () => {
    const game = outThere("middling");
    const hush = addBeast(game, "hush", 0);
    expect(handlingOf(game).thrust).toBeGreaterThan(HUSH.oars * 0.9);
    const to = { x: hush.x + 3000, y: hush.y };
    for (let i = 0; i < 20; i++) run(game, 10, sailToward(game, to));
    expect(game.ship.speed).toBeGreaterThan(10);
    expect(game.ship.speed).toBeLessThan(30);
    game.ship.x = hush.x + HUSH.reach;
    expect(handlingOf(game).thrust).toBe(0);
  });

  it("is never anywhere a ship couldn't row home from", () => {
    const game = outThere("middling");
    const far = DISC.radius - HUSH.between[1];
    for (let way = 0; way < 8; way++) {
      const [x, y] = [Math.cos((way / 8) * TAU), Math.sin((way / 8) * TAU)];
      Object.assign(game.ship, { x: x * far, y: y * far });
      game.beasts = [];
      addBeast(game, "hush", 0);
      expect(canReturn(game)).toBe(true);
    }
  });

  it("wanders, slowly, between its limits", () => {
    const game = outThere("middling");
    const hush = addBeast(game, "hush", 0, { until: game.tick + ticksIn(20) });
    const from = { x: hush.x, y: hush.y };
    for (let i = 0; i < 300; i++) swim(game);
    expect(dist(from, hush)).toBeCloseTo(HUSH.pace * 10, -1);
    for (const heading of [0, 1.5, 3, 4.5]) {
      hush.heading = heading;
      for (let i = 0; i < 20_000; i++) {
        game.tick++;
        swim(game);
      }
      const out = Math.hypot(hush.x, hush.y);
      expect(out).toBeGreaterThan(HUSH.between[0] - 168);
      expect(out).toBeLessThan(DISC.radius - HUSH.between[1] + 168);
    }
  });
});
