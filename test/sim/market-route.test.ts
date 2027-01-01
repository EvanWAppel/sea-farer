import { expect, it } from "vitest";
import { routeDetails } from "../../src/app/captains";
import { SUPPLY } from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import { captainRoom, orderCaptain, passCaptains } from "../../src/sim/captains";
import { cargoWeight } from "../../src/sim/cargo";
import { holdingOn } from "../../src/sim/holdings";
import { localIsland } from "../../src/sim/industry";
import { validRun } from "../../src/sim/itinerary";
import { priceOf, quote } from "../../src/sim/market";
import { link } from "../../src/sim/network";
import { land, sailOn } from "../../src/sim/routes";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Captain, Game, Supply } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { hold } from "../helpers/holdings";
import { commission } from "../helpers/routes";
import { divertAtStop, shipping } from "../helpers/shipping";

function voyage() {
  const { game, a } = shipping();
  const port = game.world.ports.find(
    (p) => localIsland(game, p.island) && !holdingOn(game, p.island),
  );
  if (!port) throw Error("Need a foreign market");
  const island = islandById(game.world, port.island);
  island.seen = true;
  game.visitedMarkets.push(island.id);
  const c = commission(game, game.home);
  const market = { sell: "timber", buy: "ore", budget: quote(port, "ore", "buy", 2) } as const;
  const order: Supply = { kind: "supply", from: game.home, to: island.id, market };
  return { game, a, c, order, port, island, market };
}

function sail(game: Game, c: Captain, to: number) {
  game.tick = Math.max(game.tick, c.ready);
  sailOn(game, c, 0);
  expect(c.island).toBe(to);
  expect(c.leg).toBeTruthy();
}

function dock(game: Game, c: Captain) {
  if (!c.leg) throw Error("missing leg");
  game.tick = c.leg.lands;
  return land(game, c);
}

it("uses moving prices, reserves food, spends at most the per-visit limit and unloads at the origin", () => {
  const { game, c, order, port, market } = voyage();
  game.stores.timber = 7;
  port.stock.timber = 0;
  expect(orderCaptain(game, c.id, order)).toEqual([]);
  const before = game.coin,
    ore = port.stock.ore,
    stock = port.stock.timber;
  sail(game, c, port.island);
  expect(c.ship.hold.timber).toBe(7);
  expect(c.ship.hold.provisions).toBeGreaterThan(0);
  expect(game.stores.timber).toBe(0);
  const paid = quote(port, "timber", "sell", 7);
  const xp = game.xp;
  dock(game, c);
  expect(game.coin).toBe(before + paid - market.budget);
  expect(game.xp).toBeGreaterThan(xp);
  expect(port.stock.ore).toBe(ore - 2);
  expect(port.stock.timber).toBe(stock + 7);
  expect(c.ship.hold.ore).toBe(2);
  expect(cargoWeight(c.ship)).toBeLessThanOrEqual(captainRoom(c));
  const copy = parseSave(writeSave(game));
  const crew = copy.captains[0];
  if (!crew) throw Error("missing captain");
  sail(copy, crew, game.home);
  dock(copy, crew);
  expect(copy.stores.ore).toBe(2);
  expect(crew.ship.hold.ore).toBe(0);
  copy.stores.timber = 3;
  sail(copy, crew, port.island);
  expect(crew.ship.hold.timber).toBe(3);
});

it("can start at a different claimed island with a one-way sale and avoids stripping food for the crew", () => {
  const { game, a, c, port, order } = voyage();
  const run: Supply = { ...order, from: a.island, market: { sell: "provisions", budget: 0 } };
  a.stores.provisions = 20;
  port.stock.provisions = 0;
  expect(orderCaptain(game, c.id, run)).toEqual([]);
  sail(game, c, a.island);
  dock(game, c);
  sail(game, c, port.island);
  const sent = c.ship.hold.provisions;
  dock(game, c);
  expect(port.stock.provisions).toBeGreaterThan(0);
  expect(c.ship.hold.provisions).toBeGreaterThan(0);
  expect(c.ship.hold.provisions + port.stock.provisions).toBe(sent);
  expect(c.ship.hold.ore).toBe(0);
  sail(game, c, a.island);
});

