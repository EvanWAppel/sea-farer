import { expect, it } from "vitest";
import { visitHere } from "../../src/app/contact";
import { boatLog } from "../../src/app/flotilla";
import { testSeas } from "../../src/app/testing";
import { rules as limit } from "../../src/content/seas/breathes-out";
import { rules as r, UNITED } from "../../src/content/seas/the-united-words";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { chartDepth } from "../../src/render/the-united";
import { xpFor } from "../../src/sim/experience";
import { embarkInSea, obey, step } from "../../src/sim/game";
import { openPortHere } from "../../src/sim/port";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea } from "../../src/sim/sea-memory";
import { seaTools } from "../../src/sim/sea-tools";
import { sheltered } from "../../src/sim/seas/asylum-water";
import { mouth } from "../../src/sim/seas/breathes-out-water";
import { diver, hasSub } from "../../src/sim/seas/dive";
import { canDive, wreckAt } from "../../src/sim/seas/submarine";
import { salesOn } from "../../src/sim/ur-goods";
import { atSea } from "../../src/sim/ur-people";
import { anchorBy, clearTheSky } from "../helpers/game";
import { required } from "../helpers/the-united";

function setup() {
  const sea = required(testSeas().find((s) => s.name === UNITED));
  const g = clearTheSky(embarkInSea("boiler", sea.id));
  const i = required(g.world.islands.find((l) => l.name === "Overtime"));
  anchorBy(g, i);
  g.memory.introduced = true;
  const buy = { type: "sea-buy", item: "submarine" } as const;
  expect(obey(g, buy)).toEqual([{ type: "refused", why: "level" }]);
  g.xp = xpFor(r.subLevel);
  expect(obey(g, buy)[0]?.type).toBe("claim-log");
  expect(obey(g, buy)[0]).toEqual({ type: "refused", why: "fitted" });
  return g;
}
const dive = { type: "submarine", action: "dive" } as const;
const fire = { type: "submarine", action: "fire" } as const;
const back = { type: "submarine", action: "return" } as const;
it("saves a separate helm and a single shot, and leaves the ship at anchor", () => {
  let g = setup();
  const { x, y } = g.ship;
  const patrol = seaTools().fitOut(
    g,
    g.rng,
    "patrol",
    "hard",
    { kind: "frigate", hands: 12, hull: 100, rig: 100, gear: [] },
    { x: x + 90, y },
  );
  patrol.flag = "bureau";
  g.boats.push(patrol);
  expect(obey(g, dive)).toEqual([]);
  expect(diver(g)).toMatchObject({ x, y });
  expect(obey(g, { type: "claim", how: "agreement" })[0]?.type).toBe("refused");
  const power = required(g.powers.find((p) => p.id === "bureau"));
  const view = power.view;
  obey(g, fire);
  expect(patrol.ship.hull).toBeLessThan(50);
  expect(power.view).toBeLessThan(view);
  g = parseSave(writeSave(g), true);
  expect(obey(g, fire)[0]?.type).toBe("refused");
  step(g, [{ type: "sail", set: 2 }]);
  expect(diver(g)?.x).not.toBe(x);
  expect(g.ship).toMatchObject({ x, y, anchored: true });
  obey(g, back);
  expect(diver(g)).toBeUndefined();
  expect(hasSub(g)).toBe(true);
});
it("limits air, brings up a find, and keeps the deep, hub and home safe", () => {
  const g = setup();
  const sea = required(g.world.regions[g.region]);
  const wreck = required(wreckAt(g, sea));
  Object.assign(g.ship, wreck);
  obey(g, dive);
  step(g, []);
  obey(g, back);
  expect(g.ship.hold.salvage).toBe(1);
  obey(g, dive);
  g.tick += r.air * TICKS_PER_SECOND;
  expect(step(g, [])).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("Out of air") }),
  );
  for (const ring of ["deep", "hub"]) {
    const here = required(g.world.regions.find((s) => s.ring === ring));
    Object.assign(g.ship, { x: here.x, y: here.y });
    g.region = here.id;
    expect(canDive(g)).toBe(false);
  }
  const home = required(g.world.islands.find((i) => i.id === g.home));
  anchorBy(g, home);
  g.region = home.region;
  expect(canDive(g)).toBe(true);
  obey(g, dive);
  expect(obey(g, fire)[0]?.type).toBe("refused");
});
it("sells the record at a foreign market and keeps the flagship honest", () => {
  const g = setup();
  const port = required(
    g.world.ports.find((p) => g.world.islands.find((i) => i.id === p.island)?.region !== g.region),
  );
  const i = required(g.world.islands.find((i) => i.id === port.island));
  anchorBy(g, i);
  expect(salesOn(g, i.id).some((s) => "item" in s && s.item === "laughter")).toBe(true);
  obey(g, { type: "sea-buy", item: "laughter" });
  expect(g.seas[UNITED]?.facts.record).toBe(true);
  const log = boatLog(g);
  required(g.seas[UNITED]).facts.end = "better";
  expect(boatLog(g)).toEqual(log);
});
it("keeps Open House protection on the anchored flagship during a dive", () => {
  const g = setup();
  g.seas["The Asylum"] = { ...blankSea(), facts: { open: true } };
  const i = required(
    g.world.islands.find(
      (i) => i.region === g.region && g.world.ports.some((p) => p.island === i.id),
    ),
  );
  anchorBy(g, i);
  obey(g, { type: "anchor", down: true });
  expect(sheltered(g)).toBe(true);
  const { x, y } = g.ship;
  g.boats.push(
    seaTools().fitOut(
      g,
      g.rng,
      "pirate",
      "hard",
      { kind: "brig", hands: 10, hull: 100, rig: 100, gear: [] },
      { x: x + 60, y },
    ),
  );
  expect(obey(g, dive)).toEqual([]);
  const hp = g.ship.hull;
  step(g, []);
  expect(g.ship.hull).toBe(hp);
  g.tick += r.air * TICKS_PER_SECOND;
  step(g, []);
  expect(g.losses).toBe(0);
  expect(seaTools().sheltered(g, { x: x + 1000, y })).toBe(false);
  expect(required(g.seas[UNITED]).facts.surface).toBe(true);
});
it("leaves a mother ship vulnerable and saves a forced surfacing", () => {
  const g = setup();
  const { x, y } = g.ship;
  obey(g, dive);
  const pirate = seaTools().fitOut(
    g,
    g.rng,
    "pirate",
    "hard",
    { kind: "brig", hands: 10, hull: 100, rig: 100, gear: [] },
    { x: x + 60, y },
  );
  g.boats.push(pirate);
  step(g, []);
  expect(g.ship.hull).toBeLessThan(100);
  expect(g.meeting).toBeNull();
  const state = required(g.seas[UNITED]).facts;
  state.x = x + 300;
  g.tick += r.air * TICKS_PER_SECOND;
  state.dive = g.tick - r.air * TICKS_PER_SECOND;
  step(g, []);
  expect(state.surface).toBe(true);
  expect(obey(g, fire)[0]?.type).toBe("refused");
});

