import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { accountOf } from "../../src/app/account";
import { contactOn } from "../../src/app/contact";
import { regionReports } from "../../src/app/empire";
import { hubReport } from "../../src/app/hub";
import { ACCOUNT } from "../../src/content/hub-words";
import { HULLS } from "../../src/content/hulls";
import { TIDINGS } from "../../src/content/powers";
import { ROUGH, TICKS_PER_SECOND } from "../../src/content/tuning";
import { captainCrossing } from "../../src/sim/convoy";
import { canPlot, forecast, passCrossing, passDepth, returningHome } from "../../src/sim/deeps";
import { crossingAt, depthAt, watersOf } from "../../src/sim/depths";
import { thePlanet } from "../../src/sim/frozen";
import { embark, obey } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { barTo, claimsHere, takeIsland } from "../../src/sim/holdings";
import { marketHere } from "../../src/sim/market";
import { freshNeon } from "../../src/sim/neon";
import { link, tradeBoat } from "../../src/sim/network";
import { passNews } from "../../src/sim/news";
import { bonusOf, controlled, controls, hasBonus } from "../../src/sim/regions";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { fitness } from "../../src/sim/waterway";
import { channelTo, coastRadius, regionAt, type World } from "../../src/sim/world";
import { command } from "../helpers/captains";
import { seaOf } from "../helpers/difficulty";
import { anchorBy } from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";

it("offers the same claims on empty stopover land as on an unwritten rim island", () => {
  const claims = (region: number) => {
    const g = embark("gap");
    g.ship.gear = ["muskets"];
    const island = emptyIslands(g).find((i) => i.region === region);
    if (!island) throw Error("missing empty island");
    anchorBy(g, island);
    expect(barTo(g, island.id, "force")).toBeNull();
    const offers = claimsHere(g)
      .filter((c) => c.island === island.id)
      .map((c) => c.how);
    expect(offers).toContain("outpost");
    const events = obey(g, { type: "assault" });
    if (offers.includes("force")) expect(events.some((e) => e.type === "refused")).toBe(false);
    else expect(events).toEqual([{ type: "refused", why: "not-now" }]);
    return offers;
  };
  expect(claims(25)).toEqual(claims(15));
});

function original(world: World, sites: number) {
  const before = {
    ...world,
    regions: world.regions.slice(0, 25),
    islands: world.islands.slice(0, 153),
    ports: world.ports.slice(0, 31),
    sites: world.sites.slice(0, sites),
  };
  return createHash("sha256").update(JSON.stringify(before)).digest("hex");
}

it("keeps every original region, name, coast, port and site in its frozen position", () => {
  expect([original(thePlanet().world, 328), original(embark("stops").world, 329)]).toEqual([
    "259015d7fe4e1b2ebbc16cd63fd968dfc9b446cf427457aadea4d7c8d23ebd0d",
    "d5649ce0cc2969957e675c8d1d403677d15e1ad1c35a7a12dbf7a5379aaf41f4",
  ]);
});

it("keeps the seeded additions fixed too", () => {
  const w = embark("stops").world;
  const added = {
    regions: w.regions.slice(25),
    islands: w.islands.slice(153),
    sites: w.sites.slice(329),
    ports: w.ports.slice(31),
  };
  expect(createHash("sha256").update(JSON.stringify(added)).digest("hex")).toBe(
    "85f5e04bd8bc3d405877813d2ad727d9b9f3b34c009727400eea451e7e14b1d1",
  );
});

