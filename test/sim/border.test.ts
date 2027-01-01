import { expect, it } from "vitest";
import { TRAFFIC } from "../../src/content/boats";
import { passBeasts } from "../../src/sim/beasts";
import { newShip } from "../../src/sim/berth";
import { accost, boatInReach, confront, passBoats } from "../../src/sim/boats";
import { keepStation } from "../../src/sim/company";
import {
  callCaptains,
  goHome,
  harbourNear,
  isTooDeep,
  nearestIsland,
  orderNeeds,
} from "../../src/sim/convoy";
import { launchAt } from "../../src/sim/dealings";
import { tooDeepAt } from "../../src/sim/deeps";
import { windAt } from "../../src/sim/fields";
import { landFleets } from "../../src/sim/fleets";
import { embark, type Game, secondsOf } from "../../src/sim/game";
import { dist, polar } from "../../src/sim/geometry";
import { handlingOf, windOver } from "../../src/sim/handling";
import { hail } from "../../src/sim/meeting";
import { courseTo, sailorOf } from "../../src/sim/pilot";
import { passRaids, raidChance } from "../../src/sim/raids";
import { entersHome, reasonable } from "../../src/sim/reasonableSea";
import { landOf } from "../../src/sim/regions";
import { targetsAmong } from "../../src/sim/schemes";
import { comesIn, watchSky } from "../../src/sim/storm";
import { sector } from "../../src/sim/waterway";
import { alongside, command } from "../helpers/captains";
import { besideOcean, homeBorder } from "../helpers/deeps";
import { addBeast } from "../helpers/edge";
import { addBoat } from "../helpers/fight";
import { clearTheSky } from "../helpers/game";
import { hold } from "../helpers/holdings";
import { afloat, emptyRealm, give } from "../helpers/powers";
import { addWeather } from "../helpers/weather";

function island(g: Game, difficulty: number) {
  const i = g.world.islands.find(
    (i) =>
      i.id !== g.home &&
      g.world.regions[i.region]?.ring === "rim" &&
      g.world.regions[i.region]?.difficulty === difficulty &&
      !g.world.ports.some((p) => p.island === i.id),
  );
  if (!i) throw Error("missing island");
  return i;
}

it("calls off a raid and recalls its fleet in the home sea", () => {
  const g = emptyRealm();
  const to = island(g, 0).id;
  const fleet = afloat(g, { why: "attack", to, by: "salvage" });
  const h = hold(g, to, { raid: { by: fleet.by, lands: fleet.lands, strength: 1 } });
  expect(passRaids(g, 1)).toEqual([]);
  expect(h.raid).toBeNull();
  expect(g.fleets).toEqual([]);
  expect(raidChance(g, h)).toBe(0);
});

it("recalls a fleet due to land at home", () => {
  const g = emptyRealm();
  const to = island(g, 0).id;
  afloat(g, { why: "settle", to, by: "salvage", lands: g.tick });
  expect(landFleets(g)).toEqual([]);
  expect(g.fleets).toEqual([]);
  expect(g.domains).toEqual([]);
});

it("launchAt refuses a home holding even in war", () => {
  const g = emptyRealm();
  const p = g.powers[0];
  if (!p) throw Error("Missing power");
  p.terms.kind = "war";
  const seat = island(g, 1);
  give(g, p.id, seat.id);
  const h = hold(g, island(g, 0).id);
  // Isolate the region veto from the separate route check.
  Object.assign(landOf(g, h.island), { x: seat.x + 100, y: seat.y });
  expect(launchAt(g, p.id, h, 1)).toEqual([]);
  expect(h.raid).toBeNull();
  expect(g.fleets).toEqual([]);
});

