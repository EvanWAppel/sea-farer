import { expect, it } from "vitest";
import { DEEP } from "../../src/content/deep";
import { TALES } from "../../src/content/tales";
import { moor } from "../../src/sim/berth";
import { passClaims } from "../../src/sim/claiming";
import { setOut, whereabouts } from "../../src/sim/convoy";
import { embark, type Game, obey, step } from "../../src/sim/game";
import { syncRoster } from "../../src/sim/roster";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { barToChoose, choose, passTales } from "../../src/sim/tales";
import { islandById, regionAt } from "../../src/sim/world";
import { anchorBy } from "../helpers/game";
import { beforeCastle } from "../helpers/much-obliged";
import { commission } from "../helpers/routes";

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
