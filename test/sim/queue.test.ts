import { deepStrictEqual } from "node:assert/strict";
import { describe, expect, it } from "vitest";
import { DRIVE_IDS, type DriveId, REFIT_IDS, REFITS } from "../../src/content/drives";
import { FITTINGS } from "../../src/content/fittings";
import {
  GOOD_IDS,
  GOODS,
  type Goods,
  RECIPE_IDS,
  RECIPES,
  type Recipe,
} from "../../src/content/goods";
import { HARBOUR_LEVELS } from "../../src/content/harbour";
import { SUPPLY } from "../../src/content/holdings";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { CATEGORIES, LEVELS, QUEUE } from "../../src/content/levels";
import { newName } from "../../src/sim/boats";
import { capacity, noGoods, weightOf } from "../../src/sim/cargo";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { findFault } from "../../src/sim/faults";
import { type Command, type Game, type GameEvent, newGame, obey } from "../../src/sim/game";
import { depotHere, depotOn } from "../../src/sim/holdings";
import {
  categoryOf,
  daysLeft,
  enqueue,
  hullsOrdered,
  inHand,
  offerHere,
  roomOn,
  specOf,
  takenOn,
  waitingOn,
} from "../../src/sim/queue";
import { next, pick, seedRng } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import { type Item, type Job, type Refusal, ticksIn } from "../../src/sim/state";
import { awayYard, gameAtHome, gameAtYard, layDown } from "../helpers/fleet";
import { anchorHome, ofType, run } from "../helpers/game";
import { levelAt, setHome } from "../helpers/harbour";
import { finishWork, queuesOf, seasoned } from "../helpers/queue";

const DAY = ticksIn(1);
const refusal = (why: Refusal): GameEvent[] => [{ type: "refused", why }];
const craft = (recipe: keyof typeof RECIPES): Command => ({ type: "craft", recipe });
const build = (hull: keyof typeof HULLS): Command => ({ type: "build-ship", hull });
const improve: Command = { type: "improve" };
const refit = (drive: DriveId): Command => ({ type: "refit", drive });

/** The order that puts an item on the queue. */
function orderFor(item: Item): Command {
  if ("recipe" in item) return craft(item.recipe);
  if ("hull" in item) return build(item.hull);
  return "drive" in item ? refit(item.drive) : improve;
}

/** An order that must be refused, and change nothing. */
function expectRefusal(game: Game, order: Command, why: Refusal): void {
  const before = structuredClone(game);
  expect(obey(game, order)).toEqual(refusal(why));
  deepStrictEqual(game, before);
}

/** At anchor at home, as experienced as anybody gets, with plenty of everything in the stores. */
function richHome(level: number = TOP_LEVEL): Game {
  const game = gameAtHome("queue");
  game.xp = xpFor(level);
  game.industry.push({ island: game.home, warehouses: 6, collectors: [] });
  for (const good of GOOD_IDS) game.stores[good] = 400;
  return game;
}

/** The queue of the place the ship is at. */
function here(game: Game) {
  const depot = depotHere(game);
  if (!depot) throw new Error("no queue here");
  return depot;
}

/** What is on a queue, by name. */
const named = (jobs: readonly Job[]) =>
  jobs.map((job) =>
    "recipe" in job
      ? job.recipe
      : "hull" in job
        ? job.hull
        : "drive" in job
          ? job.drive
          : `level ${job.level}`,
  );

/** Every item there is to make. */
const ITEMS: Item[] = [
  ...RECIPE_IDS.map((recipe) => ({ recipe })),
  ...HULL_IDS.map((hull) => ({ hull })),
  ...REFIT_IDS.map((drive) => ({ drive })),
  ...HARBOUR_LEVELS.slice(1).map((_, i) => ({ level: i + 2 })),
];

