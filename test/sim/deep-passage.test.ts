import { expect, it } from "vitest";
import { barWords } from "../../src/app/trial";
import { DEEP, PILOTS } from "../../src/content/deep";
import { rules as join } from "../../src/content/seas/over-my-dead-body-words";
import { SHELF } from "../../src/content/tuning";
import { UR_GAMESH } from "../../src/content/ur-gamesh";
import { passBeasts } from "../../src/sim/beasts";
import { passClaims } from "../../src/sim/claiming";
import { captainCrossing, isTooDeep, setOut, whereabouts } from "../../src/sim/convoy";
import {
  blessings,
  deepPilot,
  deepWarning,
  givePassage,
  lostAtSea,
  needsGuide,
  passageSpeech,
  withoutGuide,
} from "../../src/sim/deep-passage";
import { watersOf } from "../../src/sim/depths";
import { embark, embarkInSea, obey, step } from "../../src/sim/game";
import { inside } from "../../src/sim/inner";
import { loseShip } from "../../src/sim/loss";
import { onRim } from "../../src/sim/regions";
import { canAnchor } from "../../src/sim/sailing";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { MIGRATIONS } from "../../src/sim/save-versions";
import { blankSea } from "../../src/sim/sea-memory";
import { talkFor } from "../../src/sim/sea-talk";
import { type Game, ticksIn } from "../../src/sim/state";
import { atSea, conversation } from "../../src/sim/ur-people";
import { atCoast, islandById, regionAt } from "../../src/sim/world";
import { anchorBy, clearTheSky } from "../helpers/game";
import { commission } from "../helpers/routes";

