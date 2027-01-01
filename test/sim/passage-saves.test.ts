import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { expect, it } from "vitest";
import { DEEP } from "../../src/content/deep";
import { TALES } from "../../src/content/tales";
import { moor } from "../../src/sim/berth";
import { passClaims } from "../../src/sim/claiming";
import { canRoute, setOut, whereabouts } from "../../src/sim/convoy";
import { crossingBar } from "../../src/sim/deep-passage";
import { placeOf } from "../../src/sim/fleets";
import { embark, type Game, obey, step } from "../../src/sim/game";
import { syncRoster } from "../../src/sim/roster";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { rememberDeep } from "../../src/sim/save-versions";
import { ticksIn } from "../../src/sim/state";
import { barToChoose, choose, passTales } from "../../src/sim/tales";
import { islandById, regionAt } from "../../src/sim/world";
import { anchorBy } from "../helpers/game";
import { beforeCastle } from "../helpers/much-obliged";
import { commission, passFor } from "../helpers/routes";

function reopen(g: Game) {
  syncRoster(g);
  const file = JSON.parse(writeSave(g));
  file.version = SAVE_VERSION - 1;
  delete file.game.inner;
  delete file.game.deep;
  const saved = parseSave(JSON.stringify(file));
  return [saved.deep.legacy, saved.inner.open];
}

it("doesn't count laughter bought on the rim as a visit to The United", () => {
  const g = embark("record");
  g.coin = 100;
  const port = g.world.islands.find(
    (i) => i.region === g.region && g.world.ports.some((p) => p.island === i.id),
  );
  if (!port) throw Error("missing port");
  anchorBy(g, port);
  expect(obey(g, { type: "sea-buy", item: "laughter" })[0]?.type).toBe("claim-log");
  expect(g.seas["The United"]).toBeDefined();
  expect(reopen(g)).toEqual([false, []]);
});
it("doesn't count anchoring at The Pile as a visit to The Asylum", () => {
  const g = embark("pile");
  const pile = g.world.islands.find((i) => i.name === "The Pile");
  if (!pile) throw Error("missing pile");
  anchorBy(g, pile);
  g.region = pile.region;
  obey(g, { type: "anchor", down: true });
  expect(g.seas["The Asylum"]).toBeDefined();
  expect(reopen(g)).toEqual([false, []]);
});
it("counts the captain's actual progress, not the destination", () => {
  const g = embark("susan");
  beforeCastle(g);
  const c = commission(g, g.home, {}, { kind: "frigate" });
  const side = g.world.regions.find((r) => r.ring === "inner");
  const i = g.world.islands.find((i) => i.region === side?.id);
  if (!i) throw Error("missing island");
  g.deep.legacy = true;
  g.inner.open = [i.region];
  setOut(g, c, i.id);
  if (!c.leg) throw Error("missing leg");
  g.tick++;
  const here = whereabouts(g, c);
  expect(Math.hypot(here.x, here.y)).toBeGreaterThan(DEEP.line);
  expect(reopen(g)).toEqual([false, []]);
  g.tick = c.leg.lands - 1;
  expect(regionAt(g.world, whereabouts(g, c)).id).toBe(i.region);
  expect(reopen(g)).toEqual([true, [i.region]]);
});
it("remembers the museum after answering its card and going home", () => {
  const g = embark("museum");
  beforeCastle(g);
  const start = g.region,
    home = { ...g.ship };
  const m = g.world.landmarks.find((m) => m.id === "museum");
  if (!m) throw Error("missing museum");
  const i = islandById(g.world, m.island);
  g.region = i.region;
  Object.assign(g.ship, moor(i, 0, "frigate"), { kind: "frigate", hands: 16, anchored: true });
  passTales(g);
  choose(
    g,
    TALES.museum.choices.findIndex((c) => !barToChoose(g, c)),
  );
  expect(m.told).toBe(true);
  g.region = start;
  Object.assign(g.ship, home);
  expect(reopen(g)).toEqual([true, [i.region]]);
});
it("opens the interim pilot save without losing the pilot record", () => {
  const g = embark("pre-join");
  const file = JSON.parse(writeSave(g));
  delete file.game.inner;
  expect(parseSave(JSON.stringify(file))).toMatchObject({ inner: g.inner, deep: g.deep });
});

it.each(["The United", "Much Obliged", "Over My Dead Body"])(
  "keeps a visit recorded on entering %s even without a landing",
  (name) => {
    const g = embark("arrival");
    const side = g.world.regions.find((r) => r.name === name);
    if (!side) throw Error("missing side");
    const start = g.region,
      home = { ...g.ship };
    g.region = side.id;
    Object.assign(g.ship, { x: side.x, y: side.y, kind: "frigate", hands: 16, anchored: false });
    step(g, []);
    expect(g.seas[side.name]).toBeDefined();
    g.region = start;
    Object.assign(g.ship, home);
    expect(reopen(g)).toEqual([true, side.ring === "inner" ? [side.id] : []]);
  },
);

it("keeps the record made just inside Much Obliged before speaking or trading", () => {
  const g = embark("quay");
  const side = g.world.regions.find((r) => r.name === "Much Obliged");
  if (!side) throw Error("missing nobles");
  const home = { ...g.ship },
    start = g.region;
  Object.assign(g.ship, { x: side.x, y: side.y });
  g.region = side.id;
  passClaims(g);
  expect(g.seas[side.name]).toBeDefined();
  Object.assign(g.ship, home);
  g.region = start;
  expect(reopen(g)).toEqual([true, [side.id]]);
});