describe("what goes on a queue", () => {
  it("has a level and a size, each kind of thing in its own range", () => {
    for (const item of ITEMS) {
      const { level, spaces } = specOf(item);
      expect(
        Number.isInteger(level) && level >= 1 && level <= TOP_LEVEL,
        JSON.stringify(item),
      ).toBe(true);
      expect(Number.isInteger(spaces) && spaces >= 1, JSON.stringify(item)).toBe(true);
    }
    const sizes = (ids: readonly (keyof typeof RECIPES)[]) => ids.map((id) => RECIPES[id].spaces);
    const made = (what: "good" | "gear") => RECIPE_IDS.filter((id) => what in RECIPES[id].makes);
    // Refined goods take one space. A fitting takes two, and guns three.
    expect(new Set(sizes(made("good")))).toEqual(new Set([1]));
    expect(sizes(["sails", "hold", "strakes", "muskets"])).toEqual([2, 2, 2, 2]);
    expect(sizes(["guns", "chaser"])).toEqual([3, 3]);
    expect(new Set(sizes(made("gear")))).toEqual(new Set([2, 3]));
    expect(HULL_IDS.map((id) => HULLS[id].spaces)).toEqual([2, 3, 5, 7, 9, 12]);
    expect(HARBOUR_LEVELS.slice(1).map((l) => l.spaces)).toEqual([3, 5, 7, 9]);
  });

  it("needs the level the plan gives it: hulls, home, and recipes by how late they come", () => {
    expect(HULL_IDS.map((id) => HULLS[id].level)).toEqual([1, 2, 3, 5, 7, 9]);
    expect(HARBOUR_LEVELS.map((l) => l.level)).toEqual([1, 2, 4, 6, 8]);
    // What a new game needs to get anywhere is there from the start: the first refined goods, the
    // first upgrades and muskets.
    for (const id of ["planks", "canvas", "metal", "hold", "bunks", "sails", "muskets"] as const)
      expect(RECIPES[id].level, id).toBe(1);
    // Nothing is made of what can't be made yet.
    const first = (good: string) =>
      Math.min(
        ...RECIPE_IDS.filter((id) => {
          const { makes }: Recipe = RECIPES[id];
          return "good" in makes && makes.good === good;
        }).map((id) => RECIPES[id].level),
      );
    for (const id of RECIPE_IDS)
      for (const good of Object.keys(RECIPES[id].needs))
        if (Number.isFinite(first(good)))
          expect(RECIPES[id].level).toBeGreaterThanOrEqual(first(good));
  });

  it("fits in the room there is at the level it needs, every one of them", () => {
    for (const item of ITEMS) {
      const { level, spaces } = specOf(item);
      expect(spaces, JSON.stringify(item)).toBeLessThanOrEqual(QUEUE.room(level));
    }
    // And the room only ever grows.
    for (let level = 1; level < TOP_LEVEL; level++)
      expect(QUEUE.room(level + 1)).toBeGreaterThan(QUEUE.room(level));
    expect(QUEUE.room(1)).toBe(6);
  });

  it("is under one tab of the workshop", () => {
    for (const item of ITEMS) expect(CATEGORIES).toContain(categoryOf(item));
    expect(categoryOf({ recipe: "planks" })).toBe("refined");
    expect(categoryOf({ recipe: "sails" })).toBe("fittings");
    expect(categoryOf({ recipe: "muskets" })).toBe("weapons");
    expect(categoryOf({ recipe: "guns" })).toBe("weapons");
    expect(categoryOf({ hull: "skiff" })).toBe("boats");
    expect(categoryOf({ level: 2 })).toBe("home");
    // Whatever arms a ship is a weapon, and nothing else is.
    for (const id of RECIPE_IDS) {
      const { makes }: Recipe = RECIPES[id];
      if ("gear" in makes)
        expect(categoryOf({ recipe: id }) === "weapons").toBe(FITTINGS[makes.gear].slot === "arms");
    }
  });
});

