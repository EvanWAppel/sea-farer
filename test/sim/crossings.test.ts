import { expect, it } from "vitest";
import { CAPTAINS } from "../../src/content/captains";
import { DRIVE_IDS } from "../../src/content/drives";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { CREW, ROUGH, TICKS_PER_SECOND } from "../../src/content/tuning";
import { passBoats } from "../../src/sim/boats";
import { orderCaptain, passCaptains } from "../../src/sim/captains";
import { setOut, whereabouts } from "../../src/sim/convoy";
import { forecast, passDepth, reachableWaters } from "../../src/sim/deeps";
import { type Crossing, crossingAt, depthAt, watersOf } from "../../src/sim/depths";
import { cargoWorth, sendFleet } from "../../src/sim/fleets";
import { embark, obey, step } from "../../src/sim/game";
import { dist, type Vec } from "../../src/sim/geometry";
import { takeIsland } from "../../src/sim/holdings";
import { sailOn } from "../../src/sim/routes";
import { parseSave, writeSave } from "../../src/sim/save";
import { conflictAt } from "../../src/sim/sea-memory";
import { ticksIn } from "../../src/sim/state";
import { wearBoats } from "../../src/sim/storm";
import { fitness } from "../../src/sim/waterway";
import { islandById, regionAt } from "../../src/sim/world";
import { alongside, command } from "../helpers/captains";
import { clearTheSky } from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";
import { commission, passFor } from "../helpers/routes";
import { addWeather } from "../helpers/weather";

function outward(c: Crossing) {
  const [a, b] = c.from.y < c.to.y ? [c.start, c.end] : [c.end, c.start];
  const at = (off: number) => ({
    x: a.x + ((b.x - a.x) * off) / c.length,
    y: a.y + ((b.y - a.y) * off) / c.length,
  });
  return { at, heading: Math.atan2(b.y - a.y, b.x - a.x) };
}
it("foretells the result for every hull, drive and crossing out", () => {
  const g = embark("out");
  const { world, ship } = g;
  for (const c of watersOf(world).legs) {
    const { at, heading } = outward(c);
    const from = at(-2);
    expect(depthAt(world, from)).toBe("shallow");
    for (const kind of HULL_IDS)
      for (const drive of DRIVE_IDS)
        for (const gear of [[], ["strakes"]]) {
          Object.assign(ship, from, {
            kind,
            drive,
            gear,
            heading,
            anchored: false,
            hull: 80,
            hands: HULLS[kind].minHands,
          });
          const short = c.roughness - fitness(ship);
          const result = short <= 0 ? "fit" : short === 1 ? "battered" : "back";
          expect(forecast(world, ship, c)).toBe(result);
          const was = g.tick,
            hold = { ...ship.hold },
            hands = ship.hands;
          Object.assign(ship, at(2));
          const events = passDepth(g, "none", from);
          if (short > 1) {
            expect(events).toContainEqual({ type: "turned-back" });
            expect(g.tick - was).toBe(ticksIn(0.5));
            expect(depthAt(world, ship)).toBe("shallow");
            expect(regionAt(world, ship)).toBe(regionAt(world, from));
            expect(Math.cos(ship.heading - heading)).toBeLessThan(0);
            expect(ship).toMatchObject({ hull: 80, hold, hands });
          } else {
            expect(g.tick).toBe(was);
            if (short === 1) expect(ship.hull).toBeLessThan(80);
            else expect(ship.hull).toBe(80);
            Object.assign(ship, from);
            passDepth(g, "none", from);
          }
        }
  }
});

it("keeps even a leaking skiff afloat all the way home on both sides", () => {
  const g = clearTheSky(embark("home"));
  const { world, ship } = g;
  for (const c of watersOf(world).legs) {
    const { at, heading } = outward(c);
    Object.assign(ship, at(c.length + 1), {
      heading: heading + Math.PI,
      hull: 0.001,
      anchored: false,
      speed: 120,
      sail: 2,
    });
    expect(forecast(world, ship, c)).toBe("battered");
    expect(obey(g, { type: "course", id: null, to: at(-20), speed: 2 })).toEqual([]);
    delete g.course;
    for (const off of [c.length + 1, c.length / 2, 1]) {
      Object.assign(ship, at(off), { speed: 120 });
      step(g, []);
      expect(g.losses).toBe(0);
      expect(ship.hull).toBeGreaterThan(0);
      expect(ship.hull).toBeLessThanOrEqual(0.001);
    }
    expect(depthAt(world, ship)).toBe("shallow");
    expect(dist(ship, at(0))).toBeLessThan(10);
  }
});