it("rejects a power's scheme and attack when the segment between two foreign islands cuts through home", () => {
  const g = emptyRealm();
  const p = g.powers[0];
  if (!p) throw Error("Missing power");
  p.terms.kind = "war";
  const from = island(g, 1),
    to = island(g, 2);
  give(g, p.id, from.id, 20);
  const h = hold(g, to.id);
  for (const n of [3, 4]) hold(g, island(g, n).id);
  const aims = () => targetsAmong(g, p).some((t) => t.holding === h);
  Object.assign(from, { x: 11000, y: -39000 });
  Object.assign(to, { x: 11200, y: -39000 });
  expect(aims()).toBe(true);
  to.x = -11200;
  expect([
    reasonable(g.world, from),
    reasonable(g.world, to),
    entersHome(g.world, from, to),
  ]).toEqual([false, false, true]);
  expect(aims()).toBe(false);
  expect(launchAt(g, p.id, h, 1)).toEqual([]);
  expect(h.raid).toBeNull();
});

function border() {
  const g = clearTheSky(embark("border"));
  const { at, heading } = homeBorder(g);
  Object.assign(g.ship, at(-50), { heading, speed: 90, anchored: false, sail: 1 });
  g.tick = 1;
  return { g, at, heading };
}

it("gives a hostile hail across the border its own refusal", () => {
  const { g, at } = border();
  const pirate = addBoat(g, "pirate", at(50));
  expect(boatInReach(g)).toBeNull();
  expect(hail(g, pirate.id)).toEqual([{ type: "refused", why: "home-border" }]);
  expect(g.meeting).toBeNull();
});

it("a chaser abandons the chase between decisions", () => {
  const { g, at } = border();
  const b = addBoat(g, "pirate", { ...at(1000), anchored: true }, { mood: "chasing" });
  passBoats(g);
  expect(b.mood).toBe("sailing");
});

it("a visible hostile turns and sails away without entering or vanishing", () => {
  const { g, at, heading } = border();
  const b = addBoat(
    g,
    "pirate",
    { ...at(1), heading: heading - Math.PI, speed: 100 },
    { mood: "chasing" },
  );
  for (let i = 0; i < 450; i++, g.tick++) {
    passBoats(g);
    if (!g.boats.includes(b) || reasonable(g.world, b.ship))
      throw Error("lost the pirate at the border");
  }
  expect(dist(g.ship, b.ship)).toBeGreaterThan(400);
  expect(b.mood).toBe("sailing");
});

it("forecasts nothing while the ship stays in home waters", () => {
  const { g, at, heading } = border();
  const storm = addWeather(g, at(100));
  g.ship.heading = heading - Math.PI;
  expect(comesIn(g, storm, 5)).toBeNull();
  expect(comesIn(g, storm, 5, true)).toBeNull();
  expect(watchSky(g)).toEqual([]);
});

it("warns of a storm overlapping the border at the time the ship leaves", () => {
  const { g, at } = border();
  const storm = addWeather(g, at(100));
  expect(comesIn(g, storm, 5)).toBeCloseTo(50 / 90, 1);
  expect(watchSky(g).map((e) => e.type)).toEqual(["storm-coming"]);
  expect(watchSky(g)).toEqual([]);
});

it("the hush cannot take the following wind at home", () => {
  const g = embark("hush");
  const before = [windOver(g, g.ship), handlingOf(g)];
  addBeast(g, "hush", 0);
  expect([windOver(g, g.ship), handlingOf(g)]).toEqual(before);
});

it("sails straight at home into the prevailing wind without tacking", () => {
  const { g, at } = border();
  Object.assign(g.ship, at(-3000), { kind: "sloop", heading: 0 });
  g.world.wind.heading += Math.PI - windAt(g.world.wind, g.ship, secondsOf(g)).to;
  expect(courseTo(sailorOf(g), { x: g.ship.x + 800, y: g.ship.y })).toBe(0);
});

it("chooses a home berth by sea room independent of the prevailing wind", () => {
  const g = embark("berth");
  const berth = () => newShip(g.world, landOf(g, g.home), 0, 0).heading;
  const start = berth();
  g.world.wind.heading += Math.PI;
  expect(berth()).toBe(start);
});