describe("a queue", () => {
  it("takes the same recipe as often as it is asked, and the goods for each as it is put on", () => {
    const game = richHome();
    const { timber } = RECIPES.planks.needs;
    game.stores = noGoods({ timber: timber * 3 + 1 });
    for (let i = 0; i < 3; i++) expect(obey(game, craft("planks"))).toEqual([]);
    expect(game.stores.timber).toBe(1);
    expect(game.jobs).toEqual(
      Array.from({ length: 3 }, () => ({ recipe: "planks", ticks: RECIPES.planks.days * DAY })),
    );
    expectRefusal(game, craft("planks"), "short");
    expect(findFault(game)).toBeNull();
  });

  it("makes things in order, and an item's days only pass while it is in hand", () => {
    const game = richHome();
    for (const id of ["planks", "canvas", "metal"] as const) obey(game, craft(id));
    const days = (id: keyof typeof RECIPES) => RECIPES[id].days * DAY;
    run(game, 100);
    expect(game.jobs.map((job) => job.ticks)).toEqual([
      days("planks") - 100,
      days("canvas"),
      days("metal"),
    ]);
    expect(named(inHand(here(game)))).toEqual(["planks"]);
    expect(named(waitingOn(depotHere(game) ?? { jobs: [], benches: 1 }))).toEqual([
      "canvas",
      "metal",
    ]);
    // The first is finished and handed over, and the second is begun the tick after.
    expect(ofType(finishWork(game), "job-done")).toEqual([{ type: "job-done", recipe: "planks" }]);
    expect(named(game.jobs)).toEqual(["canvas", "metal"]);
    run(game, 10);
    expect(game.jobs.map((job) => job.ticks)).toEqual([days("canvas") - 10, days("metal")]);
    expect(daysLeft(game.jobs[1] as Job)).toBe(RECIPES.metal.days);
  });

  it("isn't held up by something that is made and waiting for the ship", () => {
    const game = richHome();
    obey(game, craft("sails"));
    obey(game, craft("planks"));
    Object.assign(game.ship, { x: game.ship.x + 4000, anchored: false });
    game.boats = [];
    const [sails] = game.jobs;
    if (!sails) throw new Error("nothing queued");
    sails.ticks = 1;
    expect(ofType(run(game, 31), "job-done")).toEqual([]);
    // The sails are made and still there. The planks are thirty ticks on.
    expect(game.jobs).toEqual([
      { recipe: "sails", ticks: 0 },
      { recipe: "planks", ticks: RECIPES.planks.days * DAY - 30 },
    ]);
    const [, planks] = game.jobs;
    if (!planks) throw new Error("nothing behind it");
    planks.ticks = 1;
    run(game, 5);
    expect(game.jobs.map((job) => job.ticks)).toEqual([0, 0]);
    // Both are handed over when the ship is back.
    anchorHome(game);
    expect(ofType(run(game, 1), "job-done").map((e) => e.recipe)).toEqual(["sails", "planks"]);
    expect(game.jobs).toEqual([]);
    expect(game.ship.gear).toContain("sails");
  });

  it.each([
    [1, 1],
    [2, 1],
    [3, 1],
    [4, 2],
    [5, 3],
  ])("at home at level %i is worked at %i at once (T-H22)", (level, benches) => {
    const game = richHome();
    setHome(game, level);
    expect(depotOn(game, game.home)?.benches).toBe(benches);
    expect(levelAt(level).benches).toBe(benches);
    for (let i = 0; i < 4; i++) obey(game, craft("planks"));
    run(game, 10);
    const whole = RECIPES.planks.days * DAY;
    expect(game.jobs.map((job) => whole - job.ticks)).toEqual(
      [0, 1, 2, 3].map((i) => (i < benches ? 10 : 0)),
    );
    expect(inHand(here(game))).toHaveLength(benches);
  });

  it("on an island of the player's is worked one at a time, however big home is", () => {
    const { game, holding } = gameAtYard(["workshop"]);
    setHome(game, HARBOUR_LEVELS.length);
    expect(depotOn(game, holding.island)?.benches).toBe(QUEUE.benches);
    expect(QUEUE.benches).toBe(1);
    holding.stores.timber = 40;
    for (let i = 0; i < 3; i++) expect(obey(game, craft("planks"))).toEqual([]);
    run(game, 10);
    const whole = RECIPES.planks.days * DAY;
    expect(holding.jobs.map((job) => whole - job.ticks)).toEqual([10, 0, 0]);
  });

  it("promises the benches in the words for the levels that bring them", () => {
    const [, , , port, great] = HARBOUR_LEVELS;
    expect(port?.about).toMatch(/second bench/i);
    expect(great?.about).toMatch(/third bench/i);
    for (const { about } of HARBOUR_LEVELS) expect(about).not.toMatch(/on order/i);
  });
});

describe("room on a queue", () => {
  it("is four spaces and two more for every level", () => {
    for (let level = 1; level <= TOP_LEVEL; level++) {
      expect(QUEUE.room(level)).toBe(4 + 2 * level);
      expect(roomOn({ xp: xpFor(level) })).toBe(4 + 2 * level);
    }
  });

  it("is all there is: simple things can be queued many times, and bigger ones fewer", () => {
    const game = richHome(1);
    for (let i = 0; i < 6; i++) expect(obey(game, craft("planks"))).toEqual([]);
    expectRefusal(game, craft("planks"), "queue-full");
    expectRefusal(game, build("skiff"), "queue-full");
    game.jobs = [];
    for (let i = 0; i < 3; i++) expect(obey(game, craft("muskets"))).toEqual([]);
    expectRefusal(game, craft("planks"), "queue-full");
    expect(takenOn(game.jobs)).toBe(roomOn(game));
    // A level more is two spaces more.
    game.xp = xpFor(2);
    expect(obey(game, craft("planks"))).toEqual([]);
    expect(obey(game, craft("canvas"))).toEqual([]);
    expectRefusal(game, craft("planks"), "queue-full");
  });

  it("is each place's own", () => {
    const { game, holding } = gameAtYard(["workshop", "harbour"]);
    game.xp = xpFor(1);
    holding.stores.timber = 99;
    game.jobs = Array.from({ length: 6 }, () => ({ recipe: "planks", ticks: 50 }) as const);
    for (let i = 0; i < 6; i++) expect(obey(game, craft("planks"))).toEqual([]);
    expectRefusal(game, craft("planks"), "queue-full");
  });

  it("is still taken by what is made and hasn't been put down", () => {
    const game = richHome(1);
    game.jobs = [
      { recipe: "sails", ticks: 0 },
      { recipe: "hold", ticks: 0 },
    ];
    Object.assign(game.ship, { anchored: false });
    game.ship.anchored = true;
    expect(takenOn(game.jobs)).toBe(4);
    obey(game, craft("planks"));
    obey(game, craft("planks"));
    expectRefusal(game, craft("planks"), "queue-full");
  });

  it("says that it is full before it says the goods are short, and a level before either", () => {
    const game = richHome(1);
    game.stores = noGoods();
    game.jobs = Array.from({ length: 6 }, () => ({ recipe: "planks", ticks: 50 }) as const);
    expectRefusal(game, craft("planks"), "queue-full");
    expectRefusal(game, craft("storm"), "level");
    expectRefusal(game, build("cutter"), "level");
    expectRefusal(game, improve, "level");
  });
});