it.each([true, false])(
  "remembers the departure beyond halfway, including after losing fitness and reloading (outward %s)",
  (out) => {
    let g = embark("about");
    const c = watersOf(g.world).crossings[2];
    if (!c) throw Error("missing crossing");
    const { at, heading } = outward(c);
    const start = out ? -2 : c.length + 2;
    const to = at(out ? -30 : c.length + 30);
    Object.assign(g.ship, at(out ? 2 : c.length - 2), {
      kind: "brig",
      heading: out ? heading : heading + Math.PI,
      anchored: false,
    });
    passDepth(g, "none", at(start));
    Object.assign(g.ship, at(out ? 0.8 * c.length : 0.2 * c.length), {
      kind: "skiff",
      hull: 1,
      heading: out ? heading + Math.PI : heading,
    });
    g = parseSave(writeSave(g));
    expect(obey(g, { type: "course", id: null, to, speed: 1 })).toEqual([]);
    const was = g.tick;
    passDepth(g, "in", at(out ? 0.81 * c.length : 0.19 * c.length));
    expect(g.tick).toBe(was);
    expect(g.ship.hull).toBeGreaterThan(0);
    Object.assign(g.ship, to);
    passDepth(g, "in", at(out ? 1 : c.length - 1));
    expect(g.ship.departure).toBeUndefined();
  },
);

it.each(["player", "captain"])(
  "allows a %s one step short, refuses two, and turns a ship at the helm back",
  (owner) => {
    const g = embark("orders");
    const c = owner === "captain" ? command(g, { kind: "skiff", hands: 2 }) : null;
    const ship = c ? alongside(g, c).ship : g.ship;
    const [first, second] = watersOf(g.world).crossings;
    if (!first || !second) throw Error("missing crossing");
    const plot = (to: Vec) => obey(g, { type: "course", id: c?.id ?? null, to, speed: 2 });
    expect(plot(first.to)).toEqual([]);
    expect(plot(second.to)).toEqual([{ type: "refused", why: "too-deep" }]);
    const { at, heading } = outward(second);
    Object.assign(ship, at(-0.1), { heading, speed: 120, sail: 2, anchored: false });
    const before = ship.hull;
    const events = c ? passBoats(g) : step(g, []);
    expect(events.map((e) => e.type)).toContain("turned-back");
    expect(ship.hull).toBe(before);
    expect(depthAt(g.world, ship)).toBe("shallow");
    expect((c ?? g).course?.arrived ?? true).toBe(true);
  },
);

it("charges a captain sailing out of sight", () => {
  const g = embark("leg");
  const gap = watersOf(g.world).crossings[0];
  if (!gap) throw Error("missing gap");
  const end = g.world.islands.find((i) => i.region === gap.to.region);
  if (!end) throw Error("no island");
  const hired = command(g, { kind: "skiff", hands: 2 });
  setOut(g, hired, end.id);
  if (!hired.leg) throw Error("not sailing");
  g.tick = Math.floor(hired.leg.lands / 2);
  expect(crossingAt(g.world, whereabouts(g, hired))).toBe(gap);
  passCaptains(g, 1 / ticksIn(1));
  expect(hired.ship.hull).toBeLessThan(100);
});

it("puts an unseen captain out of use for half a day without moving the player's clock", () => {
  const g = embark("far away");
  const gap = watersOf(g.world).crossings[1];
  const start = g.world.islands.find((i) => i.region === gap?.from.region);
  const end = g.world.islands.find((i) => i.region === gap?.to.region);
  if (!start || !end) throw Error("no voyage");
  const c = command(g, { kind: "skiff", hands: 2 });
  setOut(g, c, end.id, start.id);
  if (!c.leg) throw Error("not sailing");
  // The midpoint is now a sheltered stop. Sample the outward leg before it.
  g.tick = Math.floor(c.leg.lands / 4);
  expect(crossingAt(g.world, whereabouts(g, c))).toBe(gap);
  const before = g.tick;
  expect(passCaptains(g, 1 / ticksIn(1))).toContainEqual({ type: "turned-back" });
  expect(g.tick).toBe(before);
  expect(c.ready).toBe(before + ticksIn(ROUGH.turnDays));
  expect(c.leg).toBeNull();
  const plot = () => obey(g, { type: "course", id: c.id, to: start, speed: 1 });
  g.tick = c.ready - 1;
  expect(plot()).toMatchObject([{ type: "refused" }]);
  expect(obey(g, { type: "order-captain", id: c.id, order: { kind: "escort" } })).toMatchObject([
    { type: "refused" },
  ]);
  g.tick++;
  expect(plot()).toEqual([]);
});