it("falls back to the nearest harbour when none can be reached", () => {
  const g = embark("harbour");
  const here = island(g, 4).id;
  expect(harbourNear(g, here, g.ship)).toBe(g.home);
  const nearer = island(g, 3).id;
  hold(g, nearer, { buildings: ["harbour"] });
  expect(harbourNear(g, here, g.ship)).toBe(nearer);
});

it("requires the hardest voyage stop and the easiest raid target", () => {
  const g = emptyRealm();
  const c = command(g, { kind: "skiff", hands: 2 });
  const from = island(g, 2).id,
    to = island(g, 4).id;
  for (const id of [from, to]) give(g, "salvage", id);
  expect(
    orderNeeds(g, c, { kind: "supply", from, to, market: { sell: "timber", budget: 0 } }),
  ).toBe(4);
  expect(orderNeeds(g, c, { kind: "raid", on: "salvage" })).toBe(2);
});

it("a captain stands off when the lead and station are past the ship's water", () => {
  const g = embark("station");
  const c = command(g, { kind: "cutter" });
  const boat = alongside(g, c);
  Object.assign(g.ship, polar(2 * sector - Math.PI / 2 + 0.05, 41000), {
    anchored: false,
    sail: 2,
  });
  Object.assign(boat.ship, polar(2 * sector - Math.PI / 2 - 0.01, 41000), { anchored: false });
  keepStation(g, boat, g.world);
  expect(boat.ship.anchored).toBe(true);
  boat.ship.gear.push("strakes");
  keepStation(g, boat, g.world);
  expect(boat.ship.anchored).toBe(false);
});

it("the visitor leaves a sloop on the fit side of crossing three", () => {
  const g = embark("visitor");
  for (let i = 0; i < 12; i++) {
    Object.assign(g.ship, polar(2 * sector - Math.PI / 2 - 0.001, 41000), {
      kind: "sloop",
      anchored: true,
    });
    addBeast(g, "visitor", 0, { until: g.tick });
    expect(passBeasts(g, 0).map((e) => e.type)).toContain("carried-off");
    expect(tooDeepAt(g)).toBe(0);
  }
});

it("a hunter beyond the wind change declines a chase into home waters", () => {
  const { g, at } = border();
  g.quiet = 0;
  g.ship.gear = ["muskets"];
  const b = addBoat(g, "pirate", { ...at(700), kind: "brig", hands: 18 });
  g.tick = TRAFFIC.think * 2 - b.id;
  passBoats(g);
  expect(b.mood).toBe("sailing");
  Object.assign(g.ship, at(10));
  g.tick += TRAFFIC.think;
  passBoats(g);
  expect(b.mood).toBe("chasing");
});

it("neither a patrol nor a pirate can stop a ship at home", () => {
  const { g, at } = border();
  const patrol = addBoat(g, "patrol", at(50), { flag: "bureau" });
  const pirate = addBoat(g, "pirate", at(50));
  expect(confront(g, patrol)).toEqual([]);
  expect(g.battle).toBeNull();
  expect(accost(g, pirate)).toEqual([]);
  expect(g.meeting).toBeNull();
});

it("uses reachable islands for orders, both ends of an escort leg and the way home", () => {
  const g = emptyRealm();
  const c = command(g);
  besideOcean(g);
  alongside(g, c, 0, 0);
  const near = nearestIsland(g, g.ship);
  const fit = nearestIsland(g, g.ship, c.ship);
  expect(g.world.regions[landOf(g, near).region]?.ring).toBe("deep");
  expect(g.world.regions[landOf(g, fit).region]?.ring).toBe("rim");
  expect(isTooDeep(g, c, { kind: "escort" })).toBe(false);
  callCaptains(g);
  expect(c.island).toBe(fit);
  expect(c.leg?.from).toBe(fit);
  c.course = { x: c.ship.x, y: c.ship.y, speed: 1 };
  goHome(g, c);
  expect(c.leg?.from).toBe(fit);
});