describe("the player's level", () => {
  it.each(RECIPE_IDS)("is needed to make %s, and nothing more", (id) => {
    const { level } = RECIPES[id];
    const game = richHome(level);
    expect(obey(game, craft(id))).toEqual([]);
    if (level === 1) return;
    const green = richHome(level - 1);
    green.xp = xpFor(level) - 0.001;
    expectRefusal(green, craft(id), "level");
  });

  it.each(HARBOUR_LEVELS.slice(1).map((l, i) => [i + 2, l.level]))(
    "is needed to bring home up to level %i: %i",
    (to, level) => {
      const game = richHome(level);
      setHome(game, to - 1);
      game.xp = xpFor(level) - 0.001;
      expectRefusal(game, improve, "level");
      game.xp = xpFor(level);
      expect(obey(game, improve)).toEqual([]);
    },
  );

  it("isn't asked of a ship that is taken or bought, only of one that is built", () => {
    const game = richHome(1);
    const frigate = { ...game.ship, kind: "frigate" as const, hands: 0, gear: [] };
    game.laidUp = [{ called: "Prize", ship: frigate, island: game.home, ready: 0, how: "kept" }];
    game.ship.hands = 3;
    expect(obey(game, { type: "take-ship", which: 0 })).toEqual([]);
    expect(game.ship.kind).toBe("frigate");
    expectRefusal(game, build("cutter"), "level");
  });
});