function ship() {
  const g = embark("Susan");
  Object.assign(g.ship, { kind: "frigate", hands: 16, anchored: false });
  return g;
}
function sailIn(g: Game, angle = -Math.PI / 2) {
  Object.assign(g.ship, {
    x: Math.cos(angle) * (DEEP.line + 0.1),
    y: Math.sin(angle) * (DEEP.line + 0.1),
    heading: angle + Math.PI,
    sail: 2,
    speed: 90,
    anchored: false,
  });
  return step(g, []);
}
const names = Object.keys(PILOTS) as (keyof typeof PILOTS)[];
function bless(g: Game, k: keyof typeof PILOTS) {
  g.seas[k] = { ...blankSea(), settled: g.tick, facts: { blessing: true } };
  return obey(g, { type: "rudder", to: 0 });
}
it("keeps every possible fourth giver, including same-tick agreements and later blessings", () => {
  const g = ship();
  for (const a of names)
    for (const b of names)
      for (const c of names)
        for (const d of names) {
          const four = [a, b, c, d];
          if (new Set(four).size !== 4) continue;
          g.seas = {};
          g.deep.order = [];
          for (const sea of four) bless(g, sea);
          expect(blessings(g)).toEqual(four);
          for (const name of names) if (!four.includes(name)) bless(g, name);
          expect(deepPilot(g)?.name).toBe(PILOTS[d].name);
        }
});
it("warns about inner stops but never the rim, and puts a lost ship back intact after a day", () => {
  const g = ship();
  expect(bless(g, "Greenwood")).toContainEqual(
    expect.objectContaining({ type: "claim-log", text: expect.stringContaining(DEEP.first) }),
  );
  bless(g, "Blue Murder");
  for (const r of g.world.regions) {
    expect(deepWarning(g, r)).toBe(
      onRim(r) ? null : "You need a pilot. You have 2 of 4 blessings.",
    );
  }
  bless(g, "The Small Hours");
  const home = islandById(g.world, g.home);
  g.ship.anchored = true;
  obey(g, { type: "anchor", down: false });
  const before = structuredClone(g.ship);
  const tick = g.tick;
  sailIn(g);
  expect(g.tick - tick).toBe(ticksIn(1));
  expect(atCoast(home, g.ship)).toBe(true);
  expect(g.ship).toMatchObject({
    hands: before.hands,
    hull: before.hull,
    hold: before.hold,
    rig: before.rig,
    speed: 0,
  });
  expect(atSea(g)).toBe("passage");
  expect(passageSpeech(g)?.lines).toEqual([DEEP.wave, DEEP.land, DEEP.master]);
});
it("accepts a frigate from every rim sea and back and never catches an outward ship", () => {
  const g = ship();
  givePassage(g);
  for (const r of g.world.regions.filter(onRim)) {
    g.region = r.id;
    const before = g.tick;
    const angle = Math.atan2(r.y, r.x);
    sailIn(g, angle);
    expect(g.tick).toBe(before + 1);
    expect(Math.hypot(g.ship.x, g.ship.y)).toBeLessThan(DEEP.line);
    Object.assign(g.ship, { heading: angle, speed: 100 });
    step(g, []);
    expect(Math.hypot(g.ship.x, g.ship.y)).toBeGreaterThan(DEEP.line);
  }
  g.deep.order = [];
  g.deep.sent = false;
  Object.assign(g.ship, { x: 0, y: -DEEP.line + 0.1, heading: -Math.PI / 2, speed: 90 });
  const t = g.tick;
  step(g, []);
  expect(g.tick).toBe(t + 1);
  expect(g.ship.y).toBeLessThan(-DEEP.line);
});
it("plays the send-off at the fourth harbour only once and keeps the pilot after loss and reload", () => {
  const g = embark("Send-off", "sail", true);
  givePassage(g);
  g.deep.sent = false;
  g.ship.kind = "brig";
  expect(passageSpeech(g)).toBeUndefined();
  g.ship.kind = "frigate";
  expect(atSea(g)).toBe("passage");
  obey(g, { type: "conversation", scene: "passage" });
  const saved = parseSave(writeSave(g), true);
  expect(conversation(saved)?.text).toBe(DEEP.bernard);
  const name = deepPilot(saved)?.name;
  expect(name).toBeTruthy();
  expect(obey(saved, { type: "conversation", scene: "close" })).toEqual([]);
  expect(passageSpeech(saved)).toBeUndefined();
  loseShip(saved, "sunk");
  const after = parseSave(writeSave(saved), true);
  after.ship.kind = "frigate";
  expect(deepPilot(after)?.name).toBe(name);
  expect(passageSpeech(after)).toBeUndefined();
});
it("keeps captains on the rim until the fourth blessing", () => {
  const g = ship();
  const captain = commission(g, g.home, {}, { kind: "frigate" });
  const opposite = g.world.islands.find((i) => g.world.regions[i.region]?.difficulty === 6);
  if (!opposite) throw Error("missing opposite");
  const deep = g.world.regions.find((r) => r.ring === "deep");
  if (!deep) throw Error("missing deep");
  Object.assign(g.ship, { x: deep.x, y: deep.y });
  expect(isTooDeep(g, captain, { kind: "escort" })).toBe(true);
  const port = g.world.islands.find((i) => i.region === deep.id);
  if (!port) throw Error("missing port");
  setOut(g, captain, port.id);
  expect(captain.leg).toBeNull();
  setOut(g, captain, opposite.id);
  g.tick = Math.floor((captain.leg?.lands ?? 0) / 2);
  const at = whereabouts(g, captain);
  expect(Math.hypot(at.x, at.y)).toBeGreaterThan(DEEP.line);
  // An older captain had a destination and dates, but no remembered track.
  const old = structuredClone(g);
  anchorBy(old, islandById(old.world, old.home));
  const previous = old.captains.find((c) => c.id === captain.id);
  const migrate = MIGRATIONS[SAVE_VERSION - 1];
  if (!previous?.leg || !migrate) throw Error("missing voyage");
  delete previous.leg.rim;
  migrate(old);
  expect(withoutGuide(old)).toBe(true);
  expect(whereabouts(old, previous)).toEqual(at);
  givePassage(old);
  expect(whereabouts(old, previous)).toEqual(at);
  givePassage(g);
  expect(whereabouts(g, captain)).toEqual(at);
  expect(isTooDeep(g, captain, { kind: "escort" })).toBe(false);
});
it("opens older voyages in or back from the deep, but not one that has only heard a rumour", () => {
  const g = ship();
  const land = g.world.islands.find((i) => g.world.regions[i.region]?.ring === "deep");
  if (!land) throw Error("missing island");
  const old = () => {
    const file = JSON.parse(writeSave(g));
    delete file.game.deep;
    file.version = SAVE_VERSION - 1;
    return parseSave(JSON.stringify(file));
  };
  land.seen = true;
  expect(withoutGuide(old())).toBe(true);
  g.region = land.region;
  anchorBy(g, land);
  expect(withoutGuide(old())).toBe(false);
  expect(deepPilot(old())).toBeUndefined();
  g.region = islandById(g.world, g.home).region;
  anchorBy(g, islandById(g.world, g.home));
  g.visitedMarkets.push(land.id);
  expect(withoutGuide(old())).toBe(false);
});
it("starts in all eight deep seas without inventing settlements, and names the pilot on arrival", () => {
  const seas = embark("chart").world.regions.filter((r) => r.ring === "deep");
  expect(seas).toHaveLength(8);
  for (const r of seas) {
    const g = parseSave(writeSave(embarkInSea("onions", r.id)), true);
    expect(g.ship.kind).toBe("frigate");
    expect(blessings(g)).toHaveLength(4);
    expect(g.claims.conflicts).toEqual([]);
    const pilot = deepPilot(g);
    expect(pilot).toBeDefined();
    if (r.name === "Pleasure" || r.name === "Inherent Vice") {
      const land = g.world.islands.find((i) => i.region === r.id);
      if (!land) throw Error("no island");
      anchorBy(g, land);
      const speech = talkFor(g, "ashore")?.speech;
      expect(speech?.speakers).toContain(pilot?.name);
      expect(speech?.lines).toContain(r.name === "Pleasure" ? DEEP.jar : DEEP.vice);
    }
  }
});

