import { describe, expect, it } from "vitest";
import { GOOD_IDS } from "../../src/content/goods";
import { CLAIM, STABILITY, SUPPLY } from "../../src/content/holdings";
import { type Game, type GameEvent, newGame, obey, step } from "../../src/sim/game";
import { askingPrice, holdingOn, takeIsland } from "../../src/sim/holdings";
import { regionOf } from "../../src/sim/regions";
import { parseSave, writeSave } from "../../src/sim/save";
import { appetiteOf, daysLeft, madeOn } from "../../src/sim/stability";
import { type Holding, ticksIn } from "../../src/sim/state";
import { type Island, islandById } from "../../src/sim/world";
import { anchorBy, ofType } from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";
import { pass } from "../helpers/upkeep";

/** Claiming islands (T-401) and keeping them (T-403), together. */

const heldOn = (game: Game, island: number): Holding => {
  const holding = holdingOn(game, island);
  if (!holding) throw new Error(`island ${island} isn't held`);
  return holding;
};

const makesGoods = (game: Game, island: number) =>
  madeOn(game, island).some((g) => g !== "provisions");

/** Three islands, each claimed by its own route. The ship ends up at the outpost. */
function claimed() {
  const game = newGame("keeping");
  const { world, ship } = game;
  const homes = regionOf(game, game.home);
  const grows = (island: number) => madeOn(game, island).includes("provisions");
  // Ports with something to work and no food of their own, so that both run out of it,
  // nor plenty of it in store, or the one taken by force would last long enough to get to work.
  const plain = world.ports.filter(
    (p) => madeOn(game, p.island).length > 0 && !grows(p.island) && !p.makes.includes("provisions"),
  );
  const [agreed] = plain;
  // Not both in home's region, which with home would make three: the player would control it.
  const stormed = plain.find((p) => p !== agreed && regionOf(game, p.island) !== homes);
  const settled = emptyIslands(game).find(
    (i) => makesGoods(game, i.id) && !grows(i.id) && i.region !== homes,
  );
  if (!agreed || !stormed || !settled) throw new Error("not enough islands");
  const at = (island: number): Island => islandById(world, island);

  anchorBy(game, at(agreed.island));
  agreed.goodwill = CLAIM.goodwill;
  game.coin = askingPrice(CLAIM.goodwill);
  const events = obey(game, { type: "claim", how: "agreement" });
  anchorBy(game, at(stormed.island));
  events.push(...takeIsland(game, stormed.island, "force"));
  anchorBy(game, settled);
  Object.assign(ship.hold, CLAIM.outpost);
  events.push(...obey(game, { type: "claim", how: "outpost" }));
  expect(ofType(events, "claimed").map((e) => e.how)).toEqual(["agreement", "force", "outpost"]);
  expect(game.coin).toBe(0);
  return { game, agreed: agreed.island, stormed: stormed.island, settled: settled.id };
}

describe("ten days of holding islands", () => {
  it("feeds, pays, makes and unsettles each as it was taken and is kept", () => {
    const { game, agreed, stormed, settled } = claimed();
    const [friend, foe, outpost] = [agreed, stormed, settled].map((i) => heldOn(game, i)) as [
      Holding,
      Holding,
      Holding,
    ];
    // Only the outpost is looked after: food, a second hand and a ship in the bay.
    game.ship.hold.provisions = 20;
    // Raids would spoil the sums. They have tests of their own.
    for (const h of game.holdings) h.rested = ticksIn(99);
    expect(obey(game, { type: "store", good: "provisions", amount: 20 })).toEqual([]);
    expect(obey(game, { type: "station", hands: 1 })).toEqual([]);
    game.nextEvent = ticksIn(11);
    const began = structuredClone(game);
    const gift = heldOn(began, agreed).stores;
    const lasts = [friend, foe].map((h) => appetiteOf(game, h).lasts) as [number, number];
    const { perDay } = appetiteOf(game, outpost);

    const events: { day: number; event: GameEvent }[] = [];
    while (game.tick < ticksIn(10))
      for (const event of step(game, [])) events.push({ day: game.tick / ticksIn(1), event });
    const on = (island: number) =>
      events.filter(({ event }) => "island" in event && event.island === island);
    const hungry = (island: number) =>
      on(island).find(({ event }) => event.type === "holding-hungry")?.day;

    // The outpost ate its stores by the whole provision, made things, and is happier for it.
    expect(20 - outpost.stores.provisions + outpost.meal).toBeCloseTo(10 * perDay, 6);
    const made = GOOD_IDS.filter((g) => g !== "provisions").map((g) => outpost.stores[g]);
    const total = made.reduce((a, b) => a + b);
    expect(total + outpost.making).toBeCloseTo(10 * SUPPLY.makes, 6);
    expect(outpost.visited).toBe(game.tick);
    const lift = STABILITY.fed + STABILITY.visited + STABILITY.guarded;
    expect(outpost.stability).toBeCloseTo(
      Math.min(STABILITY.max, STABILITY.start.outpost + 10 * lift),
      6,
    );
    expect(on(settled)).toEqual([]);

    // The port that agreed lived off its gift, then went hungry, and slid once nobody came.
    expect(gift.provisions).toBeGreaterThan(0);
    expect(hungry(agreed)).toBeCloseTo(lasts[0], 2);
    expect(friend.stores.provisions).toBe(0);
    expect(friend.stability).toBeLessThan(STABILITY.start.agreement);
    // Work, and tithes, go on for as long as raiders keep away.
    const raids = on(agreed).find(({ event }) => event.type === "stage" && event.stage === "raids");
    const worked = raids?.day ?? 10;
    expect(worked).toBeGreaterThan(lasts[0]);
    // The port taken by force pays nothing, makes nothing, and only gets worse.
    expect(game.coin).toBeGreaterThanOrEqual(Math.floor((worked - 1) * SUPPLY.tithe));
    expect(game.coin).toBeLessThanOrEqual(Math.ceil(worked * SUPPLY.tithe));
    const { stores } = heldOn(began, stormed);
    for (const g of GOOD_IDS) expect(foe.stores[g]).toBe(g === "provisions" ? 0 : stores[g]);
    expect(hungry(stormed)).toBeCloseTo(lasts[1], 2);
    const stages = on(stormed).map(({ event }) => event.type);
    expect(stages.filter((t) => t === "stage" || t === "holding-lost")).toEqual([
      "stage",
      "holding-lost",
    ]);
    // In ten days nobody visits, both ports are gone, the one that never asked for this first.
    expect(
      ofType(
        events.map((e) => e.event),
        "holding-lost",
      ).map((e) => e.island),
    ).toEqual([stormed, agreed]);
    expect(game.holdings).toEqual([outpost]);
  });
});