it("keeps pencil marks after recovery and turns back at a border", () => {
  const g = setup();
  const other = required(g.world.regions.find((s) => s.ring === "rim" && s.id !== g.region));
  const island = required(g.world.islands.find((i) => i.region === other.id));
  anchorBy(g, island);
  g.region = other.id;
  expect(obey(g, dive)).toEqual([]);
  step(g, []);
  obey(g, back);
  expect(chartDepth(parseSave(writeSave(g), true), g.ship)).toMatch(/ ft$/);
  obey(g, dive);
  const state = required(g.seas[UNITED]).facts;
  Object.assign(state, { x: 0, y: 0, power: 2 });
  expect(step(g, [])).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("Creak") }),
  );
  expect(diver(g)?.power).toBe(0);
});
it("offers the same disc at home once its market opens, and no visits below water", () => {
  const g = setup();
  g.harbour.market = g.stores;
  expect(salesOn(g, g.home)).toContainEqual(expect.objectContaining({ item: "laughter" }));
  obey(g, dive);
  expect(obey(g, { type: "conversation", scene: "visit" })[0]).toEqual({
    type: "refused",
    why: "engaged",
  });
});
it("keeps Nadia at Datum when the market shuts, and keeps the quay quiet during a dive", () => {
  const g = setup();
  const datum = required(g.world.islands.find((i) => i.name === "Datum"));
  anchorBy(g, datum);
  required(g.powers.find((p) => p.id === "bureau")).terms.kind = "war";
  expect(openPortHere(g)).toBeNull();
  expect(visitHere(g)?.island.id).toBe(datum.id);
  expect(salesOn(g, datum.id).map((s) => s.name)).toEqual(["Buy a submarine"]);
  expect(obey(g, dive)).toEqual([]);
  expect(atSea(g)).toBeNull();
  obey(g, back);
  expect(atSea(g)).toBe("ashore");
});
it("loses the submarine and records one cannon death at the lighthouse", () => {
  const g = setup();
  seaTools().loseShip(g, "battle");
  const loaded = parseSave(writeSave(g), true);
  expect(loaded.seas[UNITED]?.facts.lost).toBe(true);
  expect(loaded.seas["The Place It Breathes Out"]?.facts.cannon).toBe(1);
});

