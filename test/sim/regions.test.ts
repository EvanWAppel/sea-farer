import { describe, expect, it } from "vitest";
import { BONUS_IDS, BONUSES, type BonusId, REGION, STABILITY } from "../../src/content/holdings";
import { LEVELS } from "../../src/content/levels";
import { SITES } from "../../src/content/tuning";
import type { Game } from "../../src/sim/game";
import { handlingFor, handlingOf } from "../../src/sim/handling";
import { bonusOf, controls, hasBonus, heldIn, raidShare, regionOf } from "../../src/sim/regions";
import { passSites } from "../../src/sim/sites";
import { appetiteOf, forcesOn } from "../../src/sim/stability";
import type { Holding } from "../../src/sim/state";
import { ofType } from "../helpers/game";
import { addSite, bareGame, hold, islandsIn, pass } from "../helpers/upkeep";

/** Hold this many islands in a region, looked after well enough to stay as they are. */
function take(game: Game, region: number, count: number): Holding[] {
  return islandsIn(game, region)
    .slice(0, count)
    .map((id) => {
      const held = hold(game, id, { garrison: 6, buildings: ["hall"] });
      held.stores.provisions = 50;
      return held;
    });
}

/** A region away from home that gives this. */
function regionGiving(game: Game, bonus: BonusId): number {
  const home = regionOf(game, game.home);
  const region = game.world.regions.find(
    (r) => r.ring !== "hub" && r.ring !== "deep" && r.id !== home && bonusOf(r.id) === bonus,
  );
  if (!region) throw new Error(`nowhere gives ${bonus}`);
  return region.id;
}

/** The same planet twice: just short of controlling the region that gives this, and controlling it. */
function without(bonus: BonusId) {
  const make = (count: number) => {
    const game = bareGame();
    const region = regionGiving(game, bonus);
    const held = take(game, region, count);
    return { game, region, held: held[0] as Holding };
  };
  return { before: make(REGION.hold - 1), after: make(REGION.hold) };
}

describe("controlling a region", () => {
  it("takes enough islands in it, not only somewhere", () => {
    const game = bareGame();
    const region = regionGiving(game, "tithe");
    take(game, regionGiving(game, "watch"), 2);
    take(game, region, REGION.hold - 1);
    expect(heldIn(game, region)).toBe(REGION.hold - 1);
    expect(controls(game, region)).toBe(false);
    hold(game, islandsIn(game, region)[5] as number);
    expect(heldIn(game, region)).toBe(REGION.hold);
    expect(controls(game, region)).toBe(true);
  });

  it("counts home", () => {
    const game = bareGame();
    const region = regionOf(game, game.home);
    expect(heldIn(game, region)).toBe(1);
    expect(controls(game, region)).toBe(false);
    take(game, region, REGION.hold - 1);
    expect(controls(game, region)).toBe(true);
  });

  it("doesn't count an island in unrest, though it is still held", () => {
    const game = bareGame();
    const region = regionGiving(game, "tithe");
    const [held] = take(game, region, REGION.hold);
    (held as Holding).stage = "unrest";
    expect(heldIn(game, region)).toBe(REGION.hold);
    expect(controls(game, region)).toBe(false);
  });

  it("is lost when unrest starts, and won back when it ends, and both are said once", () => {
    const game = bareGame();
    const region = regionGiving(game, "tithe");
    const [held] = take(game, region, REGION.hold) as [Holding];
    pass(game, 1);
    Object.assign(held, { stage: "raids", stability: STABILITY.falls.unrest - 1 });
    const had = game.xp;
    const down = pass(game, 0.1);
    expect(ofType(down, "region-lost")).toEqual([{ type: "region-lost", region }]);
    // Losing it teaches nothing. Holding it again earns what holding it first did, once.
    expect(game.xp).toBe(had);
    held.stability = STABILITY.falls.unrest + STABILITY.relief;
    const up = pass(game, 0.1);
    expect(ofType(up, "region-won")).toEqual([{ type: "region-won", region }]);
    expect(game.xp - had).toBe(LEVELS.earns.region);
    expect(ofType([...down, ...up], "stage")).toHaveLength(2);
    pass(game, 1);
    expect(game.xp - had).toBe(LEVELS.earns.region);
  });

  it("counts home when it is lost, too", () => {
    const game = bareGame();
    const region = regionOf(game, game.home);
    const [held] = take(game, region, REGION.hold - 1) as [Holding];
    pass(game, 1);
    Object.assign(held, { stage: "raids", stability: STABILITY.falls.unrest - 1 });
    expect(ofType(pass(game, 0.1), "region-lost")).toEqual([{ type: "region-lost", region }]);
  });

  it("is lost with an island, unless unrest lost it already", () => {
    const game = bareGame();
    const region = regionGiving(game, "tithe");
    const [held] = take(game, region, REGION.hold) as [Holding];
    Object.assign(held, { stability: 0, garrison: 0, buildings: [], meal: 1 });
    held.stores.provisions = 0;
    const events = pass(game, STABILITY.notice * 4 + 0.5);
    expect(ofType(events, "holding-lost")).toHaveLength(1);
    expect(ofType(events, "region-lost")).toEqual([{ type: "region-lost", region }]);
    expect(controls(game, region)).toBe(false);
  });

  it("steadies the islands in it", () => {
    const { before, after } = without("watch");
    const region = (c: typeof before) =>
      forcesOn(c.game, c.held).find((f) => f.what === "region")?.by;
    expect(region(before)).toBeUndefined();
    expect(region(after)).toBe(STABILITY.region);
  });
});