it("never buys something the landing stores cannot take or the purse cannot afford", () => {
  const { game, c, order, port } = voyage();
  game.stores.ore = SUPPLY.storehouse;
  expect(orderCaptain(game, c.id, order)).toEqual([]);
  sail(game, c, port.island);
  dock(game, c);
  expect(c.ship.hold.ore).toBe(0);
  sail(game, c, game.home);
  dock(game, c);
  game.stores.ore = 0;
  game.stores.timber = 1;
  sail(game, c, port.island);
  game.coin = 0;
  port.stock.timber = 10000;
  expect(priceOf(port, "timber").sell).toBe(0);
  dock(game, c);
  expect(game.coin).toBe(0);
  expect(c.ship.hold.timber).toBe(1);
  expect(c.ship.hold.ore).toBe(0);
});

it("reports market cargo once per landing and respects scarce stock", () => {
  const { game, c, order, port } = voyage();
  port.stock.ore = 1;
  port.stock.timber = 0;
  game.stores.timber = 1;
  order.market = { sell: "timber", buy: "ore", budget: game.coin };
  expect(orderCaptain(game, c.id, order)).toEqual([]);
  sail(game, c, port.island);
  if (!c.leg) throw Error("missing leg");
  game.tick = c.leg.lands;
  expect(passCaptains(game, 0)).toMatchObject([
    { type: "sold", good: "timber", amount: 1 },
    { type: "bought", good: "ore", amount: 1 },
  ]);
  expect(port.stock.ore).toBe(0);
  expect(c.ship.hold.ore).toBe(1);
  expect(passCaptains(game, 0)).toEqual([]);
});

it("sails without provisions and never sells or spends at a port which has changed hands", () => {
  const { game, c, port, order } = voyage();
  expect(orderCaptain(game, c.id, order)).toEqual([]);
  game.stores.provisions = 0;
  sailOn(game, c, 0);
  expect(c.leg?.from).toBe(order.from);
  game.stores.provisions = 50;
  sail(game, c, port.island);
  const before = game.coin;
  const stock = { ...port.stock };
  hold(game, port.island);
  expect(validRun(game, order)).toBe(false);
  expect(parseSave(writeSave(game)).captains[0]?.order).toEqual(order);
  dock(game, c);
  expect(c.order).toBeNull();
  expect(game.coin).toBe(before);
  expect(port.stock).toEqual(stock);
});

it("refuses hidden or distant markets, forged goods, mixed orders and invalid budgets", () => {
  const { game, island, order, market, c } = voyage();
  island.seen = false;
  expect(validRun(game, order)).toBe(false);
  island.seen = true;
  const distant = game.world.ports.find((p) => !localIsland(game, p.island));
  if (!distant) throw Error("Expected distant market");
  islandById(game.world, distant.island).seen = true;
  expect(validRun(game, { ...order, to: distant.island })).toBe(false);
  expect(validRun(game, { ...order, to: 99999 })).toBe(false);
  expect(validRun(game, { ...order, from: 99999 })).toBe(false);
  expect(validRun(game, { ...order, stops: [] })).toBe(false);
  expect(validRun(game, { ...order, cargo: { out: ["ore"], back: [] } })).toBe(false);
  expect(validRun(game, { ...order, workshop: true })).toBe(false);
  expect(validRun(game, { ...order, market: { ...market, buy: "timber" } })).toBe(false);
  expect(orderCaptain(game, c.id, order)).toEqual([]);
  for (const forged of [
    null,
    {},
    { ...market, budget: -5 },
    { ...market, budget: 2.5 },
    { ...market, sell: "cheese" },
    { ...market, buy: "cheese" },
  ]) {
    const save = JSON.parse(writeSave(game));
    save.game.captains[0].order.market = forged;
    expect(() => parseSave(JSON.stringify(save))).toThrow(/captains/);
  }
});

it("lists the outbound sale and capped purchase on the chart", () => {
  const { game, c, order, market } = voyage();
  c.order = order;
  const route = routeDetails(game, c);
  expect(route?.title).toBe("Trade route");
  expect(route?.stops[0]?.instructions).toBe(`Sell Timber · Buy Ore · Up to ${market.budget} coin`);
});