it("brings the right substitutes with notes and lets the scene play to the end", () => {
  const g = ship();
  for (const key of [
    "The Small Hours",
    "Blue Murder",
    "The Afterglow",
    "The Bleeding Edge",
  ] as const)
    bless(g, key);
  Object.assign(g.seas["The Small Hours"]?.facts ?? {}, { ending: "handed" });
  Object.assign(g.seas["Blue Murder"]?.facts ?? {}, { end: "holiday" });
  g.seas["Over My Dead Body"] = { ...blankSea(), facts: { end: "list", plongar: true } };
  obey(g, { type: "conversation", scene: "passage" });
  const scene = conversation(g)?.scene;
  for (const name of ["Slurp", "Flue", "Ebba", "Reg", "Loosi Fatwad"])
    expect(scene).toContain(name);
  expect(scene?.match(/with a note/g)).toHaveLength(3);
  const lines = [];
  while (g.memory.active) {
    const line = conversation(g);
    lines.push(line?.text);
    expect(obey(g, { type: "conversation", scene: "next" })).toEqual([]);
  }
  expect(lines).toContain(PILOTS["The Bleeding Edge"].line);
  expect(lines.slice(-3)).toEqual(DEEP.last);
  expect(g.deep.sent).toBe(true);
  expect(passageSpeech(g)).toBeUndefined();
});
it("stops once on the Join and Mr. Cope keeps his hat down", () => {
  const sea = embark("chart").world.regions.find((r) => r.name === "Over My Dead Body");
  if (!sea) throw Error("no Join");
  const g = embarkInSea("Wednesday", sea.id);
  g.deep.order = ["Greenwood", "The Neighbours", "The Small Hours", "The Afterglow"];
  Object.assign(g.ship, { x: sea.x + join.offset - 1, y: sea.y, heading: 0, speed: 100, sail: 2 });
  passClaims(g);
  g.ship.x += 2;
  expect(passClaims(g)).toContainEqual({
    type: "claim-log",
    text: `${DEEP.join("Mr. Cope")} ${DEEP.hat}`,
  });
  expect(g.ship).toMatchObject({ sail: 0, speed: 0 });
  g.ship.x -= 2;
  expect(passClaims(g).some((e) => e.type === "claim-log" && e.text.includes(DEEP.hat))).toBe(
    false,
  );
});
it("cannot forge or duplicate a blessing in an ordinary save", () => {
  const g = ship();
  g.deep.order = ["Greenwood"];
  expect(() => parseSave(writeSave(g))).toThrow(/deep/);
  g.deep.order.push("Greenwood");
  expect(() => parseSave(writeSave(g))).toThrow(/deep/);
});
it("remembers the quay where Skathe was put ashore until the player gets a frigate", () => {
  const g = ship();
  g.ship.kind = "brig";
  for (const sea of names.slice(0, 3)) bless(g, sea);
  const port = g.world.islands.find((i) => g.world.regions[i.region]?.name === "Mai Tai Town");
  if (!port) throw Error("missing harbour");
  anchorBy(g, port);
  bless(g, "Blue Murder");
  anchorBy(g, islandById(g.world, g.home));
  g.ship.kind = "frigate";
  expect(passageSpeech(g)?.scene).toContain(port.name);
});
it("remembers a rim departure under chart orders too", () => {
  const g = ship();
  const home = islandById(g.world, g.home);
  anchorBy(g, home);
  const to = { x: g.ship.x + 500, y: g.ship.y };
  expect(obey(g, { type: "course", id: null, to, speed: 1 })).toEqual([]);
  expect(g.deep.shore).toBe(home.id);
});

