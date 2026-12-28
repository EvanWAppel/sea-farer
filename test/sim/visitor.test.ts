import { describe, expect, it } from "vitest";
import { VISITOR } from "../../src/content/rim";
import { DAY_SECONDS, DAYLIGHT, SITES, TICKS_PER_SECOND } from "../../src/content/tuning";
import { type Game, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { parseSave, writeSave } from "../../src/sim/save";
import { isRich, siteInReach } from "../../src/sim/sites";
import { isNight, secondsOf, ticksIn } from "../../src/sim/state";
import { outThere } from "../helpers/edge";
import { ofType, run } from "../helpers/game";

/** Out at the rim in the morning, stepped until an island turns up. */
function visited(): Game {
  for (let s = 1; s < 4000; s++) {
    const game = outThere();
    // Just before a slow step, early in the day.
    game.tick = Math.ceil(ticksIn(4.05) / 15) * 15 - 1;
    game.rng = { s: s * 7919 };
    step(game, []);
    if (game.beasts[0]?.kind === "visitor") return game;
  }
  throw new Error("it never came");
}
const morning = visited();
const fresh = () => {
  const game = structuredClone(morning);
  const [beast] = game.beasts;
  if (!beast) throw new Error("it is gone");
  return { game, beast };
};
/** The same, with the ship at anchor beside it and known to be there. */
const beside = () => {
  const { game, beast } = fresh();
  beast.known = true;
  Object.assign(game.ship, { x: beast.x + 60, y: beast.y, anchored: true, speed: 0, hands: 5 });
  return { game, beast };
};
const toDusk = (game: Game, ticks: number) => {
  game.tick = (game.beasts[0]?.until as number) - ticks;
};

describe("the island that isn't", () => {
  it("turns up out of sight in the morning, for the day, and is rich", () => {
    const { game, beast } = fresh();
    expect(dist(beast, game.ship)).toBeGreaterThan(2000);
    expect(isNight({ ...game, tick: beast.until - 30 })).toBe(false);
    expect(isNight({ ...game, tick: beast.until + 30 })).toBe(true);
    expect((secondsOf({ ...game, tick: beast.until }) / DAY_SECONDS) % 1).toBeCloseTo(DAYLIGHT, 2);
    const site = game.world.sites.at(-1);
    expect(site).toMatchObject({ id: beast.site, x: beast.x, y: beast.y, island: null });
    expect(site && isRich(site)).toBe(true);
  });

  it("can be worked like anywhere else, and saved in the middle of it", () => {
    const { game, beast } = beside();
    game.ship.anchored = false;
    run(game, 1, [{ type: "anchor", down: true }]);
    expect(game.work?.site).toBe(beast.site);
    const again = parseSave(writeSave(game));
    for (const g of [game, again]) run(g, 5 * TICKS_PER_SECOND);
    expect(again).toEqual(game);
    const site = siteInReach(game);
    expect(site && site.stock < site.max).toBe(true);
    // It isn't a place the chart should remember.
    expect(site?.known).toBe(false);
  });

  it("says it is going a while before it does", () => {
    const { game } = beside();
    toDusk(game, ticksIn(VISITOR.warns) + 20);
    expect(ofType(run(game, 10), "beast-leaving")).toEqual([]);
    expect(ofType(run(game, 30), "beast-leaving")).toHaveLength(1);
    expect(ofType(run(game, 60), "beast-leaving")).toEqual([]);
  });

  it("takes whoever is still at anchor there some of the way, unhurt", () => {
    const { game, beast } = beside();
    run(game, 1, [{ type: "work", on: true }]);
    const from = { x: game.ship.x, y: game.ship.y };
    const { hull, rig, hands } = game.ship;
    toDusk(game, 5);
    expect(ofType(run(game, 20), "carried-off")).toHaveLength(1);
    const far = dist(from, game.ship);
    expect(far).toBeGreaterThan(VISITOR.carries[0] - 100);
    expect(far).toBeLessThan(VISITOR.carries[1] + 100);
    expect(game.ship).toMatchObject({ hull, rig, hands, anchored: false });
    expect(game.beasts).toEqual([]);
    expect(game.work).toBeNull();
    expect(game.world.sites.some((s) => s.id === beast.site)).toBe(false);
  });

  it("goes without anybody who has put to sea, or was never near", () => {
    const near = beside().game;
    near.ship.anchored = false;
    const far = beside().game;
    far.ship.x += SITES.reach + 100;
    for (const game of [near, far]) {
      const { x } = game.ship;
      toDusk(game, 5);
      const events = run(game, 20);
      expect(ofType(events, "carried-off")).toEqual([]);
      expect(ofType(events, "beast-gone")).toEqual([{ type: "beast-gone", beast: "visitor" }]);
      expect(Math.abs(game.ship.x - x)).toBeLessThan(30);
      expect(game.world.sites).toEqual([]);
    }
  });
});