it("holds a diverted captain still through reload, without eating or resuming early", () => {
  const g = embark("diverted");
  const c = command(g, { kind: "skiff", hands: 2 });
  const boat = alongside(g, c);
  const gap = watersOf(g.world).crossings[1];
  if (!gap) throw Error("no gap");
  const { at, heading } = outward(gap);
  Object.assign(boat.ship, at(-0.1), { heading, speed: 120, sail: 2, anchored: false });
  c.course = { ...at(gap.length), speed: 2, from: g.home };
  g.tick = 1;
  expect(passBoats(g)).toContainEqual({ type: "turned-back" });
  expect(g.tick).toBe(1);
  const back = parseSave(writeSave(g));
  const captain = back.captains[0];
  if (!captain) throw Error("missing captain");
  expect(captain.ready).toBe(g.tick + ticksIn(ROUGH.turnDays));
  const from = { x: boat.ship.x, y: boat.ship.y };
  const resume = () => obey(back, { type: "resume", id: c.id });
  addWeather(back, { ...from, strength: 3 });
  wearBoats(back, 1);
  expect(captain.ship.hull).toBe(100);
  back.tick = captain.ready - 1;
  passCaptains(back, ROUGH.turnDays - 1 / ticksIn(1));
  passBoats(back);
  expect(back.boats[0]?.ship).toMatchObject(from);
  expect(captain.ship.meal).toBe(0);
  expect(resume()).toMatchObject([{ type: "refused" }]);
  back.tick++;
  expect(resume()).toEqual([]);
  expect(captain.leg).not.toBeNull();
});

it("opens a previous save with a port turnround that can still be interrupted", () => {
  const g = embark("turnround");
  const c = command(g, {}, { ready: ticksIn(CAPTAINS.turnround) });
  const file = JSON.parse(writeSave(g));
  const back = parseSave(JSON.stringify({ ...file, version: 30 }));
  expect(back.captains[0]?.putBack).toBeUndefined();
  expect(obey(back, { type: "course", id: c.id, to: g.ship, speed: 1 })).toEqual([]);
});

it("works through the lost half-day for everyone else, including the tick of refusal", () => {
  const g = embark("time lost");
  const gap = watersOf(g.world).crossings[1];
  if (!gap) throw Error("no gap");
  const { at, heading } = outward(gap);
  const c = command(g, {}, { order: null });
  const port = g.world.islands.find((i) => i.region === gap.from.region);
  if (!port) throw Error("no island");
  setOut(g, c, port.id);
  const food = c.ship.hold.provisions;
  const trader = g.powers[0];
  if (!trader || trader.seat === null) throw Error("no trader");
  trader.thinks = ticksIn(1);
  const trade = sendFleet(g, trader, { why: "trade", from: trader.seat, to: g.home, strength: 1 });
  trade.lands = ticksIn(ROUGH.turnDays / 2);
  const paid = trader.coin + cargoWorth(g, trader.id, trade.from, trade.to);
  const slow = TICKS_PER_SECOND / 2;
  g.jobs.push({ recipe: "planks", ticks: 1 }, { recipe: "hold", ticks: ticksIn(1) });
  g.industry.push({ island: g.home, warehouses: 0, collectors: [{ good: "timber", next: slow }] });
  g.tick = slow - 1;
  const elapsed = ticksIn(ROUGH.turnDays);
  Object.assign(g.ship, at(-0.1), { heading, speed: 120, sail: 2, anchored: false, meal: 0.99 });
  const hold = { ...g.ship.hold };
  const events = step(g, []);
  expect(events).toContainEqual({ type: "turned-back" });
  expect(g.tick).toBe(slow + elapsed);
  expect(g.jobs.map((j) => j.ticks)).toEqual([0, ticksIn(1) - elapsed]);
  expect(g.stores.timber).toBe(1);
  expect(g.ship).toMatchObject({ hold, meal: 0.99 });
  expect(c.ship.meal + food - c.ship.hold.provisions).toBeCloseTo(
    c.ship.hands * CREW.eats * ((elapsed + slow) / ticksIn(1)),
  );
  expect(g.fleets).not.toContain(trade);
  expect(trader.coin).toBe(paid);
});