// Ordinary saves written and reopened by f12bf057 (origin/main, v25). One
// compressed bundle shares the planet across all nine starts. Return trips
// called at a market before going home. Captains are on old rim-to-home legs.
const voyages = JSON.parse(
  brotliDecompressSync(
    readFileSync(new URL("../fixtures/passage-v25.json.br", import.meta.url)),
  ).toString(),
);
function released(key: string) {
  const file = voyages[key];
  expect(file.version).toBe(25);
  const g = parseSave(JSON.stringify(file));
  expect(JSON.parse(writeSave(g)).version).toBe(SAVE_VERSION);
  return g;
}

it.each(["rim", "deepReturn", "innerReturn"])(
  "honours the released voyage back on the rim (%s)",
  (key) => {
    const g = released(key);
    expect(g.world.regions[g.region]?.ring).toBe("rim");
    const deep = g.world.regions.find((r) => r.ring === "deep");
    if (!deep) throw Error("no deep sea");
    expect(crossingBar(g, g.ship, g.ship, deep)).toBe(key === "rim" ? "pilot" : null);
    const side = released("inner").region;
    expect(g.inner.open).toEqual(key === "innerReturn" ? [side] : []);
    for (const r of g.world.regions.filter((r) => r.ring === "inner"))
      expect(crossingBar(g, g.ship, deep, r)).toBe(g.inner.open.includes(r.id) ? null : "blockade");
  },
);

it.each(["deep", "inner", "hub"])("can sail home from the %s in a released save", (ring) => {
  const g = released(ring);
  expect(g.world.regions[g.region]?.ring).toBe(ring);
  expect(g.deep.legacy).toBe(true);
  expect(g.inner.open).toEqual(ring === "inner" ? [g.region] : []);
  const home = islandById(g.world, g.home);
  const deep = g.world.regions.find((r) => r.ring === "deep");
  const inner = g.world.regions.find((r) => r.ring === "inner");
  if (!deep || !inner) throw Error("missing sea");
  if (ring === "hub") expect(canRoute(g, g.ship, g.ship, inner)).toBe(true);
  expect(canRoute(g, g.ship, ring === "hub" ? inner : g.ship, deep)).toBe(true);
  expect(canRoute(g, g.ship, deep, home)).toBe(true);
});

it.each(["deep", "inner", "hub"])(
  "finishes a released captain's passage through the %s",
  (ring) => {
    const key = `${ring}Captain`;
    const g = released(key);
    const c = g.captains[0];
    if (!c?.leg) throw Error("missing voyage");
    const old = voyages[key].game;
    const position = placeOf(g, { ...c.leg, to: c.island }, "ocean");
    const at = regionAt(g.world, position);
    expect(at.ring).toBe(ring);
    expect(g.inner.open).toEqual(ring === "inner" ? [at.id] : []);
    expect(g.deep.legacy).toBe(true);
    expect(c.leg).toEqual(old.captains[0].leg);
    expect(c.island).toBe(g.home);
    const events = passFor(g, (c.leg.lands - g.tick) / ticksIn(1) + 1);
    expect(events.some((e) => e.type === "captain-idle")).toBe(false);
    expect(g.captains).toContain(c);
    expect(c.leg).toBeNull();
    expect(c.island).toBe(g.home);
  },
);

it("keeps the departure port after the captain is back outside its blockade", () => {
  const g = embark("departure");
  const side = g.world.regions.find((r) => r.ring === "inner");
  const port = g.world.islands.find((i) => i.region === side?.id);
  if (!port) throw Error("missing port");
  const c = commission(g, port.id, {}, { kind: "frigate" });
  g.deep.legacy = true;
  g.inner.open = [port.region];
  setOut(g, c, g.home);
  if (!c.leg) throw Error("missing leg");
  g.tick = c.leg.lands - 1;
  expect(regionAt(g.world, whereabouts(g, c)).ring).toBe("rim");
  // An older ship need not have a logbook duplicating the departure.
  delete c.ship.logbook;
  const file = JSON.parse(writeSave(g));
  file.version = SAVE_VERSION - 1;
  delete file.game.inner;
  delete file.game.deep;
  expect(parseSave(JSON.stringify(file)).inner.open).toEqual([port.region]);
});

it("uses a plotted position even before the captain's boat is in sight", () => {
  const g = embark("plotted");
  const side = g.world.regions.find((r) => r.ring === "inner");
  if (!side) throw Error("missing side");
  commission(
    g,
    g.home,
    { course: { x: g.ship.x, y: g.ship.y, speed: 1 } },
    { kind: "frigate", x: side.x, y: side.y },
  );
  rememberDeep(g);
  expect(g.inner.open).toEqual([side.id]);
  expect(g.deep.legacy).toBe(true);
});

it("keeps an occupied side in the interim pilot save", () => {
  const g = released("inner");
  const file = JSON.parse(writeSave(g));
  delete file.game.inner;
  expect(parseSave(JSON.stringify(file))).toMatchObject({
    inner: { open: [g.region] },
    deep: g.deep,
  });
});
