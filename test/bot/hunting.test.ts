import { describe, expect, it } from "vitest";
import { play, type Report } from "../../src/bot/bot";
import { HULLS } from "../../src/content/hulls";
import { type Game, newGame } from "../../src/sim/game";
import { islandById } from "../../src/sim/world";
import { anchorBy } from "../helpers/game";

/** Armed, in a cutter, off a port in the next sea. Nobody hostile comes to the home one (P2). */
function abroad(seed: string): Game {
  const game = newGame(seed);
  const { world, ship } = game;
  const port = world.ports
    .map((p) => islandById(world, p.island))
    .find((i) => world.regions[i.region]?.difficulty === 1);
  if (!port) throw new Error("no port in the next sea");
  Object.assign(ship, { kind: "cutter", hands: HULLS.cutter.maxHands, gear: ["muskets"] });
  ship.hold.provisions = 20;
  game.coin = 60;
  anchorBy(game, port);
  game.region = port.region;
  return game;
}

describe("a hunter in the next sea", () => {
  // One planet alone comes down to luck. Keep the same search through crew-1 to crew-12,
  // stopping at the second win. Each milestone can also be run on its own.
  const played = new Map<number, Report>();
  it.each([1, 2])("goes on to win fights on a different planet, win %i", (needed) => {
    let won = 0;
    for (let n = 1; n <= 12 && won < needed; n++) {
      const seed = `crew-${n}`;
      const report =
        played.get(n) ?? play(seed, ["muskets"], 2, 40, true, "sail", null, abroad(seed));
      played.set(n, report);
      expect(report.stuck).toBeNull();
      if (report.fights.won > 0) won++;
    }
    expect(won).toBeGreaterThanOrEqual(needed);
  });
});