it("clears a rejected plotted course and opens the save after the lost half-day", () => {
  const g = embark("put back");
  const gap = watersOf(g.world).crossings[1];
  if (!gap) throw Error("no gap");
  const { heading, at } = outward(gap);
  Object.assign(g.ship, at(-0.5), { heading, sail: 2, speed: 120, anchored: false });
  g.region = gap.from.region;
  const before = g.tick;
  expect(step(g, [])).toContainEqual({ type: "turned-back" });
  expect(g.tick - before).toBe(ticksIn(0.5) + 1);
  expect(parseSave(writeSave(g)).ship).toEqual(g.ship);
});

it("allows home from every sea without opening the other side beyond the ship's reach", () => {
  const g = embark("map");
  const seas = g.world.regions.filter((r) => r.ring === "rim");
  for (const from of seas)
    for (const to of seas) {
      Object.assign(g.ship, { x: from.x, y: from.y });
      const can =
        to.difficulty <= 1 ||
        from.difficulty === 6 ||
        (to.x * from.x >= 0 && to.difficulty <= from.difficulty);
      const shelf = watersOf(g.world).shelves[to.id];
      if (!shelf) throw Error("missing shelf");
      expect(reachableWaters(g.world, g.ship).has(shelf)).toBe(can);
      // A course to where the ship is already lands there, and the place may have something to say.
      const events = obey(g, { type: "course", id: null, to, speed: 1 });
      expect(
        events.filter((e) => from !== to || e.type === "refused"),
        `${from.name} to ${to.name}`,
      ).toEqual(can ? [] : [{ type: "refused", why: "too-deep" }]);
    }
});

it("returns an engined ship before burning fuel on the refused tick", () => {
  const g = embark("fuel");
  const gap = watersOf(g.world).crossings[2];
  if (!gap) throw Error("missing gap");
  const { heading, at } = outward(gap);
  Object.assign(g.ship, at(-0.5), {
    heading,
    sail: 2,
    speed: 120,
    anchored: false,
    drive: "steam",
  });
  g.ship.hold.coal = 2;
  g.region = gap.from.region;
  const hold = { ...g.ship.hold };
  expect(step(g, [])).toContainEqual({ type: "turned-back" });
  expect(g.ship.hold).toEqual(hold);
});

it.each([18, 20])(
  "sends a cutter from the farthest sea straight home to patrol sea %i",
  (region) => {
    const g = embark("gap");
    // A warlord's seat (now including Highwater) cannot be a patrol outpost yet.
    const islands = emptyIslands(g).filter((i) => !conflictAt(g.world, i));
    const a = islands.find((i) => i.region === 19);
    const b = islands.find((i) => i.region === region);
    if (!a || !b) throw Error("missing outpost");
    takeIsland(g, a.id, "outpost");
    takeIsland(g, b.id, "outpost");
    const c = commission(g, a.id, {}, { kind: "cutter" });
    c.ship.hold.provisions = 10;
    expect(orderCaptain(g, c.id, { kind: "patrol", region })).toEqual([]);
    sailOn(g, c, 0);
    expect(c.island).toBe(b.id);
    if (!c.leg) throw Error("missing patrol voyage");
    expect(parseSave(writeSave(g)).captains[0]?.leg).toEqual(c.leg);
    const events = passFor(g, c.leg.lands / ticksIn(1) + 0.1);
    expect(events.map((e) => e.type)).not.toContain("captain-sunk");
    expect(c.ship.hull).toBeGreaterThan(0);
    expect(c.leg).toBeNull();
    expect(c.island).toBe(b.id);
  },
);

