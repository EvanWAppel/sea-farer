import { expect, it } from "vitest";
import { pilotCourse } from "../../src/sim/course";
import { canGetTo } from "../../src/sim/deeps";
import { watersOf } from "../../src/sim/depths";
import { embark, obey, step } from "../../src/sim/game";
import { dist, polar } from "../../src/sim/geometry";
import { roomAt } from "../../src/sim/holdings";
import { reasonable } from "../../src/sim/reasonableSea";
import { land, sailOn } from "../../src/sim/routes";
import { parseSave, writeSave } from "../../src/sim/save";
import { islandById } from "../../src/sim/world";
import { alongside, command } from "../helpers/captains";
import { homeBorder } from "../helpers/deeps";
import { addBoat } from "../helpers/fight";
import { commission } from "../helpers/routes";
import { divertAtStop, shipping } from "../helpers/shipping";

it("sails on a click until the player takes the helm or reaches the waypoint", () => {
  const { game } = shipping();
  const { ship } = game;
  const d = polar(ship.heading, 340);
  const to = { x: ship.x + d.x, y: ship.y + d.y };
  const click = { type: "course", id: null, to, speed: 1 } as const;
  expect(obey(game, click)).toEqual([]);
  expect(ship.sail).toBe(1);
  expect(ship.anchored).toBe(false);
  expect(obey(game, { ...click, speed: 2 })).toEqual([]);
  expect(ship.sail).toBe(2);
  expect(parseSave(writeSave(game)).course).toMatchObject({ speed: 2 });
  obey(game, { type: "rudder", to: 1 });
  expect(game.course).toBeUndefined();
  obey(game, click);
  for (let t = 0; t < 3600 && game.course; t++) step(game, []);
  expect(game.course).toBeUndefined();
  expect(dist(ship, to)).toBeLessThan(70);
  expect(ship.sail).toBe(0);
});
it("diverts a captain and freezes deliveries until explicitly resumed", () => {
  const { game, a } = shipping();
  const c = command(
    game,
    {},
    {
      order: { kind: "supply", from: game.home, to: a.island },
      leg: { from: game.home, left: 0, lands: 1 },
      island: a.island,
    },
  );
  const boat = alongside(game, c);
  const to = { x: game.ship.x + 340, y: game.ship.y };
  expect(obey(game, { type: "course", id: c.id, to, speed: 1 })).toEqual([]);
  expect(boat.ship.sail).toBe(1);
  expect(c.leg).toBeNull();
  const start = { ...boat.ship };
  for (let i = 0; i < 90; i++) step(game, []);
  expect(dist(start, boat.ship)).toBeGreaterThan(1);
  sailOn(game, c, 1);
  land(game, c);
  expect(c.leg).toBeNull();
  expect(c.course).toBeTruthy();
  expect(c.order?.kind).toBe("supply");
  const copy = parseSave(writeSave(game));
  expect(copy.captains[0]?.course).toBeTruthy();
  expect(obey(copy, { type: "resume", id: c.id })).toEqual([]);
  expect(copy.captains[0]?.course).toBeUndefined();
  expect(copy.captains[0]?.leg).toBeTruthy();
});
it("resumes from the nearest island and keeps the port where the cargo was loaded", () => {
  const { game, a } = shipping();
  const c = command(
    game,
    {},
    {
      island: game.home,
      order: { kind: "supply", from: game.home, to: a.island },
      leg: { from: a.island, left: 0, lands: 1 },
    },
  );
  const boat = alongside(game, c);
  expect(obey(game, { type: "course", id: c.id, to: game.ship, speed: 1 })).toEqual([]);
  Object.assign(boat.ship, { x: game.ship.x, y: game.ship.y });
  expect(obey(game, { type: "resume", id: c.id })).toEqual([]);
  expect(c.leg).toMatchObject({ from: game.home, loaded: a.island });
  expect(obey(game, { type: "course", id: c.id, to: game.ship, speed: 2 })).toEqual([]);
  expect(c.course?.from).toBe(a.island);
  expect(obey(game, { type: "resume", id: c.id })).toEqual([]);
  expect(c.leg).toMatchObject({ from: game.home, loaded: a.island });
});
it("aims off the coast and refuses invalid targets and malformed saved courses", () => {
  const { game, a } = shipping();
  const to = islandById(game.world, a.island);
  expect(obey(game, { type: "course", id: null, to, speed: 1 })).toEqual([]);
  if (!game.course) throw Error("No course");
  expect(dist(game.course, to)).toBeGreaterThan(Math.min(...to.coast));
  expect(obey(game, { type: "course", id: 1000, to, speed: 1 })).toMatchObject([
    { type: "refused" },
  ]);
  expect(obey(game, { type: "course", id: null, to: { x: NaN, y: 7 }, speed: 1 })).toMatchObject([
    { type: "refused" },
  ]);
  const save = JSON.parse(writeSave(game));
  save.game.course.speed = 3;
  expect(() => parseSave(JSON.stringify(save))).toThrow();
});