it("sails every leg of the rim including all outer stopovers without a pilot", () => {
  const g = ship();
  const waters = watersOf(g.world);
  expect(waters.legs.length).toBeGreaterThan(waters.crossings.length);
  for (const { start, end } of waters.legs) {
    let from = start;
    for (let i = 1; i <= 100; i++) {
      g.ship.x = start.x + ((end.x - start.x) * i) / 100;
      g.ship.y = start.y + ((end.y - start.y) * i) / 100;
      expect(lostAtSea(g, from)).toBe(false);
      from = { x: g.ship.x, y: g.ship.y };
    }
  }
  for (const r of g.world.regions.filter((r) => r.ring === "stopover")) {
    expect(needsGuide(g, r)).toBe(!onRim(r));
  }
});
it("keeps an old crossing recorded only by a ship's last berth", () => {
  const g = ship();
  const land = g.world.islands.find((i) => g.world.regions[i.region]?.ring === "inner");
  if (!land || !g.ship.logbook) throw Error("missing berth");
  g.ship.logbook.port = land.id;
  const file = JSON.parse(writeSave(g));
  file.version = SAVE_VERSION - 1;
  delete file.game.deep;
  expect(parseSave(JSON.stringify(file)).deep.legacy).toBe(true);
});

it("keeps an old answer on the same line when four settlements add a pilot", () => {
  const migrate = MIGRATIONS[SAVE_VERSION - 1];
  if (!migrate) throw Error("missing migration");
  for (const sea of ["Inherent Vice", "Pleasure", "Fixing To"]) {
    const region = embark("chart").world.regions.find((r) => r.name === sea);
    if (!region) throw Error(sea);
    const g = embarkInSea("reply", region.id);
    const port = g.world.islands.find((i) => i.region === region.id);
    if (!port) throw Error(sea);
    anchorBy(g, port);
    g.deep.order = [];
    g.deep.sent = false;
    obey(g, { type: "conversation", scene: "ashore" });
    if (sea === "Pleasure") obey(g, { type: "conversation", scene: "next" });
    if (sea === "Fixing To") obey(g, { type: "conversation", scene: "next" });
    else obey(g, { type: "conversation", scene: "next", choice: 0 });
    const text = conversation(g)?.text;
    expect(text).toBeTruthy();
    for (const key of names.slice(0, 4))
      g.seas[key] = { ...blankSea(), settled: g.tick, facts: { blessing: true } };
    const file = JSON.parse(writeSave(g));
    delete file.game.deep;
    migrate(file.game);
    migrate(g);
    expect(deepPilot(g)?.name).toBe("Hod");
    expect(g.deep.entered).toBe(g.tick);
    expect(conversation(g)?.text).toBe(text);
    expect(file.game.seas[UR_GAMESH].active).toEqual(g.memory.active);
    expect(file.game.deep).toEqual(g.deep);
  }
});

it("loses even a leviathan for a full day without a pilot", () => {
  const g = ship();
  g.ship.kind = "leviathan";
  const before = g.tick;
  sailIn(g);
  expect(g.deep.lost).toBe(true);
  expect(g.tick - before).toBe(ticksIn(1));
});

it.each(["captain", "laid up"])("sees off a frigate already owned (%s)", (at) => {
  const g = embark("quay");
  if (at === "captain") commission(g, g.home, {}, { kind: "frigate" });
  else
    g.laidUp.push({
      ship: { ...g.ship, kind: "frigate" },
      called: "Saturday",
      island: g.home,
      ready: g.tick,
      how: "kept",
    });
  for (const sea of names.slice(0, 4)) bless(g, sea);
  expect(passageSpeech(g)).toBeDefined();
});
it("sends just the first three pilots home", () => {
  const g = ship();
  for (const sea of names.slice(0, 4)) bless(g, sea);
  expect(passageSpeech(g)?.lines[1]).toBe(DEEP.home(["Doyle", "Spit", "Mr. Cope"], "Hod"));
});

