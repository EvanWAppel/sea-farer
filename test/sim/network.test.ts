import { expect, it } from "vitest";
import { GOOD_IDS } from "../../src/content/goods";
import { CLAIM } from "../../src/content/holdings";
import { LOCAL } from "../../src/content/reasonable";
import { noGoods } from "../../src/sim/cargo";
import { boatFor } from "../../src/sim/convoy";
import { obey } from "../../src/sim/game";
import { depotOn } from "../../src/sim/holdings";
import { passCollectors } from "../../src/sim/industry";
import { link, linksFor } from "../../src/sim/network";
import { parseSave, writeSave } from "../../src/sim/save";
import { appetiteOf, daysLeft, forcesOn } from "../../src/sim/stability";
import type { Game } from "../../src/sim/state";
import { ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { coalPort } from "../helpers/coal-port";
import { beforeFinders } from "../helpers/finders-keepers";
import { anchorBy } from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";
import { commission } from "../helpers/routes";
import { sale, shipping } from "../helpers/shipping";
import { hold, pass } from "../helpers/upkeep";

function room(game: Game, id: number) {
  const depot = depotOn(game, id);
  if (!depot) throw Error("Missing depot");
  return depot.room;
}
function total(game: Game) {
  const goods = noGoods();
  for (const stock of [
    game.stores,
    game.ship.hold,
    ...game.holdings.map((h) => h.stores),
    ...game.captains.map((c) => c.ship.hold),
  ])
    for (const good of GOOD_IDS) goods[good] += stock[good];
  return goods;
}

it("has one stock at home from the start, merges even over the limit and refuses cycles", () => {
  const { game, a, b } = shipping();
  a.stores.ore = 12;
  b.stores.timber = 24;
  game.stores.ore = room(game, game.home);
  const before = total(game);
  expect(linksFor(game, a.island).map((l) => l.island)).toEqual([game.home]);
  expect(link(game, a.island, b.island)).toMatchObject([{ type: "refused" }]);
  expect(link(game, a.island, game.home)).toEqual([]);
  expect(link(game, b.island, a.island)).toEqual([]);
  expect(depotOn(game, b.island)?.stores).toBe(game.stores);
  expect(a.stores).toEqual(noGoods());
  expect(b.stores).toEqual(noGoods());
  expect(link(game, a.island, b.island)).toMatchObject([{ type: "refused" }]);
  expect(link(game, b.island, b.island)).toMatchObject([{ type: "refused" }]);
  expect(link(game, b.island, game.home)).toEqual([]);
  expect(total(game)).toEqual(before);
});

it("asks even across seas, with the nearer of two destinations first", () => {
  const { game, island } = coalPort(true);
  game.holdings = [];
  game.ship.hold = noGoods(CLAIM.outpost);
  expect(obey(game, { type: "claim", how: "outpost" })).toContainEqual({
    type: "claimed",
    island: island.id,
    how: "outpost",
  });
  expect(game.claimedSkiffs).toEqual([island.id]);
  expect(game.captains).toEqual([]);
  expect(obey(game, { type: "link", island: island.id, to: game.home })).toEqual([]);
  const next = game.world.islands.find((i) => i.id !== game.home && i.id !== island.id);
  if (!next) throw Error("Missing island");
  Object.assign(next, { x: island.x + 3, y: island.y + 4 });
  hold(game, next.id);
  const choices = linksFor(game, next.id);
  expect(choices).toHaveLength(2);
  expect(choices[0]).toEqual({ island: island.id, distance: 5 });
  expect(choices[1]?.island).toBe(game.home);
  expect(choices[1]?.distance).toBeGreaterThan(5);
});

function chain() {
  const { game, a, b } = shipping();
  link(game, a.island, game.home);
  link(game, b.island, a.island);
  anchorBy(game, islandById(game.world, b.island));
  return { game, a, b };
}

it("unloads at the end of the chain, takes fuel and food, and pays both builders", () => {
  const { game, a, b } = chain();
  const far = emptyIslands(game).find((i) => i.region !== islandById(game.world, game.home).region);
  if (!far) throw Error("Missing third claim");
  hold(game, far.id);
  expect(link(game, far.id, b.island)).toEqual([]);
  anchorBy(game, far);
  game.xp = 10000;
  game.ship.drive = "steam";
  game.ship.hold = noGoods({ planks: 20, canvas: 4, metal: 4 });
  game.stores = noGoods({ coal: 8, provisions: 18 });
  expect(obey(game, { type: "stow" })[0]?.type).toBe("stowed");
  expect(game.ship.hold).toEqual(noGoods({ coal: 8, provisions: 18 }));
  expect(obey(game, { type: "improve" })).toEqual([]);
  expect(obey(game, { type: "build", island: a.island, building: "workshop" })).toEqual([]);
  expect(game.stores).toEqual(noGoods());
  expect(game.jobs[0]).toMatchObject({ level: 2 });
  expect(a.building?.id).toBe("workshop");
});

it("pauses a seam at capacity until another port buys a warehouse", () => {
  const { game, island, seam } = coalPort();
  link(game, island.id, game.home);
  const limit = room(game, game.home);
  game.stores.coal = limit - 1;
  expect(obey(game, { type: "collector", site: seam.id })).toEqual([]);
  const collect = () => {
    game.tick += ticksIn(1 / LOCAL.perDay);
    passCollectors(game);
  };
  collect();
  expect(game.stores.coal).toBe(limit);
  const stock = seam.stock;
  collect();
  expect(seam.stock).toBe(stock);
  expect(obey(game, { type: "warehouse", island: game.home })).toEqual([]);
  expect(room(game, island.id)).toBeGreaterThan(limit);
  collect();
  expect(game.stores.coal).toBe(limit + 1);
  expect(seam.stock).toBe(stock - 1);
});

it("needs food, never a visit, and the forecast doesn't spend food", () => {
  const { game, island, holding } = coalPort();
  link(game, island.id, game.home);
  anchorBy(game, islandById(game.world, game.home));
  game.stores.provisions = 60;
  daysLeft(game, holding);
  expect(game.stores.provisions).toBe(60);
  pass(game, 14);
  expect(holding.stage).toBe("calm");
  expect(game.stores.provisions).toBeLessThan(60);
  expect(forcesOn(game, holding).some((f) => f.what === "forgotten")).toBe(false);
  game.stores.provisions = 0;
  const events = pass(game, 4);
  expect(events).toContainEqual({ type: "holding-hungry", island: island.id });
  expect(events).toContainEqual({
    type: "stage",
    island: island.id,
    stage: "grumbling",
    worse: true,
  });
});

it("keeps every good through a break and relink, even above the new limit", () => {
  const { game, a, b } = chain();
  const limit = room(game, game.home);
  expect(obey(game, { type: "warehouse", island: a.island })).toEqual([]);
  expect(room(game, game.home)).toBeGreaterThan(limit);
  expect(room(game, b.island)).toBe(room(game, game.home));
  game.stores.timber = limit + 7;
  game.ship.hold = noGoods({ ore: 4 });
  const before = total(game);
  expect(obey(game, { type: "abandon", island: a.island })[0]?.type).toBe("holding-lost");
  expect(depotOn(game, game.home)?.room).toBe(limit);
  expect(game.stores.timber).toBe(limit + 7);
  expect(b.link).toBeNull();
  expect(depotOn(game, b.island)?.stores).toEqual(noGoods());
  expect(total(game)).toEqual(before);
  expect(obey(game, { type: "build", island: game.home, building: "office" })[0]?.type).toBe(
    "refused",
  );
  expect(obey(game, { type: "store", good: "ore", amount: 4 })).toEqual([]);
  expect(b.stores.ore).toBe(4);
  const copy = parseSave(writeSave(game));
  expect(total(copy)).toEqual(before);
  expect(link(copy, b.island, game.home)).toEqual([]);
  expect(copy.stores.ore).toBe(4);
  expect(total(copy)).toEqual(before);
  expect(parseSave(writeSave(copy))).toEqual(copy);
});

it.each(["sale", "patrol", "none"])(
  "retires a version 28 workshop delivery, suspended order %s",
  (pending) => {
    const { game, a } = shipping();
    const order =
      pending === "sale"
        ? sale(game)
        : pending === "patrol"
          ? { kind: "patrol", region: game.region }
          : null;
    commission(game, game.home);
    const file = JSON.parse(writeSave(game));
    file.version = 28;
    const captain = file.game.captains[0];
    captain.order = { kind: "supply", from: game.home, to: a.island, workshop: true };
    if (order) captain.after = order;
    const opened = parseSave(JSON.stringify(file));
    expect(opened.captains[0]?.order).toEqual(order);
    expect(opened.captains[0]).not.toHaveProperty("after");
    expect(parseSave(writeSave(opened))).toEqual(opened);
  },
);

it("opens old hauling orders once, without counting the cargo twice or retiring a seller", () => {
  const { game, a, b } = shipping();
  beforeFinders(game);
  const home = islandById(game.world, game.home);
  const outside = game.world.islands.find(
    (i) => i.region !== home.region && game.world.regions[i.region]?.ring !== "hub",
  );
  if (!outside) throw Error("Missing other sea");
  hold(game, outside.id, { stores: noGoods({ ore: 17 }) });
  game.stores.timber = room(game, game.home);
  game.claimedSkiffs = [a.island, b.island];
  const old = { kind: "supply", from: game.home, to: a.island };
  const orders = [
    old,
    { ...old, cargo: { out: ["timber"], back: ["ore"] } },
    {
      ...old,
      stops: [
        { island: a.island, good: "timber", amount: 2, target: false },
        { island: b.island, good: "timber", amount: 1, target: true },
      ],
    },
    { ...old, workshop: true },
  ];
  for (const _ of orders)
    commission(game, a.island, {}, { hold: noGoods({ timber: 3, provisions: 4 }) });
  const hauling = game.captains[0];
  if (!hauling) throw Error("Missing hauler");
  const boat = boatFor(game, hauling, game.ship);
  game.boats.push(boat);
  const selling = sale(game);
  commission(game, game.home, { order: selling }, { hold: noGoods({ timber: 5 }) });
  const before = total(game);
  const file = JSON.parse(writeSave(game));
  file.version = 28;
  for (const h of file.game.holdings) {
    delete h.link;
    delete h.linkedAt;
  }
  for (const [i, order] of orders.entries()) {
    Object.assign(file.game.captains[i], {
      order,
      leg: { from: game.home, left: 0, lands: 20 },
      ...(i === 3 ? { after: old, pickups: { timber: 1 } } : {}),
    });
  }
  const damaged = structuredClone(file);
  damaged.game.captains[0].ship.hold.timber = 100000;
  expect(() => parseSave(JSON.stringify(damaged))).toThrow(/damaged/);
  const opened = parseSave(JSON.stringify(file));
  expect(opened.boats.find((b) => b.id === boat.id)?.ship.hold).toEqual(noGoods());
  expect(total(opened)).toEqual(before);
  expect(opened.stores.timber).toBe(game.stores.timber + 12);
  for (const c of opened.captains.slice(0, orders.length)) {
    expect(c).toMatchObject({ leg: null, order: null, ship: { hold: noGoods() } });
    expect(c).not.toHaveProperty("after");
    expect(c).not.toHaveProperty("pickups");
  }
  expect(opened.captains.at(-1)).toEqual(game.captains.at(-1));
  expect(opened.claimedSkiffs).toEqual([a.island, b.island, outside.id]);
  for (const h of opened.holdings) {
    expect(h.link).toBeNull();
    expect(link(opened, h.island, game.home)).toEqual([]);
  }
  expect(total(opened)).toEqual(before);
  expect(parseSave(writeSave(opened))).toEqual(opened);
});

it("rejects cycles, missing links, bad dates and goods hidden behind a link", () => {
  const { game, a, b } = chain();
  for (const change of [
    { link: b.island },
    { link: -1 },
    { linkedAt: game.tick + 1 },
    { stores: noGoods({ ore: 1 }) },
  ]) {
    const copy = structuredClone(game);
    const h = copy.holdings.find((h) => h.island === a.island);
    if (!h) throw Error("Missing link");
    Object.assign(h, change);
    expect(() => parseSave(writeSave(copy))).toThrow(/damaged/);
  }
});

it("counts all the mouths sharing a pantry in the food forecast", () => {
  const { game, a, b } = shipping();
  game.stores.provisions = 15;
  a.garrison = b.garrison = 6;
  link(game, a.island, game.home);
  const alone = appetiteOf(game, a).lasts;
  link(game, b.island, a.island);
  expect(appetiteOf(game, a).lasts).toBeLessThan(alone);
  expect(appetiteOf(game, b).lasts).toBeCloseTo(appetiteOf(game, a).lasts);
});