/** Every kind of holding, some looked after and some not, with work going on. */
function busy(): Game {
  const { game, agreed, settled } = claimed();
  const spare = emptyIslands(game).filter((i) => i.id !== settled);
  for (const i of spare.slice(0, 3)) takeIsland(game, i.id, "outpost");
  const [kept, making] = game.holdings.slice(-2) as [Holding, Holding];
  Object.assign(kept, { garrison: 8, buildings: ["hall", "storehouse"] });
  Object.assign(kept.stores, { provisions: 80 });
  Object.assign(making, { garrison: 6, buildings: ["workshop"] });
  Object.assign(making.stores, { provisions: 25, planks: SUPPLY.room - 1 });
  game.nextEvent = ticksIn(25);
  making.jobs = [{ recipe: "planks", ticks: ticksIn(0.4) }];
  making.building = { id: "fort", ready: ticksIn(2) };
  const friend = heldOn(game, agreed);
  Object.assign(friend, {
    buildings: ["workshop"],
    jobs: [{ recipe: "sails", ticks: ticksIn(1) }],
  });
  return game;
}

describe("a save made at any moment", () => {
  it("comes back as it was, and plays on as it would have, however islands fare", () => {
    const game = busy();
    let copy = parseSave(writeSave(game));
    expect(copy).toEqual(game);
    const seen = new Set<string>();
    const kinds = new Set<string>();
    const raided = game.holdings[2]?.island ?? -1;
    for (let i = 0; i < 80; i++) {
      // Uneven, so as not to land on whole days.
      const days = 0.21 + (i % 3) * 0.05;
      // As bad raids will leave one: nearly at nothing, before anybody has been warned.
      if (i === 5) for (const g of [game, copy]) heldOn(g, raided).stability = 1;
      const events = pass(game, days);
      expect(pass(copy, days)).toEqual(events);
      copy = parseSave(writeSave(copy));
      expect(copy).toEqual(game);
      for (const e of events) seen.add(e.type === "stage" ? `${e.stage} ${e.worse}` : e.type);
      for (const h of game.holdings) {
        kinds.add(h.how);
        if (h.stability === 0) seen.add("at nothing");
        if (h.jobs.some((job) => "left" in job && job.left)) seen.add("no room");
        if (h.building) seen.add("building");
        if (h.saidHungry) seen.add("said hungry");
        if (appetiteOf(game, h).lasts === Number.POSITIVE_INFINITY) seen.add("needs nothing");
      }
    }
    // It has to have been through all this to have shown anything.
    expect([...kinds].sort()).toEqual(["agreement", "force", "outpost"]);
    for (const what of [
      "holding-hungry",
      "grumbling true",
      "raids true",
      "unrest true",
      "at nothing",
      "holding-lost",
      "region-lost",
      "building",
      "built",
      "no room",
      "said hungry",
    ])
      expect([...seen]).toContain(what);
    expect(game.holdings.length).toBeGreaterThan(0);
  });

  it("plays on the same with everything else going on too", () => {
    const game = busy();
    const copy = parseSave(writeSave(game));
    for (let i = 0; i < 4; i++) {
      const [a, b] = [game, parseSave(writeSave(game))].map((g) => {
        const events: GameEvent[] = [];
        for (let t = 0; t < 1777; t++) events.push(...step(g, []));
        return { g, events };
      });
      expect(b).toEqual(a);
    }
    for (let t = 0; t < 4 * 1777; t++) step(copy, []);
    expect(copy).toEqual(game);
  });
});

describe("a workshop on an island you aren't at", () => {
  it("puts away what fits, keeps the rest, and says so when all of it is out", () => {
    const game = busy();
    const making = game.holdings.at(-1) as Holding;
    expect(ofType(pass(game, 0.5), "made-at")).toEqual([]);
    expect(making.stores.planks).toBe(SUPPLY.room);
    expect(making.jobs).toEqual([{ recipe: "planks", ticks: 0, left: 3 }]);
    making.stores.planks = 0;
    expect(ofType(pass(game, 0.1), "made-at")).toEqual([
      { type: "made-at", island: making.island, recipe: "planks" },
    ]);
    expect([making.stores.planks, making.jobs]).toEqual([3, []]);
  });

  it("isn't touched by looking ahead", () => {
    const game = busy();
    const before = structuredClone(game);
    for (const h of game.holdings) daysLeft(game, h);
    expect(game).toEqual(before);
  });
});
