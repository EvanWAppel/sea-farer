import { expect, it } from "vitest";
import { depthAhead, depthRisk } from "../../src/sim/deeps";
import { pastEdge } from "../helpers/deeps";

it("only warns on about the last second of the current crossing, including under reduced power", () => {
  const game = pastEdge(-45);
  game.world.slack = 0;
  const { ship } = game;
  ship.speed = 25;
  expect(depthRisk(game)).toBe("none");
  ship.speed = 55;
  expect(depthRisk(game)).toBe("ahead");
  ship.heading += Math.PI;
  expect(depthRisk(game)).toBe("none");
  ship.heading -= Math.PI;
  ship.anchored = true;
  expect(depthAhead(game)).toBeNull();
  ship.anchored = false;
  ship.speed = 0;
  expect(depthAhead(game)).toBeNull();
});

it("does not warn several ship lengths away even at cruising speed", () => {
  const game = pastEdge(-260);
  game.ship.speed = 120;
  expect(depthRisk(game)).toBe("none");
});
