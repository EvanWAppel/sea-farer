import { describe, expect, it } from "vitest";
import { FIELD } from "../../src/content/battle";
import { ANSWERS } from "../../src/content/hub";
import { DISC } from "../../src/content/tuning";
import { fieldAround } from "../../src/sim/field";
import { currentAt, windAt } from "../../src/sim/fields";
import { type Game, step } from "../../src/sim/game";
import { canReturn, edgeRisk } from "../../src/sim/pilot";
import { canAnchor } from "../../src/sim/sailing";
import { addBoat } from "../helpers/fight";
import { calmWind, gameAt, openSea } from "../helpers/game";

const SLOW = ANSWERS.slow.current;
/** Drifting this share of the way to the rim, with this much of the current left. */
function adrift(share: number, slack: number): Game {
  const game = calmWind(openSea(gameAt({ x: DISC.radius - 16800 * (1 - share), y: 0 }, Math.PI)));
  game.world.slack = slack;
  game.world.wind.heading -= windAt(game.world.wind, game.ship, 0).to;
  return game;
}
const speedOf = ({ x, y }: { x: number; y: number }) => Math.hypot(x, y);

describe("a sea that runs slower", () => {
  it("runs at that share of its speed everywhere, the same way", () => {
    for (const at of [
      { x: 9000, y: -4000 },
      { x: 0, y: DISC.radius },
    ]) {
      const [whole, slow] = [1, SLOW].map((slack) => currentAt({ slack }, at));
      expect(slow?.x).toBeCloseTo((whole?.x as number) * SLOW);
      expect(slow?.y).toBeCloseTo((whole?.y as number) * SLOW);
    }
  });

  it("carries the player and other boats less far", () => {
    const drifted = (slack: number) => {
      const game = adrift(0.8, slack);
      const boat = addBoat(game, "trader", { sail: 0, speed: 0 });
      const at = [game.ship, boat.ship].map(({ x, y }) => ({ x, y }));
      // They have been near each other for a while before the sea changes its mind.
      game.world.slack = 1;
      step(game, []);
      Object.assign(boat.ship, { ...at[1], speed: 0, sail: 0 });
      Object.assign(game.ship, at[0]);
      game.world.slack = slack;
      step(game, []);
      return [game.ship, boat.ship].map((s, i) =>
        speedOf({ x: s.x - (at[i]?.x ?? 0), y: s.y - (at[i]?.y ?? 0) }),
      );
    };
    const [whole, slow] = [drifted(1), drifted(SLOW)];
    expect(slow[0]).toBeCloseTo((whole[0] as number) * SLOW, 3);
    expect(slow[1]).toBeCloseTo((whole[1] as number) * SLOW, 3);
  });

  it("lets a ship anchor and turn back nearer the rim, and says so in the warnings", () => {
    const near = Array.from({ length: 81 }, (_, i) => 0.8 + i / 400).map(
      (share) => [adrift(share, 1), adrift(share, SLOW)] as const,
    );
    const better = near.filter(
      ([whole, slow]) => edgeRisk(whole) !== "none" && edgeRisk(slow) === "none",
    );
    expect(better.length).toBeGreaterThan(0);
    const held = near.filter(([whole, slow]) => {
      // With the wind behind it, the anchor and the sail both get it back.
      for (const game of [whole, slow]) game.world.wind.heading += Math.PI;
      const can = ({ world, ship }: Game) => canAnchor(world, ship);
      return !can(whole) && can(slow) && !canReturn(whole) && canReturn(slow);
    });
    expect(held.length).toBeGreaterThan(0);
  });

  it("moves ships about less often in a fight", () => {
    const every = (slack: number) => {
      const game = adrift(0.9, slack);
      const { drift } = fieldAround(game, game.ship, { x: game.ship.x + 100, y: 0 });
      return drift?.every ?? Number.POSITIVE_INFINITY;
    };
    expect(speedOf(currentAt({ slack: 1 }, { x: DISC.radius - 1680, y: 0 }))).toBeGreaterThan(
      FIELD.slack,
    );
    expect(every(SLOW)).toBeGreaterThan(every(1));
  });
});