it("opens a cutter's patrol saved with the old long route from sea 19", () => {
  const g = embark("gap");
  takeIsland(g, 103, "outpost");
  takeIsland(g, 95, "outpost");
  const c = commission(
    g,
    95,
    {
      order: { kind: "patrol", region: 18 },
      leg: { from: 103, left: 0, lands: 68890, pace: 23760 },
    },
    { kind: "cutter" },
  );
  expect(parseSave(writeSave(g)).captains[0]?.leg).toEqual(c.leg);
  if (!c.leg) throw Error("missing old voyage");
  c.leg.lands++;
  expect(() => parseSave(writeSave(g))).toThrow(/captains/);
});

it("keeps a captain's sailing skiff on the rim on a long voyage home", () => {
  const g = embark("long way");
  const gap = watersOf(g.world).crossings[4];
  const start = g.world.islands.find((i) => i.region === gap?.to.region);
  if (!start) throw Error("no departure");
  const c = command(g, { kind: "skiff", hands: 2 });
  setOut(g, c, g.home, start.id);
  if (!c.leg) throw Error("no voyage");
  for (let i = 1; i < 20; i++) {
    g.tick = Math.floor((c.leg.lands * i) / 20);
    expect(depthAt(g.world, whereabouts(g, c))).not.toBe("ocean");
  }
});

it("lets the pilot finish turning back after losing a fitting even while still drifting out", () => {
  const g = embark("tack");
  const gap = watersOf(g.world).crossings[2];
  if (!gap) throw Error("missing gap");
  const { heading, at } = outward(gap);
  Object.assign(g.ship, at(2), {
    kind: "cutter",
    gear: ["strakes"],
    heading,
    sail: 2,
    speed: 90,
    anchored: false,
  });
  passDepth(g, "none", at(-1));
  g.ship.gear = [];
  Object.assign(g.ship, at(gap.length / 2));
  expect(obey(g, { type: "course", id: null, to: at(-20), speed: 2 })).toEqual([]);
  expect(step(g, [])).not.toContainEqual({ type: "turned-back" });
  expect(g.course).toBeDefined();
});

it("does not arrest the ordinary leak of a fit ship sailing out", () => {
  const g = embark("outbound leak");
  const gap = watersOf(g.world).crossings[0];
  if (!gap) throw Error("missing gap");
  const { heading, at } = outward(gap);
  Object.assign(g.ship, at(-0.5), {
    kind: "cutter",
    heading,
    sail: 2,
    speed: 120,
    hull: 0.5,
    anchored: false,
  });
  step(g, []);
  expect(g.ship.hull).toBeLessThan(0.5);
});

it.each(["the meridian", "Arcadia"])(
  "spares a leaking skiff plotting home to %s",
  (destination) => {
    const g = clearTheSky(embark("home"));
    const home = islandById(g.world, g.home);
    const sea = g.world.regions.find(
      (r) => r.ring === "rim" && r.difficulty === 2 && r.x * home.x < 0,
    );
    if (!sea) throw Error("missing departure sea");
    const gap = watersOf(g.world).crossings.find(
      (c) => c.roughness === sea.difficulty && [c.from.region, c.to.region].includes(sea.id),
    );
    if (!gap) throw Error("missing crossing");
    const { at, heading } = outward(gap);
    Object.assign(g.ship, at(gap.length + 10), {
      heading: heading + Math.PI,
      hull: 0.001,
      sail: 2,
      speed: 100,
      anchored: false,
    });
    g.region = sea.id;
    expect(depthAt(g.world, g.ship)).toBe("shallow");
    const to = { x: destination === "Arcadia" ? home.x : 0, y: home.y };
    expect(obey(g, { type: "course", id: null, to, speed: 2 })).toEqual([]);
    step(g, []);
    expect(g.losses).toBe(0);
    expect(g.ship.hull).toBe(0.001);
  },
);

it("keeps the last fraction of hull during a homeward tack back into the departure shallows", () => {
  const g = clearTheSky(embark("tack home"));
  const gap = watersOf(g.world).crossings[3];
  if (!gap) throw Error("no gap");
  const { heading, at } = outward(gap);
  Object.assign(g.ship, at(gap.length + 10), {
    heading: heading + Math.PI,
    hull: 0.001,
    sail: 2,
    anchored: false,
  });
  g.region = gap.to.region;
  expect(obey(g, { type: "course", id: null, to: at(-120), speed: 2 })).toEqual([]);
  step(g, []);
  expect(g.losses).toBe(0);
  expect(g.ship.hull).toBe(0.001);
});