it("holds the send-off for Skathe's posted blessing in Mai Tai Town", () => {
  const g = ship();
  for (const sea of names.slice(0, 3)) bless(g, sea);
  anchorBy(g, islandById(g.world, g.home));
  g.seas["Blue Murder"] = { ...blankSea(), facts: { boat: g.tick + 1 } };
  const fort = g.world.islands.find((i) => i.name === "Highwater");
  if (!fort) throw Error("missing Highwater");
  g.claims.conflicts.push({ island: fort.id, result: null });
  step(g, []);
  expect(g.deep.order[3]).toBe("Blue Murder");
  expect(passageSpeech(g)?.scene).toContain("Last Call. On the quay");
});

it("puts a lost brig off the shore she left even after sailing round to Brake", () => {
  const g = clearTheSky(embark("voyage"));
  const shore = g.world.islands.find((i) => i.name === "Slurp"),
    land = g.world.islands.find((i) => i.name === "Brake");
  if (!shore || !land) throw Error("missing shore");
  anchorBy(g, shore);
  g.region = shore.region;
  Object.assign(g.ship, { kind: "brig", hands: 16, drive: "diesel" });
  g.ship.hold.oil = 30;
  obey(g, { type: "anchor", down: false });
  const angle = Math.atan2(land.y, land.x),
    radius = SHELF.ocean.outer + 1;
  Object.assign(g.ship, {
    x: radius * Math.cos(angle),
    y: radius * Math.sin(angle),
    heading: angle + Math.PI,
    sail: 2,
    speed: 120,
  });
  g.region = regionAt(g.world, g.ship).id;
  for (let i = 0; i < 1200 && !g.deep.lost && !g.losses; i++) step(g, []);
  expect(g.deep.lost).toBe(true);
  expect(atCoast(shore, g.ship)).toBe(true);
});

it.each([
  [23000, 13195, true],
  [38000, 38349, false],
] as const)("the Visitor cannot carry a frigate past the line at %i", (y, s, legacy) => {
  const g = clearTheSky(embark("ride"));
  Object.assign(g.ship, { x: 0, y, kind: "frigate", hands: 20, anchored: false });
  g.deep.legacy = legacy;
  g.region = regionAt(g.world, g.ship).id;
  g.rng = { s };
  passBeasts(g, 15 / ticksIn(1));
  const b = g.beasts[0];
  if (b?.kind !== "visitor") throw Error("missing Visitor");
  expect(canAnchor(g.world, b)).toBe(true);
  const past = () =>
    legacy ? inside(regionAt(g.world, g.ship)) : Math.hypot(g.ship.x, g.ship.y) < DEEP.line;
  g.tick = b.until - 1;
  Object.assign(g.ship, { x: b.x, y: b.y, anchored: true });
  g.region = regionAt(g.world, g.ship).id;
  expect(past()).toBe(false);
  const events = step(g, []);
  expect(events.some((e) => e.type === "carried-off")).toBe(true);
  expect(past()).toBe(false);
  if (legacy) expect(JSON.stringify(events)).toContain("Nobody fires.");
  else {
    expect(g.deep.lost).toBe(true);
    expect(g.tick).toBe(b.until - 1 + ticksIn(1));
  }
  step(g, []);
  expect(past()).toBe(false);
});

it("tells an ocean captain about the missing pilot at the order and checks actual movement too", () => {
  const g = ship();
  const c = commission(g, g.home, {}, { kind: "frigate" });
  const from = { x: 0, y: DEEP.line + 1 };
  Object.assign(g.ship, { x: 0, y: DEEP.line - 1 });
  expect(barWords(g, { type: "order-captain", id: c.id, order: { kind: "escort" } })).toBe(
    DEEP.warning(0),
  );
  const vessel = { ...c.ship, x: 0, y: g.ship.y };
  expect(captainCrossing(g, c, vessel, from)).toMatchObject({ type: "captain-idle" });
  expect(vessel.y).toBe(from.y);
});
