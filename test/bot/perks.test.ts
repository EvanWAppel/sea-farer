import { describe, expect, it } from "vitest";
import { newBot, think } from "../../src/bot/bot";
import { layDown } from "../../src/bot/captains";
import { climb } from "../../src/bot/climb";
import { isPointless, newLandlord, newProject, rule } from "../../src/bot/empire";
import { canPay } from "../../src/bot/outlook";
import { pickPerk } from "../../src/bot/perks";
import { CAPTAINS } from "../../src/content/captains";
import { GOOD_IDS } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { LEVELS } from "../../src/content/levels";
import { PERK_PAIRS } from "../../src/content/perks";
import { mostCaptains } from "../../src/sim/captains";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { type Game, obey, step } from "../../src/sim/game";
import { anchorHome } from "../helpers/game";
import { commission } from "../helpers/routes";
import { bareGame, hold, islandsOut } from "../helpers/upkeep";

const atLevel = (level: number): Game => Object.assign(bareGame(), { xp: xpFor(level) });

describe("a bot with a choice to make", () => {
  it("makes every one it has, one at a time, and is refused none of them", () => {
    const game = atLevel(TOP_LEVEL);
    for (let perk = pickPerk(game); perk; perk = pickPerk(game))
      expect(obey(game, perk)).toEqual([]);
    expect(game.perks).toEqual(PERK_PAIRS.map(({ of }) => of[0]));
    expect(pickPerk(atLevel(1))).toBeNull();
  });

  it("wants nothing to do with the wind while it has an engine", () => {
    const game = atLevel(7);
    game.perks = PERK_PAIRS.slice(0, 5).map(({ of }) => of[0]);
    expect(pickPerk(game)).toEqual({ type: "perk", id: "close" });
    game.ship.drive = "steam";
    expect(pickPerk(game)).toEqual({ type: "perk", id: "helm" });
  });

  it("does so before it goes on with anything, whichever bot it is", () => {
    const pick = { type: "perk", id: "hands" };
    expect(think(atLevel(2), newBot(["muskets"]))).toEqual([pick]);
    const me = newLandlord({ islands: 0, ways: [], builds: [] });
    const game = atLevel(2);
    game.ship.gear = ["muskets"];
    expect(rule(game, me)).toEqual([pick]);
    step(game, rule(game, me));
    expect(rule(game, me)).not.toContainEqual(pick);
  });
});

describe("a bot with as many captains as its level allows", () => {
  it("lays down nothing for another", () => {
    const game = atLevel(1);
    anchorHome(game);
    for (const good of GOOD_IDS) game.stores[good] = 60;
    for (const id of islandsOut(game, "inner").slice(0, CAPTAINS.islands)) hold(game, id);
    commission(game, game.home);
    expect(layDown(game, 8)).toMatchObject({ type: "build-ship" });
    while (game.captains.length < mostCaptains(game)) commission(game, game.home);
    expect(layDown(game, 8)).toBeNull();
    game.xp = xpFor(3);
    expect(layDown(game, 8)).toMatchObject({ type: "build-ship" });
  });
});

describe("a trader's next ship", () => {
  const want = { islands: 0, ways: [], builds: [], trades: true };
  const { needs } = HULLS.cutter;

  it("is the next one up, once there is the coin and the level for it", () => {
    const game = atLevel(2);
    game.ship.gear = ["muskets"];
    const me = newLandlord(want);
    expect(newProject(game, me)).toBeNull();
    game.coin = 1000;
    expect(newProject(game, me)).toMatchObject({ what: "ship", hull: "cutter", needs });
    game.xp = 0;
    expect(newProject(game, me)).toBeNull();
    // Home alone can't build anything over a sloop.
    Object.assign(game, { xp: xpFor(TOP_LEVEL) });
    game.ship.kind = "sloop";
    expect(newProject(game, me)).toBeNull();
  });

  it("is given up once it has it, or it is on the way", () => {
    const game = atLevel(2);
    Object.assign(game, { coin: 1000 });
    game.ship.gear = ["muskets"];
    const me = newLandlord(want);
    const project = newProject(game, me);
    if (!project) throw new Error("it wants nothing");
    expect(isPointless(game, me, project)).toBe(false);
    game.jobs = [{ hull: "cutter", called: "On The Slip", ticks: 100 }];
    expect(isPointless(game, me, project)).toBe(true);
    // Nor does it want another while that one is building.
    expect(newProject(game, newLandlord(want))).toBeNull();
    game.jobs = [];
    game.ship.kind = "cutter";
    expect(isPointless(game, me, project)).toBe(true);
  });

  it("can be paid for in coin, in what it takes, or in anything else there is to sell", () => {
    const game = atLevel(1);
    Object.assign(game, { coin: 0 });
    expect(canPay(game, needs)).toBe(false);
    game.stores = { ...game.stores, ...needs };
    expect(canPay(game, needs)).toBe(true);
    game.stores.planks -= 1;
    expect(canPay(game, needs)).toBe(false);
    // A plank bought is 7.5, and an ore sold is 3.2.
    game.stores.ore = 2;
    expect(canPay(game, needs)).toBe(false);
    game.stores.ore = 3;
    expect(canPay(game, needs)).toBe(true);
  });
});

it("a climb writes down the first time of everything, and can be played by another table of levels", () => {
  const usual = [...LEVELS.from];
  const plain = climb("climb", "trader", [1, 3]);
  expect(plain.xp).toHaveLength(2);
  expect(plain.xp[1]).toBeGreaterThan(plain.xp[0] as number);
  expect(plain.had.skiff?.day).toBeLessThan(0.1);
  expect(plain.levels[0]?.xp).toBeGreaterThanOrEqual(xpFor(2));
  expect(plain.refused).toEqual([]);
  const slow = climb(
    "climb",
    "trader",
    [1],
    usual.map((xp) => xp * 1000),
  );
  expect(slow.levels[0]).toBeNull();
  expect([...LEVELS.from]).toEqual(usual);
}, 60_000);