const pairs = [
  [14, 15],
  [16, 17],
  [17, 18],
  [18, 19],
  [24, 23],
  [22, 21],
  [21, 20],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 1],
] as const;
it("adds only the eleven midpoint clusters, with ordinary ports and resources but no rulers or contacts", () => {
  const g = embark("plain");
  const { world } = g;
  const rings = world.regions.map((r) => r.ring);
  expect(rings).toHaveLength(36);
  expect(
    ["rim", "deep", "inner", "hub", "stopover"].map((k) => rings.filter((r) => r === k).length),
  ).toEqual([12, 8, 4, 1, 11]);
  for (const [a, b] of pairs) {
    const from = seaOf(world.regions, a),
      to = seaOf(world.regions, b);
    const stop = regionAt(world, { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
    expect(stop).toMatchObject({
      ring: "stopover",
      difficulty: to.difficulty,
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
    });
    const land = world.islands.filter((i) => i.region === stop.id);
    expect([3, 4]).toContain(land.length);
    for (const island of land) {
      expect(regionAt(world, island)).toBe(stop);
      expect(
        world.islands.every(
          (other) =>
            other === island ||
            dist(other, island) - other.reach - island.reach >= channelTo(other, island.region),
        ),
      ).toBe(true);
      expect(island.id).toBeGreaterThanOrEqual(153);
      expect(contactOn(g, island.id)).toBeNull();
      expect(g.domains.some((d) => d.island === island.id)).toBe(false);
      expect(world.sites.some((s) => s.island === island.id)).toBe(true);
    }
    const port = land.find((i) => world.ports.some((p) => p.island === i.id));
    if (!port) throw Error("no port");
    anchorBy(g, port);
    expect(marketHere(g)).not.toBeNull();
  }
});

it("links every island without earning any regional bonus or hub progress", () => {
  const g = embark("links");
  const before = hubReport(g).regions;
  expect(before.of).toBe(24);
  const stops = g.world.regions.slice(25);
  expect(stops).toHaveLength(11);
  for (const { id } of stops) {
    for (const i of g.world.islands.filter((i) => i.region === id)) {
      expect(takeIsland(g, i.id, "force").map((e) => e.type)).not.toContain("region-won");
      expect(g.claimedSkiffs).toContain(i.id);
      expect(link(g, i.id, g.home)).toEqual([]);
    }
    expect(controls(g, id)).toBe(false);
    expect(controlled(g)[id]).toBe(false);
    expect(hasBonus(g, id, bonusOf(id))).toBe(false);
  }
  expect(g.holdings.every((h) => tradeBoat(g, h))).toBe(true);
  expect(hubReport(g).regions).toEqual(before);
  expect(regionReports(g).map((r) => r.region)).toEqual([13]);
  expect(parseSave(writeSave(g))).toEqual(g);
  g.hub.settled = g.tick;
  expect(accountOf(g)).toContainEqual({
    label: ACCOUNT.labels.regions,
    says: ACCOUNT.regions(0, 24),
  });
});

it("opens and resaves a previous voyage on its original 25 regions", () => {
  const g = embark("stops");
  g.world.regions.length = 25;
  g.world.islands.length = 153;
  g.world.ports.length = 31;
  g.world.sites.length = 329;
  g.neon = freshNeon(g.seed, g.world.islands);
  const file = JSON.parse(writeSave(g));
  file.version = SAVE_VERSION - 1;
  const old = parseSave(JSON.stringify(file));
  expect(parseSave(writeSave(old))).toEqual(g);
  expect(watersOf(old.world).shelves).toHaveLength(25);
});

it("keeps both legs equally rough and lets a weakened ship leave only toward home", () => {
  const g = embark("back");
  const { world, ship } = g;
  const legs = watersOf(world).legs;
  expect(legs).toHaveLength(19);
  for (const [a, b] of pairs.slice(0, 7)) {
    const from = seaOf(world.regions, a),
      to = seaOf(world.regions, b);
    const stop = regionAt(world, { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
    const shelf = watersOf(world).shelves[stop.id];
    if (!shelf) throw Error("missing shelf");
    const both = legs.filter((l) => l.from === shelf || l.to === shelf);
    expect(both.map((l) => l.roughness)).toEqual([to.difficulty, to.difficulty]);
    for (const dest of [from, to]) {
      const outward = dest === to;
      const heading = Math.atan2(dest.y - stop.y, dest.x - stop.x);
      const at = (off: number) => ({
        x: stop.x + Math.cos(heading) * (coastRadius(shelf, heading) + off),
        y: stop.y + Math.sin(heading) * (coastRadius(shelf, heading) + off),
      });
      Object.assign(ship, at(-1), { hull: 0.001, anchored: false, heading });
      const leg = both.find((l) => l.from.region === dest.id || l.to.region === dest.id);
      if (!leg) throw Error("missing leg");
      expect(canPlot(world, ship, ship, dest)).toBe(!outward);
      expect(forecast(world, ship, leg)).toBe(outward ? "back" : "battered");
      Object.assign(ship, at(1));
      const events = passDepth(g, "none", at(-1));
      expect(events.some((e) => e.type === "turned-back")).toBe(outward);
      expect(ship.hull).toBeGreaterThan(0);
      if (outward) {
        expect(depthAt(world, ship)).toBe("shallow");
        expect(regionAt(world, ship)).toBe(stop);
      } else {
        expect(ship.departure).toBe(stop.id);
        expect(parseSave(writeSave(g)).ship.departure).toBe(stop.id);
        delete ship.departure;
      }
    }
  }
});

it("charges a ship one short about half on each leg and one crossing in total, even with a stop", () => {
  const g = embark("wear");
  const { world, ship } = g;
  for (const [gap, { shelf: stop }] of watersOf(world).stops) {
    const n = gap.roughness;
    const kind = n === 2 ? "cutter" : "brig";
    Object.assign(ship, {
      kind,
      drive: n === 6 ? "steam" : "sail",
      gear: n >= 5 ? ["strakes"] : [],
      anchored: false,
      hull: 100,
    });
    expect(fitness(ship)).toBe(n - 1);
    const speed = ((ROUGH.usual * HULLS[kind].speed) / HULLS.skiff.speed) * ROUGH.speed[1];
    const legs = watersOf(world).legs.filter((l) => l.from === stop || l.to === stop);
    if (gap.from.y > gap.to.y) legs.reverse();
    for (const leg of legs) {
      const [a, b] = leg.from.y < leg.to.y ? [leg.start, leg.end] : [leg.end, leg.start];
      const ticks = Math.round((leg.length / speed) * TICKS_PER_SECOND);
      const at = (i: number) => ({
        x: a.x + ((b.x - a.x) * i) / ticks,
        y: a.y + ((b.y - a.y) * i) / ticks,
      });
      const before = ship.hull;
      delete ship.departure;
      for (let i = 1; i < ticks; i++) {
        Object.assign(ship, at(i));
        const c = crossingAt(world, ship);
        if (!c || passCrossing(g, ship, c, at(i - 1))) throw Error("no passage");
      }
      expect(before - ship.hull).toBeGreaterThan(23);
      expect(before - ship.hull).toBeLessThan(32);
    }
    const stopping = 100 - ship.hull;
    expect(stopping).toBeCloseTo(55, 0);
    // Sail the full length parallel to the gap, just outside the stop's reach.
    const dx = (gap.end.x - gap.start.x) / gap.length;
    const dy = (gap.end.y - gap.start.y) / gap.length;
    const off = stop.reach + 1;
    const at = (d: number) => ({
      x: gap.start.x + d * dx - off * dy,
      y: gap.start.y + d * dy + off * dx,
    });
    ship.hull = 100;
    ship.departure = gap.from.region;
    const steps = Math.round(gap.length / speed);
    for (let i = 1; i < steps; i++) {
      Object.assign(ship, at(i * speed));
      const c = crossingAt(world, ship);
      if (c) {
        expect(c).toBe(gap);
        expect(passCrossing(g, ship, c, at((i - 1) * speed), TICKS_PER_SECOND)).toBe(false);
      }
    }
    expect(Math.abs(100 - ship.hull - stopping)).toBeLessThan(stopping * 0.15);
  }
});

it("puts a captain back at the stop without advancing the flagship's clock", () => {
  const g = embark("second half");
  const leg = watersOf(g.world).legs[2];
  if (!leg) throw Error("no second leg");
  const c = command(g, { kind: "skiff", hands: 2, anchored: false });
  const clock = g.tick;
  const dx = (leg.end.x - leg.start.x) / leg.length,
    dy = (leg.end.y - leg.start.y) / leg.length;
  const from = { x: leg.start.x - dx, y: leg.start.y - dy };
  Object.assign(c.ship, { x: leg.start.x + dx, y: leg.start.y + dy });
  expect(captainCrossing(g, c, c.ship, from)).toEqual({ type: "turned-back" });
  expect(c.ready).toBe(clock + ticksIn(0.5));
  expect(g.tick).toBe(clock);
  expect(depthAt(g.world, c.ship)).toBe("shallow");
  expect(regionAt(g.world, c.ship).id).toBe(leg.from.region);
});

it("doesn't spare an outward leak on the way to a harder stop", () => {
  const g = embark("leaking");
  const leg = watersOf(g.world).legs[1];
  if (!leg) throw Error("missing leg");
  Object.assign(g.ship, { x: leg.from.x, y: leg.from.y, anchored: false });
  g.course = { x: leg.to.x, y: leg.to.y, speed: 2 };
  expect(returningHome(g, g.ship)).toBe(false);
});

it("gives stopover ports news without shifting the old ports' draws", () => {
  const g = embark("tidings");
  const old = structuredClone(g);
  old.world.ports.length = 31;
  let heard = false;
  for (let i = 0; i < 100; i++) {
    g.tick += ticksIn(TIDINGS.every);
    old.tick = g.tick;
    for (const game of [g, old]) passNews(game, TIDINGS.every);
    heard ||= g.world.ports.slice(31).some((p) => p.news);
    expect(g.rng).toEqual(old.rng);
  }
  expect(g.world.ports.slice(0, 31)).toEqual(old.world.ports);
  expect(heard).toBe(true);
});