it("keeps the crew's food aboard through the turnround at the source", () => {
  const { game, c, order, a } = voyage();
  a.stores.provisions = 0;
  c.ship.hold.provisions = 1;
  expect(orderCaptain(game, c.id, { ...order, from: a.island })).toEqual([]);
  sail(game, c, a.island);
  dock(game, c);
  expect(c.ship.hold.provisions).toBe(1);
  expect(a.stores.provisions).toBe(0);
});

it("tops up a short ration and sails with cargo even when the shelf runs out", () => {
  const { game, c, order } = voyage();
  Object.assign(c.ship, { kind: "brig", hands: HULLS.brig.maxHands });
  game.stores.provisions = 1;
  c.ship.hold.provisions = 1;
  expect(orderCaptain(game, c.id, order)).toEqual([]);
  sail(game, c, order.to);
  expect(c.ship.hold.provisions).toBe(2);
  expect(game.stores.provisions).toBe(0);
  expect(c.ship.hold.timber).toBeGreaterThan(0);
});

it("waits with only the crew's food to sell and keeps it on a buying trip", () => {
  const { game, c, order, port, market } = voyage();
  game.stores.provisions = 0;
  c.ship.hold.provisions = 1;
  order.market = { sell: "provisions", budget: 0 };
  expect(orderCaptain(game, c.id, order)).toEqual([]);
  sailOn(game, c, 0);
  expect(c.leg).toBeNull();
  order.market = { ...market, sell: "provisions" };
  expect(orderCaptain(game, c.id, order)).toEqual([]);
  sail(game, c, order.to);
  const stock = port.stock.provisions;
  dock(game, c);
  expect(port.stock.provisions).toBe(stock);
  expect(c.ship.hold.provisions).toBe(1);
  expect(c.ship.hold.ore).toBeGreaterThan(0);
});

it("doesn't spend a second budget after a diversion during the market turnround", () => {
  const { game, c, order, port } = voyage();
  port.stock.ore = 10;
  expect(orderCaptain(game, c.id, order)).toEqual([]);
  sail(game, c, order.to);
  dock(game, c);
  expect(c.ship.hold.ore).toBe(2);
  const coin = game.coin;
  expect(divertAtStop(game, c)).toEqual([]);
  expect(game.coin).toBe(coin);
  expect(c.ship.hold.ore).toBe(2);
  sail(game, c, order.from);
  dock(game, c);
  expect(game.stores.ore).toBe(2);
});

it("loads a sale at a linked port from shared stock and refuses retired orders", () => {
  const { game, a, c, order, port } = voyage();
  for (const extra of [
    {},
    { workshop: true },
    { cargo: { out: ["ore"], back: [] } },
    { stops: [{ island: a.island, amount: 1, good: "ore", target: false }] },
  ]) {
    const old = { kind: "supply", from: game.home, to: a.island, ...extra } as Supply;
    expect(orderCaptain(game, c.id, old)).toMatchObject([{ type: "refused" }]);
  }
  link(game, a.island, game.home);
  game.stores.timber = 5;
  expect(orderCaptain(game, c.id, { ...order, from: a.island })).toEqual([]);
  sail(game, c, a.island);
  dock(game, c);
  sail(game, c, port.island);
  expect(c.ship.hold.timber).toBe(5);
  expect(game.stores.timber).toBe(0);
});

it("unloads old cargo and feeds a hungry crew before departing from linked shelves", () => {
  const { game, c, a, order } = voyage();
  link(game, a.island, game.home);
  c.island = a.island;
  c.order = { ...order, from: a.island };
  c.ship.hold.ore = 2;
  c.ship.hungry = true;
  c.ship.meal = 1;
  const before = game.stores.provisions;
  sail(game, c, order.to);
  expect(game.stores.ore).toBe(2);
  expect(c.ship.hold.ore).toBe(0);
  expect(c.ship.hungry).toBe(false);
  expect(c.ship.meal).toBe(0);
  expect(game.stores.provisions + c.ship.hold.provisions).toBe(before - 1);
});