describe("boats and home on the same queue", () => {
  it("wait their turn like anything else, at the place they were ordered", () => {
    const game = richHome();
    expect(obey(game, craft("planks"))).toEqual([]);
    expect(obey(game, build("cutter"))).toEqual([]);
    expect(obey(game, improve)).toEqual([]);
    expect(obey(game, craft("muskets"))).toEqual([]);
    expect(named(game.jobs)).toEqual(["planks", "cutter", "level 2", "muskets"]);
    expect(game.jobs.map((job) => job.ticks)).toEqual(
      [RECIPES.planks, HULLS.cutter, levelAt(2), RECIPES.muskets].map((it) => it.days * DAY),
    );
    run(game, 20);
    // One thing at a time (D-078).
    expect(game.jobs.map((job) => specOf(job).days * DAY - job.ticks)).toEqual([20, 0, 0, 0]);
    expect(findFault(game)).toBeNull();
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("are finished as they always were: a hull is launched, a level is reached", () => {
    const game = richHome();
    obey(game, build("cutter"));
    obey(game, improve);
    const [hull] = game.jobs;
    if (!hull || !("hull" in hull)) throw new Error("no hull on the queue");
    expect(ofType(finishWork(game), "launched")).toEqual([
      { type: "launched", called: hull.called, hull: "cutter", island: game.home },
    ]);
    expect(game.laidUp).toMatchObject([{ called: hull.called, how: "kept", ship: { hands: 0 } }]);
    expect(named(game.jobs)).toEqual(["level 2"]);
    expect(ofType(finishWork(game), "improved")).toEqual([{ type: "improved", level: 2 }]);
    expect(game.harbour.level).toBe(2);
    expect(game.jobs).toEqual([]);
  });

  it("takes one step up at home at a time, and only on home's own queue", () => {
    const game = richHome();
    expect(obey(game, improve)).toEqual([]);
    expectRefusal(game, improve, "improving");
    // Even with the first one made and gone.
    finishWork(game);
    expect(obey(game, improve)).toEqual([]);
    expect(named(game.jobs)).toEqual(["level 3"]);

    const { game: away, holding } = gameAtYard(["workshop", "harbour"]);
    for (const good of GOOD_IDS) holding.stores[good] = SUPPLY.room;
    expectRefusal(away, improve, "not-home");
    expect(offerHere(away)?.can.home).toEqual([]);
    expect(offerHere(away)?.next.home).toEqual([]);
  });

  it("keeps a berth for every hull on the queue, so that none is launched into no room", () => {
    const { game, holding } = gameAtYard();
    holding.stores = noGoods({ planks: 99, canvas: 99 });
    let built = 0;
    while (obey(game, build("skiff")).length === 0) built++;
    expect(built).toBeGreaterThan(0);
    expectRefusal(game, build("skiff"), "no-room");
    for (let i = 0; i < built; i++) finishWork(game);
    expect(game.laidUp).toHaveLength(built);
    expect(holding.jobs).toEqual([]);
    expectRefusal(game, build("skiff"), "no-room");
    expect(findFault(game)).toBeNull();
  });

  it("gives a hull its name when it is ordered, and no two the same", () => {
    const game = richHome();
    obey(game, build("skiff"));
    obey(game, build("skiff"));
    const names = game.jobs.map((job) => "called" in job && job.called);
    expect(new Set([...names, game.called]).size).toBe(3);
    for (const name of names) expect(name).toMatch(/\w/);
  });
});

describe("a hull on any queue", () => {
  it("keeps its name from being given to another", () => {
    const { game, holding } = gameAtYard();
    // The same draw every time, so the same name unless it is taken.
    const draw = () => newName(game, seedRng("names"));
    const first = draw();
    expect(draw()).toBe(first);
    holding.jobs = [{ hull: "skiff", called: first, ticks: DAY }];
    expect(hullsOrdered(game)).toEqual(holding.jobs);
    expect(draw()).not.toBe(first);
    holding.jobs = [];
    expect(draw()).toBe(first);
    // At home's too, among whatever else is on it.
    const hull: Job = { hull: "cutter", called: first, ticks: DAY };
    game.jobs = [{ recipe: "planks", ticks: 5 }, hull, { level: 2, ticks: DAY }];
    expect(hullsOrdered(game)).toEqual([hull]);
    expect(draw()).not.toBe(first);
    // Both at once, home's first.
    const other: Job = { hull: "skiff", called: draw(), ticks: DAY };
    holding.jobs = [other];
    expect(hullsOrdered(game)).toEqual([hull, other]);
    expect([first, other.called]).not.toContain(draw());
  });

  it("ordered on an island and at home never share a name, however many are built", () => {
    const { game, holding } = gameAtYard();
    holding.stores = noGoods({ planks: 99, canvas: 99 });
    expect(obey(game, build("skiff"))).toEqual([]);
    const [ordered] = hullsOrdered(game);
    if (!ordered) throw new Error("nothing ordered");
    // Every draw there could be gives some name, and never that one.
    for (let seed = 0; seed < 400; seed++)
      expect(newName(game, seedRng(`again ${seed}`))).not.toBe(ordered.called);
  });
});

describe("moving what waits", () => {
  const queued = () => {
    const game = richHome();
    for (const id of ["planks", "canvas", "metal", "muskets"] as const) obey(game, craft(id));
    return game;
  };
  const move = (from: number, to: number): Command => ({ type: "move-job", from, to });

  it("puts it anywhere among the others that wait", () => {
    const game = queued();
    expect(obey(game, move(3, 1))).toEqual([]);
    expect(named(game.jobs)).toEqual(["planks", "muskets", "canvas", "metal"]);
    expect(obey(game, move(1, 3))).toEqual([]);
    expect(named(game.jobs)).toEqual(["planks", "canvas", "metal", "muskets"]);
    expect(obey(game, move(2, 2))).toEqual([]);
    expect(named(game.jobs)).toEqual(["planks", "canvas", "metal", "muskets"]);
    expect(findFault(game)).toBeNull();
  });

  it("leaves what is in hand where it is, and nothing goes ahead of it", () => {
    const game = queued();
    expectRefusal(game, move(0, 2), "started");
    expectRefusal(game, move(2, 0), "started");
    setHome(game, 4);
    // With two benches, the second is in hand as well.
    expectRefusal(game, move(1, 3), "started");
    expectRefusal(game, move(3, 1), "started");
    expect(obey(game, move(3, 2))).toEqual([]);
  });

  it("is for what is on the queue here, and not for what is made", () => {
    const game = queued();
    for (const which of [-1, 4, 1.5, Number.NaN]) {
      expectRefusal(game, move(which, 1), "not-now");
      expectRefusal(game, move(1, which), "not-now");
    }
    (game.jobs[0] as Job).ticks = 0;
    game.jobs[0] = { recipe: "sails", ticks: 0 };
    game.ship.anchored = false;
    expectRefusal(game, move(2, 3), "not-in-port");
    game.ship.anchored = true;
    expectRefusal(game, move(0, 2), "not-now");
  });
});

describe("taking something off a queue", () => {
  const off = (which: number): Command => ({ type: "take-off", which });

  it.each(ITEMS.map((item) => [JSON.stringify(item), item] as const))(
    "gives back everything %s cost",
    (_, item) => {
      const game = richHome();
      if ("level" in item) setHome(game, item.level - 1);
      else setHome(game, HARBOUR_LEVELS.length);
      const before = structuredClone(game.stores);
      // One for every bench there could be, so that the next is nobody's yet.
      for (let i = 0; i < 3; i++) obey(game, craft("planks"));
      const paid = structuredClone(game.stores);
      if ("drive" in item && item.drive === "sail") game.ship.drive = "steam";
      const part = "drive" in item ? REFITS[item.drive].part : null;
      if (part) game.locker.push(part);
      if ("drive" in item && item.drive !== "sail") {
        // An engine from an old queue is still refundable.
        const depot = depotHere(game);
        if (!depot) throw Error("no depot");
        if (part) game.locker.pop();
        enqueue(game, depot, item);
      } else expect(obey(game, orderFor(item))).toEqual([]);
      expect(game.stores).not.toEqual(paid);
      expect(obey(game, off(3))).toEqual(part ? [{ type: "part-saved", gear: part }] : []);
      expect(game.stores).toEqual(paid);
      expect(game.locker).toEqual(part ? [part] : []);
      expect(named(game.jobs)).toEqual(["planks", "planks", "planks"]);
      expect(before.timber - paid.timber).toBe(3 * RECIPES.planks.needs.timber);
      expect(findFault(game)).toBeNull();
    },
  );

  it("isn't for what is in hand, which can only be abandoned, or for what is made", () => {
    const game = richHome();
    obey(game, craft("planks"));
    obey(game, craft("canvas"));
    expectRefusal(game, off(0), "started");
    for (const which of [-1, 2, 0.5]) expectRefusal(game, off(which), "not-now");
    game.jobs.unshift({ recipe: "sails", ticks: 0 });
    game.ship.anchored = false;
    expectRefusal(game, off(2), "not-in-port");
    game.ship.anchored = true;
    expectRefusal(game, off(0), "not-now");
    expect(obey(game, off(2))).toEqual([]);
  });

  it("puts what the stores have no room for in the hold, and stays put if that is full too", () => {
    const { game, holding } = gameAtYard(["workshop"]);
    const { needs } = RECIPES.muskets;
    holding.stores = noGoods(needs);
    holding.jobs = [{ recipe: "planks", ticks: 50 }];
    expect(obey(game, craft("muskets"))).toEqual([]);
    expect(holding.stores).toEqual(noGoods());
    // The stores have filled up since, but for one of each.
    for (const good of Object.keys(needs) as (keyof Goods)[])
      holding.stores[good] = SUPPLY.room - 1;
    const full = structuredClone(holding.stores);
    game.ship.kind = "brig";
    expect(obey(game, off(1))).toEqual([]);
    for (const [good, n] of Object.entries(needs) as [keyof Goods, number][]) {
      expect(holding.stores[good]).toBe(SUPPLY.room);
      expect(game.ship.hold[good]).toBe(n - 1);
    }
    expect(named(holding.jobs)).toEqual(["planks"]);

    // With no room aboard either, it stays on the queue and nothing moves.
    holding.stores = structuredClone(full);
    holding.jobs.push({ recipe: "muskets", ticks: RECIPES.muskets.days * DAY });
    game.ship.kind = "skiff";
    game.ship.hold = noGoods();
    while (weightOf({ ...game.ship.hold, timber: game.ship.hold.timber + 1 }) <= capacity(game))
      game.ship.hold.timber += 1;
    expectRefusal(game, off(1), "no-room");
  });
});

describe("taking something off a queue whose stores hold more than their room", () => {
  const off = (which: number): Command => ({ type: "take-off", which });
  const { timber } = RECIPES.planks.needs;
  const weight = timber * GOODS.timber.weight;

  /** Two lots of planks queued on an island whose stores have since been left with too much timber, and this much room aboard. */
  function overfull(room: number) {
    const { game, holding } = gameAtYard(["workshop"]);
    holding.stores = noGoods({ timber: 2 * timber });
    expect(obey(game, craft("planks"))).toEqual([]);
    expect(obey(game, craft("planks"))).toEqual([]);
    // As a save may be: left holding more than its room (a raid's spoils, a storehouse lost).
    holding.stores.timber = SUPPLY.room + 10;
    game.ship.hold = noGoods();
    game.ship.hold.fibre = (capacity(game) - room) / GOODS.fibre.weight;
    expect(capacity(game) - weightOf(game.ship.hold)).toBe(room);
    expect(findFault(game)).toBeNull();
    return { game, holding };
  }

  it("asks room aboard for what comes back, and for no more than that", () => {
    const { game, holding } = overfull(weight);
    expect(obey(game, off(1))).toEqual([]);
    // None of it fits in the stores, which are left as they were. All of it is aboard.
    expect(holding.stores.timber).toBe(SUPPLY.room + 10);
    expect(game.ship.hold.timber).toBe(timber);
    expect(weightOf(game.ship.hold)).toBe(capacity(game));
    expect(named(holding.jobs)).toEqual(["planks"]);
    expect(findFault(game)).toBeNull();
  });

  it("is refused with any less room than that, and nothing moves", () => {
    const { game } = overfull(weight - 1);
    expectRefusal(game, off(1), "no-room");
  });
});

describe("abandoning what is in hand", () => {
  const abandon = (which: number): Command => ({ type: "abandon-job", which });

  it("gives nothing back, and the next thing is begun", () => {
    const game = richHome();
    obey(game, build("cutter"));
    obey(game, craft("planks"));
    const stores = structuredClone(game.stores);
    const hold = structuredClone(game.ship.hold);
    expect(obey(game, abandon(0))).toEqual([]);
    expect([game.stores, game.ship.hold]).toEqual([stores, hold]);
    expect(named(game.jobs)).toEqual(["planks"]);
    expect(game.laidUp).toEqual([]);
    run(game, 5);
    expect(game.jobs[0]?.ticks).toBe(RECIPES.planks.days * DAY - 5);
  });

  it("is only for what is in hand, here", () => {
    const game = richHome();
    obey(game, craft("planks"));
    obey(game, craft("canvas"));
    expectRefusal(game, abandon(1), "not-now");
    for (const which of [-1, 2, 0.5]) expectRefusal(game, abandon(which), "not-now");
    game.jobs.unshift({ recipe: "sails", ticks: 0 });
    expectRefusal(game, abandon(0), "not-now");
    game.ship.anchored = false;
    expectRefusal(game, abandon(1), "not-in-port");
    game.ship.anchored = true;
    expect(obey(game, abandon(1))).toEqual([]);
    expect(named(game.jobs)).toEqual(["sails", "canvas"]);
  });
});

describe("what a place has on offer", () => {
  const names = (list: { item: Item }[] | undefined) =>
    (list ?? []).map(({ item }) =>
      "recipe" in item
        ? item.recipe
        : "hull" in item
          ? item.hull
          : "drive" in item
            ? item.drive
            : `level ${item.level}`,
    );

  it("is nothing where there is no queue", () => {
    const game = newGame("offer");
    game.ship.anchored = false;
    expect(offerHere(game)).toBeNull();
  });

  it("is what the player's level can make, and what the next will bring, by tab", () => {
    const game = richHome(1);
    const offer = offerHere(game);
    expect(Object.keys(offer?.can ?? {})).toEqual([...CATEGORIES]);
    expect(Object.keys(offer?.next ?? {})).toEqual([...CATEGORIES]);
    expect(names(offer?.can.refined)).toEqual(["planks", "canvas", "metal"]);
    expect(names(offer?.can.boats)).toEqual(["skiff"]);
    expect(names(offer?.next.boats)).toEqual(["cutter"]);
    expect(names(offer?.can.home)).toEqual([]);
    expect(names(offer?.next.home)).toEqual(["level 2"]);
    expect(names(offer?.can.weapons)).toEqual(["muskets"]);
    expect(names(offer?.next.weapons)).toEqual(["guns", "grapnels"]);
    // Gadgets are found, not made, so far.
    expect(offer?.can.gadgets).toEqual([]);
    expect(offer?.next.gadgets).toEqual([]);
  });

  it.each(Array.from({ length: TOP_LEVEL }, (_, i) => i + 1))(
    "at level %i lists everything up to that level, the level above, and nothing further off",
    (level) => {
      const game = richHome(level);
      const offer = offerHere(game);
      if (!offer) throw new Error("nothing on offer at home");
      const can = CATEGORIES.flatMap((c) => offer.can[c]);
      const next = CATEGORIES.flatMap((c) => offer.next[c]);
      for (const { level: needs, bar } of can) {
        expect(needs).toBeLessThanOrEqual(level);
        expect(bar).not.toBe("level");
      }
      for (const { level: needs, bar, item } of next) {
        expect(needs).toBe(level + 1);
        // Nothing of the next level can be queued. A hull may be barred by something else first.
        expect(bar, JSON.stringify(item)).not.toBeNull();
      }
      const made = [
        ...RECIPE_IDS.map((id) => RECIPES[id]),
        ...HULL_IDS.map((id) => HULLS[id]),
        // Home offers sails alone, already fitted.
      ];
      // Home is at a landing, so its one step up is to a jetty.
      const step = Number(levelAt(2).level <= level);
      expect(can).toHaveLength(made.filter((it) => it.level <= level).length + step);
      expect(next).toHaveLength(
        made.filter((it) => it.level === level + 1).length + Number(levelAt(2).level === level + 1),
      );
      for (const offered of [...can, ...next]) {
        expect(offered.spaces).toBe(specOf(offered.item).spaces);
        expect(offered.level).toBe(specOf(offered.item).level);
      }
    },
  );

  it("says what stands in the way of each, as the order would", () => {
    const game = richHome(3);
    game.stores = noGoods(RECIPES.planks.needs);
    const offer = offerHere(game);
    const all = CATEGORIES.flatMap((c) => [...(offer?.can[c] ?? []), ...(offer?.next[c] ?? [])]);
    const bars: Record<string, Refusal | null> = Object.fromEntries(
      all.map((o) => [names([o])[0], o.bar]),
    );
    expect(bars).toMatchObject({
      planks: null,
      canvas: "short",
      skiff: "short",
      cutter: "short",
      "level 2": "short",
    });
    // Two levels off, and not listed at all.
    expect(Object.keys(bars)).not.toContain("brig");
    expect(Object.keys(bars)).toContain("copper");
    for (const { item, bar } of all) {
      const copy = structuredClone(game);
      expect(obey(copy, orderFor(item)), JSON.stringify(item)).toEqual(bar ? refusal(bar) : []);
    }
  });

  it("is only what the place can make: recipes with a workshop, hulls with a harbour", () => {
    const bare = gameAtYard([]);
    expect(CATEGORIES.flatMap((c) => offerHere(bare.game)?.can[c] ?? [])).toEqual([]);
    const works = gameAtYard(["workshop"]);
    expect(names(offerHere(works.game)?.can.boats)).toEqual([]);
    expect(names(offerHere(works.game)?.can.refined)).toEqual(["planks", "canvas", "metal"]);
    const slip = awayYard(2, ["harbour"]);
    expect(names(offerHere(slip.game)?.can.refined)).toEqual([]);
    const drives = DRIVE_IDS.filter((id) => id !== "sail" && id !== "horse");
    expect(names(offerHere(slip.game)?.can.boats)).toEqual([...HULL_IDS, ...drives]);
    // The big ones are listed, and barred for want of a yard.
    const big = offerHere(slip.game)?.can.boats.filter((o) => o.bar === "no-yard");
    expect(names(big)).toEqual([
      ...HULL_IDS.filter((id) => !HULLS[id].home),
      ...drives.filter((id) => REFITS[id].yard),
    ]);
  });
});

describe("experience for what is made", () => {
  it("is earned when the work is done, by how big the thing was", () => {
    const game = richHome(1);
    // Whatever there is to see from here has been seen.
    run(game, 30);
    game.xp = 0;
    obey(game, craft("planks"));
    const [job] = game.jobs;
    if (!job) throw new Error("nothing queued");
    job.ticks = 2;
    run(game, 1);
    expect(game.xp).toBe(0);
    run(game, 1);
    expect(game.xp).toBe(LEVELS.earns.made * RECIPES.planks.spaces);
    run(game, 30);
    expect(game.xp).toBe(LEVELS.earns.made * RECIPES.planks.spaces);
    obey(game, build("skiff"));
    finishWork(game);
    expect(game.xp).toBe(LEVELS.earns.made * (RECIPES.planks.spaces + HULLS.skiff.spaces));
  });

  it("is earned by a level of home's like anything else, when it is reached", () => {
    const step = levelAt(2);
    const game = richHome(step.level);
    run(game, 30);
    expect(obey(game, improve)).toEqual([]);
    // One short of the next level, so that what this earns is said as well.
    game.xp = xpFor(step.level + 1) - 1;
    const had = game.xp;
    run(game, 30);
    expect(game.xp).toBe(had);
    const events = finishWork(game);
    expect(ofType(events, "improved")).toEqual([{ type: "improved", level: 2 }]);
    expect(step.spaces).toBeGreaterThan(0);
    expect(game.xp - had).toBe(LEVELS.earns.made * step.spaces);
    expect(ofType(events, "level")).toEqual([{ type: "level", level: step.level + 1 }]);
  });

  it("isn't earned by what is taken off or abandoned", () => {
    const game = richHome();
    const { xp } = game;
    obey(game, craft("planks"));
    obey(game, craft("canvas"));
    obey(game, { type: "take-off", which: 1 });
    obey(game, { type: "abandon-job", which: 0 });
    expect(game.jobs).toEqual([]);
    expect(game.xp).toBe(xp);
  });
});

it("stays sound, and within its room, whatever is done to it", () => {
  const rng = seedRng("queue");
  const game = richHome(levelAt(5).level);
  setHome(game, 4);
  const { game: other, holding } = gameAtYard(["workshop", "harbour", "yard"]);
  other.xp = xpFor(6);
  const n = () => Math.floor(next(rng) * 9) - 1;
  for (let turn = 0; turn < 1500; turn++) {
    for (const at of [game, other]) {
      for (const good of GOOD_IDS)
        holding.stores[good] = Math.min(holding.stores[good], SUPPLY.room);
      if (turn % 40 === 0) for (const good of GOOD_IDS) holding.stores[good] = SUPPLY.room;
      const orders: Command[] = [
        craft(pick(rng, RECIPE_IDS)),
        craft(pick(rng, RECIPE_IDS)),
        build(pick(rng, HULL_IDS)),
        improve,
        { type: "move-job", from: n(), to: n() },
        { type: "take-off", which: n() },
        { type: "abandon-job", which: n() },
      ];
      run(at, Math.floor(next(rng) * 4), [pick(rng, orders)]);
      if (next(rng) < 0.05) finishWork(at);
      for (const jobs of queuesOf(at)) expect(takenOn(jobs)).toBeLessThanOrEqual(roomOn(at));
      expect(at.jobs.filter((job) => "level" in job).length).toBeLessThanOrEqual(1);
      for (const h of at.holdings) expect(h.jobs.some((job) => "level" in job)).toBe(false);
      expect(findFault(at)).toBeNull();
    }
  }
  expect(parseSave(writeSave(game))).toEqual(game);
  expect(parseSave(writeSave(other))).toEqual(other);
  // Something of every kind was made on the way.
  expect(game.laidUp.length + other.laidUp.length).toBeGreaterThan(0);
  expect(game.harbour.level).toBeGreaterThan(4);
  // And a hull laid down by one place never turns up at another.
  expect(layDown(other, "skiff", 1, holding.island)).toMatchObject({ hull: "skiff" });
  expect(seasoned(other).xp).toBe(xpFor(TOP_LEVEL));
});