it("rejects a broken saved helm and loses the sub with a surfaced crew", () => {
  const g = setup();
  obey(g, dive);
  const state = required(g.seas[UNITED]).facts;
  state.helm = 3;
  expect(() => parseSave(writeSave(g), true)).toThrow(/seas/);
  state.helm = 0;
  g.tick += r.air * TICKS_PER_SECOND;
  const pirate = seaTools().fitOut(
    g,
    g.rng,
    "pirate",
    "hard",
    { kind: "brig", hands: 10, hull: 100, rig: 100, gear: [] },
    g.ship,
  );
  g.boats.push(pirate);
  expect(step(g, [])).toContainEqual({ type: "sunk" });
  expect(diver(g)).toBeUndefined();
  expect(state.lost).toBe(true);
  expect(parseSave(writeSave(g), true).losses).toBe(1);
  expect(g.seas["The Place It Breathes Out"]?.facts.cannon).toBe(1);
  expect(g.seas["The Place It Breathes Out"]?.facts.edge).toBeUndefined();
});
it("finds a clear wreck off a shore in every sea and never fires at home", () => {
  const g = setup();
  for (const sea of g.world.regions) {
    if (sea.ring === "hub" || sea.ring === "stopover") continue;
    expect(wreckAt(g, sea), sea.name).toBeDefined();
  }
  const home = required(g.world.islands.find((i) => i.id === g.home));
  anchorBy(g, home);
  g.region = home.region;
  const target = seaTools().fitOut(
    g,
    g.rng,
    "trader",
    "easy",
    { kind: "brig", hands: 10, hull: 100, rig: 100, gear: [] },
    g.ship,
  );
  g.boats.push(target);
  expect(obey(g, dive)).toEqual([]);
  expect(obey(g, fire)).toEqual([{ type: "refused", why: "not-now" }]);
  expect(target.ship.hull).toBe(100);
});

it("leaves an unattended flagship in Finders Keepers with a receipt for the hold", () => {
  const g = parseSave(writeSave(setup()), true);
  const shore = required(g.world.islands.find((i) => i.name === "No Parking"));
  g.region = shore.region;
  anchorBy(g, shore);
  g.ship.hold.oil = 3;
  obey(g, dive);
  expect(diver(g)).toBeDefined();
  expect(g.ship.hold.oil).toBe(0);
  expect(parseSave(writeSave(g), true).seas["Finders Keepers"]?.facts["owed:oil"]).toBe(3);
});

it("turns round at the Mouth and cannot dive down Jory's ladder", () => {
  const g = parseSave(writeSave(setup()), true);
  const place = required(g.world.islands.find((i) => i.name === "Down"));
  g.region = place.region;
  anchorBy(g, place);
  const centre = mouth(g);
  Object.assign(g.ship, centre);
  expect(canDive(g)).toBe(false);
  Object.assign(g.ship, { x: centre.x - limit.mouth - 0.1, heading: 0 });
  expect(canDive(g)).toBe(true);
  obey(g, dive);
  step(g, [{ type: "sail", set: 2 }]);
  expect(diver(g)?.power).toBe(0);
});