it("takes a captain out from a berth and rounds the island to a mark on the far side", () => {
  const { game } = shipping();
  const c = commission(game, game.home);
  const to = { x: game.ship.x - 90, y: game.ship.y - 290 };
  expect(obey(game, { type: "course", id: c.id, speed: 1, to })).toEqual([]);
  for (let i = 0; i < 7200 && !c.course?.arrived; i++) step(game, []);
  expect(c.course?.arrived).toBe(true);
  expect(dist(c.ship, to)).toBeLessThan(65);
  expect(c.leg).toBeNull();
});

it("puts a harvest and what had no room ashore when a supply captain returns from a diversion", () => {
  const { game, a } = shipping();
  const c = commission(game, game.home, {
    order: {
      kind: "supply",
      from: game.home,
      to: a.island,
      cargo: { out: ["timber"], back: ["ore"] },
    },
  });
  sailOn(game, c, 0);
  if (!c.leg) throw Error("Missing crossing");
  // The shelf fills en route. Only one timber fits on arrival.
  a.stores.timber = roomAt(a, game) - 1;
  const sent = c.ship.hold.timber;
  expect(sent).toBeGreaterThan(1);
  game.tick = c.leg.lands;
  land(game, c);
  expect(c.ship.hold.timber).toBe(sent - 1);
  a.stores.timber = 0;
  c.ship.hold.ore = 2;
  divertAtStop(game, c);
  expect([c.ship.hold.timber, c.ship.hold.ore]).toEqual([0, 0]);
  expect([a.stores.timber, a.stores.ore]).toEqual([sent - 1, 2]);
});

it.each(["player", "captain"])("limits a stranded %s to the nearest sea", (owner) => {
  const g = embark("shelter");
  const c = owner === "captain" ? command(g, { kind: "brig" }) : null;
  const ship = c ? alongside(g, c).ship : g.ship;
  const [first, , , fourth] = watersOf(g.world).crossings;
  if (!first || !fourth) throw Error("Missing crossing");
  const { start, end, from } = fourth;
  Object.assign(ship, {
    kind: "brig",
    x: start.x + (end.x - start.x) * 0.05,
    y: start.y + (end.y - start.y) * 0.05,
  });
  const click = { type: "course", id: c?.id ?? null, speed: 1 } as const;
  for (const to of [first.to, islandById(g.world, g.home)]) {
    expect(canGetTo({ world: g.world, ship }, to)).toBe(true);
    expect(obey(g, { ...click, to })).toEqual([{ type: "refused", why: "not-now" }]);
  }
  expect(obey(g, { ...click, to: from })).toEqual([]);
});

it("lets a stranded ship return home across the border when that shelf is nearest", () => {
  const g = embark("shelter");
  Object.assign(g.ship, homeBorder(g).at(20));
  expect(reasonable(g.world, g.ship)).toBe(false);
  expect(obey(g, { type: "course", id: null, to: islandById(g.world, g.home), speed: 1 })).toEqual(
    [],
  );
});

it("a captain gives up a chase beyond the shallows even within the home sea", () => {
  const g = embark("chase");
  const c = command(g, { kind: "skiff" });
  const boat = alongside(g, c);
  const trader = addBoat(g, "trader");
  expect(
    obey(g, { type: "course", id: c.id, to: trader.ship, chase: trader.id, speed: 1 }),
  ).toEqual([]);
  if (!c.course) throw Error("Missing chase");
  Object.assign(trader.ship, homeBorder(g).at(-100));
  expect(reasonable(g.world, trader.ship)).toBe(true);
  pilotCourse(g, boat.ship, c.course);
  expect(c.course.chase).toBeUndefined();
  expect(c.course.arrived).toBe(true);
});
