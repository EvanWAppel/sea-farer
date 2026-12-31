import { expect, it } from "vitest";
import { BUILDINGS } from "../../src/content/holdings";
import { dispatchFee } from "../../src/sim/captains";
import { obey } from "../../src/sim/game";
import { forgetIsland, land, sailOn } from "../../src/sim/routes";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Captain, Game, Supply } from "../../src/sim/state";
import { commission, passFor } from "../helpers/routes";
import { divertAtStop, shipping } from "../helpers/shipping";

function loaded() {
  const { game, a, b } = shipping();
  const loop: Supply = {
    kind: "supply",
    from: game.home,
    to: a.island,
    stops: [
      {
        island: a.island,
        good: "provisions",
        amount: 3,
        target: false,
        pickup: { good: "ore", amount: 2 },
      },
      { island: b.island, good: "provisions", amount: 6, target: true },
    ],
  };
  const workshop: Supply = { kind: "supply", from: game.home, to: b.island, workshop: true };
  const dispatch = (order: Supply) => obey(game, { type: "dispatch", which: 0, order });
  return { game, a, b, loop, workshop, dispatch };
}
function arrive(game: Game, c: Captain, at: number) {
  game.tick = Math.max(game.tick, c.ready);
  sailOn(game, c, 0);
  expect(c.island).toBe(at);
  if (!c.leg) throw Error("No voyage");
  game.tick = c.leg.lands;
  land(game, c);
}

it("commissions one local captain with missing crew, charging only for a valid order", () => {
  const { game, dispatch, loop } = loaded();
  const laid = game.laidUp[0];
  if (!laid) throw Error("Missing ship");
  const fee = dispatchFee(laid);
  game.coin = fee - 1;
  expect(dispatch(loop)).toMatchObject([{ why: "no-coin" }]);
  game.coin = fee;
  expect(dispatch({ ...loop, to: loop.from })).toMatchObject([{ type: "refused" }]);
  expect(game.coin).toBe(fee);
  expect(dispatch(loop)).toMatchObject([{ type: "captain-hired" }]);
  expect(game.captains[0]?.ship.hands).toBeGreaterThan(0);
  expect(game.coin).toBe(0);
  expect(game.laidUp).toHaveLength(0);
  game.laidUp.push(structuredClone(laid));
  game.coin = 500;
  expect(dispatch(loop)).toMatchObject([{ type: "refused" }]);
});
it("drops per visit, checks target levels again at the pier and returns pickups, including across a save", () => {
  const { game, a, b, dispatch, loop } = loaded();
  a.stores.ore = 5;
  b.stores.provisions = 2;
  dispatch(loop);
  const c = game.captains[0];
  if (!c) throw Error("Missing ship");
  arrive(game, c, a.island);
  expect(a.stores.provisions).toBe(3);
  b.stores.provisions = 5;
  const g = parseSave(writeSave(game));
  const captain = g.captains[0];
  if (!captain) throw Error("Missing ship");
  arrive(g, captain, b.island);
  expect(g.holdings[1]?.stores.provisions).toBe(6);
  expect(g.holdings[0]?.stores.ore).toBe(3);
  arrive(g, captain, game.home);
  expect(g.stores.ore).toBe(2);
  arrive(g, captain, a.island);
  expect(g.holdings[0]?.stores.provisions).toBe(6);
});
it("loads only the workshop shortfall, waits for stock, builds and returns idle", () => {
  const { game, b, dispatch, workshop } = loaded();
  Object.assign(b.stores, { planks: 5, metal: 1 });
  game.stores.metal = 0;
  dispatch(workshop);
  const c = game.captains[0];
  if (!c) throw Error("Missing ship");
  passFor(game, 0.08);
  expect(game.stores.planks).toBe(27);
  game.stores.metal = 15;
  passFor(game, 3);
  expect(game.stores.metal).toBe(12);
  expect(b.stores).toMatchObject({ planks: 0, metal: 0 });
  expect(b.building?.id).toBe("workshop");
  expect(c).toMatchObject({ island: game.home, leg: null, order: null });
});
it("rechecks the goal on arrival, preserves surplus and resumes a previous loop", () => {
  const { game, a, b, dispatch, loop, workshop } = loaded();
  dispatch(loop);
  const c = game.captains[0];
  if (!c) throw Error("Missing ship");
  obey(game, { type: "order-captain", id: c.id, order: workshop });
  sailOn(game, c, 0);
  expect(c.ship.hold.planks).toBe(BUILDINGS.workshop.needs.planks);
  b.stores.planks = 2;
  const g = parseSave(writeSave(game));
  const d = g.captains[0];
  if (!d) throw Error("Missing ship");
  arrive(g, d, b.island);
  expect(g.holdings[1]?.building?.id).toBe("workshop");
  expect(g.holdings[1]?.stores.planks).toBe(0);
  expect(d.ship.hold.planks).toBe(2);
  arrive(g, d, game.home);
  expect(d.order).toEqual(loop);
  expect(g.stores.planks).toBe(24);
  arrive(g, d, a.island);
  expect(g.holdings[0]?.stores.provisions).toBe(3);
});
it("rejects forged stops and loses an order when any port changes hands", () => {
  const { game, b, loop, dispatch } = loaded();
  const v16 = JSON.parse(writeSave(game));
  v16.version = 16;
  expect(parseSave(JSON.stringify(v16)).laidUp).toHaveLength(1);
  dispatch(loop);
  for (const bad of [
    { amount: -1 },
    { island: game.home },
    { amount: 1.25 },
    { good: "gunpowder" },
    { pickup: { amount: 0, good: "ore" } },
  ]) {
    const fake = JSON.parse(writeSave(game));
    Object.assign(fake.game.captains[0].order.stops[1], bad);
    expect(() => parseSave(JSON.stringify(fake))).toThrow();
  }
  forgetIsland(game, b.island);
  expect(game.captains[0]?.order).toBeNull();
});