describe("what a region gives", () => {
  it("is fixed by the planet, and each thing is given somewhere", () => {
    const { regions } = bareGame().world;
    const given = new Set(regions.filter((r) => r.ring !== "hub").map((r) => bonusOf(r.id)));
    expect(given.size).toBe(BONUS_IDS.length);
  });

  it("is given only for control of that region", () => {
    const { before, after } = without("larder");
    expect(hasBonus(before.game, before.region, "larder")).toBe(false);
    expect(hasBonus(after.game, after.region, "larder")).toBe(true);
    expect(hasBonus(after.game, after.region, "watch")).toBe(false);
  });

  it("can be speed, for the player, in those waters", () => {
    const { before, after } = without("pilots");
    const speed = ({ game, region }: typeof before) => {
      game.region = region;
      return handlingOf(game).speed;
    };
    const { ship } = after.game;
    const plain = handlingFor(ship, false).speed;
    expect(speed(before)).toBeCloseTo(plain, 9);
    expect(speed(after)).toBeCloseTo(plain * BONUSES.pilots.speed, 9);
    after.game.region = after.region + 1;
    expect(handlingOf(after.game).speed).toBeCloseTo(plain, 9);
    // An engine has pilots to thank as well, and has no speed from the wind for them to add to.
    for (const { game } of [before, after]) game.ship.drive = "nuclear";
    const push = ({ game, region }: typeof before) => {
      game.region = region;
      return handlingOf(game).thrust;
    };
    expect(push(after) / push(before)).toBeCloseTo(BONUSES.pilots.speed, 9);
  });

  it("can be sites that recover faster", () => {
    const { before, after } = without("growth");
    const grown = ({ game, held }: typeof before) => {
      addSite(game, held.island, "ore");
      const [elsewhere] = islandsIn(game, regionGiving(game, "watch"));
      addSite(game, elsewhere as number, "ore");
      for (const site of game.world.sites) site.stock = 0;
      passSites(game, 1);
      return game.world.sites.map((s) => s.stock);
    };
    const usual = 20 / SITES.recovers;
    expect(grown(before)).toEqual([usual, usual]);
    expect(grown(after)).toEqual([usual * BONUSES.growth.recovers, usual]);
    expect(grown(without("larder").after)).toEqual([usual, usual]);
  });

  it("can be smaller appetites", () => {
    const { before, after } = without("larder");
    const usual = appetiteOf(before.game, before.held).perDay;
    expect(appetiteOf(after.game, after.held).perDay).toBeCloseTo(
      usual * BONUSES.larder.appetite,
      9,
    );
    pass(before.game, 4);
    pass(after.game, 4);
    const eaten = (h: Holding) => 50 - h.stores.provisions + h.meal;
    expect(eaten(after.held)).toBeCloseTo(eaten(before.held) * BONUSES.larder.appetite, 6);
  });

  it("can be islands that settle faster", () => {
    const { before, after } = without("calm");
    const calm = (c: typeof before) => forcesOn(c.game, c.held).find((f) => f.what === "calm")?.by;
    expect(calm(before)).toBeUndefined();
    expect(calm(after)).toBe(BONUSES.calm.stability);
    const drift = forcesOn(after.game, after.held).reduce((sum, f) => sum + f.by, 0);
    pass(after.game, 1);
    expect(after.held.stability).toBeCloseTo(75 + drift, 6);
  });

  it("can be coin", () => {
    const { before, after } = without("tithe");
    const paid = ({ game }: typeof before) => {
      const had = game.coin;
      pass(game, 2);
      return game.coin - had;
    };
    expect(paid(before)).toBe(0);
    expect(paid(after)).toBe(2 * BONUSES.tithe.coin);
  });

  it("can be weaker raids, there and nowhere else", () => {
    const { before, after } = without("watch");
    expect(raidShare(before.game, before.region)).toBe(1);
    expect(raidShare(after.game, after.region)).toBe(BONUSES.watch.raids);
    expect(raidShare(after.game, after.region + 1)).toBe(1);
  });
});
