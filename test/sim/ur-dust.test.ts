import { expect, it } from "vitest";
import { skyLine } from "../../src/app/sky-news";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { DUST } from "../../src/content/ur-dangers";
import { FORMER_SEA, UR_GAMESH } from "../../src/content/ur-gamesh";
import { STORM } from "../../src/content/weather";
import { embark, handlingOf } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { clearSky, fillSky, passSky, weatherAt } from "../../src/sim/sky";
import { comesIn, isUnder, passStorms, watchSky, wearBoats } from "../../src/sim/storm";
import { regionAt } from "../../src/sim/world";
import { alongside, command } from "../helpers/captains";
import { addWeather } from "../helpers/weather";

function sailing() {
  const g = embark("clay");
  const sea = g.world.regions.find((r) => r.name === UR_GAMESH);
  if (!sea) throw Error("no Ur-Gamesh");
  g.region = sea.id;
  Object.assign(g.ship, { x: sea.x, y: sea.y, sail: 2, anchored: false });
  g.sky.systems = [];
  return g;
}

it("warns of dust, coats only set sails and scrapes at anchor, even across saves", () => {
  const g = sailing();
  const clean = handlingOf(g).speed;
  const { ship } = g;
  ship.speed = 120;
  ship.heading = 0;
  const front = addWeather(g, { x: ship.x + 1500, dust: true, strength: 3 });
  expect(watchSky(g)[0]?.type).toBe("storm-coming");
  expect(skyLine(g)?.text).toMatch(/dust/i);
  ship.hull = 1;
  expect(skyLine(g)?.text).toMatch(/water|hull/i);
  ship.hull = 100;
  front.x = ship.x;
  g.tick++;
  expect(passStorms(g).map((e) => e.type)).toContain("clay");
  expect([ship.rig, ship.hull, ship.hands]).toEqual([100, 100, 3]);
  expect(handlingOf(g).speed).toBeLessThan(clean);
  const again = parseSave(writeSave(g));
  again.sky.systems = [];
  expect(handlingOf(again).speed).toBeLessThan(clean);
  Object.assign(again.ship, { anchored: true, sail: 0 });
  passStorms(again);
  expect(again.ship.clay).toBeGreaterThan(0);
  const scraping = parseSave(writeSave(again));
  for (let i = 0; i < 10 * TICKS_PER_SECOND; i++) passStorms(scraping);
  expect(scraping.ship.clay).toBeUndefined();
  expect(handlingOf(scraping).speed).toBe(clean);
});

it.each(["sail", "steam", "diesel", "solar", "nuclear"] as const)(
  "leaves furled sails and engines alone (%s)",
  (drive) => {
    const g = sailing();
    Object.assign(g.ship, { drive, sail: drive === "sail" ? 0 : 2, fire: 1, charge: 1 });
    const clean = handlingOf(g);
    addWeather(g, { dust: true, strength: 3 });
    passStorms(g);
    expect(g.ship.clay).toBeUndefined();
    expect(g.ship.hull).toBe(100);
    expect(g.ship.rig).toBe(100);
    expect(handlingOf(g)).toEqual(clean);
  },
);

it("keeps the dust inside Ur-Gamesh and validates saves", () => {
  const g = sailing();
  const front = addWeather(g, { dust: true, reach: 1e6 });
  const elsewhere = g.world.regions.find((r) => r.id !== g.region);
  if (!elsewhere) throw Error("no other sea");
  expect(weatherAt(g, elsewhere).dust).toBeUndefined();
  Object.assign(front, { reach: 1000, x: elsewhere.x, y: elsewhere.y });
  expect(() => parseSave(writeSave(g))).toThrow(/weather/);
  g.sky.systems = [];
  g.ship.clay = -1;
  expect(() => parseSave(writeSave(g))).toThrow(/clay/);
});

it("replaces some of the opening storms only here", () => {
  let dust = 0,
    ordinary = 0;
  for (let n = 0; n < 8; n++) {
    const g = embark(`dust${n}`);
    for (const system of g.sky.systems) {
      const here = regionAt(g.world, system).name === UR_GAMESH;
      if (system.dust) {
        expect(here).toBe(true);
        expect(system.kind).toBe("storm");
        dust++;
      } else if (here && system.kind === "storm") ordinary++;
    }
  }
  expect(dust).toBeGreaterThan(0);
  expect(ordinary).toBeGreaterThan(0);
});

it("carries clay and its removal from the visible boat to its captain's ship", () => {
  const g = sailing();
  const captain = command(g);
  const boat = alongside(g, captain);
  Object.assign(boat.ship, { sail: 2, anchored: false });
  addWeather(g, { dust: true });
  wearBoats(g, 1);
  expect(captain.ship.clay).toBe(DUST.scrape);
  boat.ship.anchored = true;
  wearBoats(g, DUST.scrape / TICKS_PER_SECOND);
  expect(captain.ship.clay).toBeUndefined();
});

it("turns dust into harmless cloud beyond the next border", () => {
  const g = sailing();
  const next = g.world.regions[g.region + 1];
  if (!next) throw Error("no next sea");
  const front = addWeather(g, { dust: true, told: true, reach: 1e6 });
  // The ship crosses first, still inside the storm's reach.
  Object.assign(g.ship, { x: next.x, y: next.y });
  expect(isUnder(g, front)).toBe(false);
  expect(comesIn(g, front, STORM.warning)).toBeNull();
  watchSky(g);
  expect(front.told).toBe(false);
  Object.assign(front, { x: next.x, y: next.y });
  passSky(g);
  expect(front).toMatchObject({ kind: "cloud", told: false });
  expect(front.dust).toBeUndefined();
});

it("rolls for dust without advancing the sky's generator", () => {
  const g = embark("dust0");
  const { sky } = g;
  expect(sky.systems.some((s) => s.dust)).toBe(true);
  const sea = g.world.regions.find((r) => r.name === UR_GAMESH);
  if (!sea) throw Error("no Ur-Gamesh");
  sea.name = FORMER_SEA;
  g.sky = clearSky(g.seed);
  fillSky(g);
  expect(g.sky.rng).toEqual(sky.rng);
});

it("awards neither experience nor crew standing for riding out dust", () => {
  const g = sailing();
  const front = addWeather(g, { dust: true });
  const before = [g.xp, g.ship.xp];
  for (let i = 0; i < STORM.teaches * TICKS_PER_SECOND; i++) passStorms(g);
  front.x += front.reach;
  passStorms(g);
  expect([g.xp, g.ship.xp]).toEqual(before);
});