it("starts a loop at its loading island even if the ship is already at the first drop", () => {
  const { game, a, b, dispatch } = loaded();
  a.stores.timber = 8;
  const run: Supply = {
    kind: "supply",
    from: a.island,
    to: game.home,
    stops: [
      { island: game.home, good: "timber", amount: 3, target: false },
      { island: b.island, good: "timber", amount: 5, target: false },
    ],
  };
  dispatch(run);
  const c = game.captains[0];
  if (!c) throw Error("No captain");
  arrive(game, c, a.island);
  arrive(game, c, game.home);
  expect(game.stores.timber).toBe(23);
  arrive(game, c, b.island);
  expect(b.stores.timber).toBe(5);
});

it("never uses cargo picked up for home to cover a later delivery", () => {
  const { game, a, b, dispatch } = loaded();
  a.stores.ore = 8;
  dispatch({
    kind: "supply",
    from: game.home,
    to: a.island,
    stops: [
      {
        island: a.island,
        good: "timber",
        amount: 1,
        target: false,
        pickup: { good: "ore", amount: 4 },
      },
      { island: b.island, good: "ore", amount: 5, target: false },
    ],
  });
  const c = game.captains[0];
  if (!c) throw Error("No captain");
  arrive(game, c, a.island);
  arrive(game, c, b.island);
  expect(b.stores.ore).toBe(0);
  arrive(game, c, game.home);
  expect(game.stores.ore).toBe(4);
});

it("keeps other ships working while one brings materials and completes a workshop", () => {
  const { game, a, b, dispatch, workshop } = loaded();
  const other = commission(game, game.home, {
    order: {
      kind: "supply",
      from: game.home,
      to: a.island,
      stops: [{ island: a.island, good: "timber", amount: 1, target: false }],
    },
  });
  dispatch(workshop);
  passFor(game, 4);
  expect(b.building?.id).toBe("workshop");
  expect(a.stores.timber).toBeGreaterThan(1);
  expect(other.order?.kind).toBe("supply");
  expect(game.captains[1]?.order).toBeNull();
});

it("resumes a circuit with the pickup still due and the next stop's food intact", () => {
  const { game, a, b, loop, dispatch } = loaded();
  a.stores.ore = 5;
  dispatch(loop);
  const c = game.captains[0];
  if (!c) throw Error("Missing ship");
  arrive(game, c, a.island);
  expect(a.stores.provisions).toBe(3);
  divertAtStop(game, c);
  expect(a.stores.provisions).toBe(3);
  arrive(game, c, b.island);
  expect(b.stores.provisions).toBe(6);
  expect(a.stores.ore).toBe(3);
  arrive(game, c, game.home);
  expect(game.stores.ore).toBe(2);
});
