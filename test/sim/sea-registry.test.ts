import { expect, it } from "vitest";
import { SEA_CLAIMS } from "../../src/content/claiming";
import { embark, obey } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { freshNeon } from "../../src/sim/neon";
import { parseSave, writeSave } from "../../src/sim/save";
import { written } from "../../src/sim/sea-memory";
import { salesOn } from "../../src/sim/ur-goods";
import { beforeFinders } from "../helpers/finders-keepers";
import { anchorBy } from "../helpers/game";
import { beforeCastle } from "../helpers/much-obliged";
import { beforeComposure } from "../helpers/not-amused";

it("keeps one chart and distinct contacts, landmarks and perks for both sides of the rim", () => {
  const { world } = embark("round the rim");
  const ids = new Set(world.islands.map((i) => i.id));
  const stops = world.islands.filter((i) => world.regions[i.region]?.ring === "stopover");
  expect(stops.map((i) => i.id)).toEqual([...Array.from({ length: 40 }, (_, i) => 153 + i), 199]);
  expect(stops.find((i) => i.id === 199)?.name).toBe("Composure");
  expect(
    [193, 194, 195, 196, 197, 198].map((id) => world.islands.find((i) => i.id === id)?.name),
  ).toEqual(["Lid", "Tinder", "Between", "Slurp", "High Dudgeon", "Back in Five"]);
  expect(new Set(SEA_CLAIMS.map((s) => s.sea)).size).toBe(SEA_CLAIMS.length);
  const keys = SEA_CLAIMS.flatMap((s) => Object.keys(s.perks ?? {}));
  expect(new Set(keys).size).toBe(keys.length);
  expect(new Set(world.landmarks.map((l) => l.island)).size).toBe(world.landmarks.length);
  expect(ids.size).toBe(world.islands.length);
  expect(new Set(world.landmarks.map((l) => l.id)).size).toBe(world.landmarks.length);
  for (const { island } of [...world.landmarks, ...world.ports, ...world.sites]) {
    if (island !== null) expect(ids.has(island)).toBe(true);
  }
  // Several inscriptions in the Reasonable Sea award the very same perk.
  const perks = SEA_CLAIMS.flatMap((s) =>
    [...new Set(Object.values(s.perks ?? {}))].map((p) => p.name),
  );
  expect(new Set(perks).size).toBe(perks.length);
  // A combined shore can also move home out of its original position in the list.
  world.islands.reverse();
  for (const name of [
    "Tena",
    "Mai Tai Town",
    "The Bleeding Edge",
    "The Small Hours",
    "Kopekiya",
    "Greenwood",
    "The Afterglow",
    "The Neighbours",
    "Finders Keepers",
    "Much Obliged",
  ]) {
    const region = world.regions.find((r) => r.name === name);
    if (!region) throw Error(name);
    const sea = written(world, region.id);
    const islands = world.islands.filter((i) => i.region === region.id);
    expect(islands).toHaveLength(9);
    expect(sea?.contacts?.map((c) => c.island).sort()).toEqual(islands.map((i) => i.name).sort());
  }
});

it("keeps Composure at 197 on a chart that had the stopover before the Company", () => {
  const g = embark("the palace came first");
  beforeFinders(g);
  beforeCastle(g);
  const palace = g.world.islands.find((i) => i.name === "Composure");
  const seat = g.world.islands.find((i) => i.name === "Provisional Kettle");
  if (!palace || !seat) throw Error("missing shore");
  palace.id = 197;
  g.neon = freshNeon(g.seed, g.world.islands);
  takeIsland(g, seat.id, "agreement");
  const again = parseSave(writeSave(parseSave(writeSave(g))));
  expect(again.holdings).toEqual(g.holdings);
  expect(again.world.islands.find((i) => i.id === seat.id)?.name).toBe("Back in Five");
  expect(again.world.islands.filter((i) => i.id >= 197).map((i) => [i.id, i.name])).toEqual([
    [197, "Composure"],
    [198, "High Dudgeon"],
    [199, "Going Concern"],
  ]);
});

it("appends the castle after both existing shores on a pre-nobles chart", () => {
  const g = embark("the Company came first");
  beforeCastle(g);
  for (const i of g.world.islands) if (i.id >= 198) i.id--;
  g.neon = freshNeon(g.seed, g.world.islands);
  takeIsland(g, 197, "agreement");
  const again = parseSave(writeSave(parseSave(writeSave(g))));
  expect(again.holdings).toEqual(g.holdings);
  expect(again.world.islands.filter((i) => i.id >= 197).map((i) => [i.id, i.name])).toEqual([
    [197, "Back in Five"],
    [198, "Composure"],
    [199, "High Dudgeon"],
  ]);
});

it("credits a prior holding before the porch conflict opens, but never as a joust win", () => {
  const g = embark("the porch alone");
  const ours = g.world.islands.find((i) => i.name === "Ours");
  const deep = g.world.regions.find((r) => r.name === "Fixing To");
  const castle = g.world.islands.find((i) => i.name === "High Dudgeon");
  if (!ours || !deep || !castle) throw Error("missing shore");
  deep.name = "The Leaning Sea";
  ours.name = "Somebody's Orchard";
  takeIsland(g, ours.id, "agreement");
  const opened = parseSave(writeSave(g));
  expect(opened.claims.conflicts).toEqual([]);
  expect(parseSave(writeSave(opened)).holdings).toEqual(g.holdings);
  takeIsland(opened, castle.id, "agreement");
  const court = opened.seas["Much Obliged"];
  if (!court) throw Error("missing court");
  court.facts.priorHost = castle.id;
  expect(() => parseSave(writeSave(opened))).toThrow(/claim/);
});

it("keeps both an inherited porch and a bought shop while their conflicts are open", () => {
  const g = embark("old holdings");
  const { world } = g;
  const deep = world.regions.find((r) => r.name === "Fixing To");
  const shop = world.islands.find((i) => i.name === "Redeemable");
  const ours = world.islands.find((i) => i.name === "Ours");
  const theirs = world.islands.find((i) => i.name === "Theirs");
  if (!deep || !shop || !ours || !theirs) throw Error("missing shore");
  beforeComposure(g);
  deep.name = "The Leaning Sea";
  ours.name = "Somebody's Orchard";
  theirs.name = "Warm Spoon";
  for (const land of world.islands)
    if (land.region === shop.region || land.region === deep.id) takeIsland(g, land.id, "agreement");
  const opened = parseSave(writeSave(g));
  const again = parseSave(writeSave(opened));
  expect(again.world.islands).toEqual(embark("old holdings").world.islands);
  expect(again.holdings).toEqual(g.holdings);
  expect(again.claims.conflicts).toEqual([
    { island: shop.id, result: null },
    { island: ours.id, result: null },
  ]);
});

it("keeps the Small Hours doors local while the Neighbours count foreign visits once", () => {
  const g = embark("foreign shores");
  const anchor = (name: string) => {
    const land = g.world.islands.find((i) => i.name === name);
    if (!land) throw Error(name);
    anchorBy(g, land);
    g.region = land.region;
    obey(g, { type: "anchor", down: true });
    return land.id;
  };
  const tinder = anchor("Tinder");
  const island = anchor("Between");
  for (const i of g.world.islands)
    if (i.region === g.region && i.id !== island) takeIsland(g, i.id, "agreement");
  const takeJob = { type: "respond", step: "conflict", island, choice: 0 } as const;
  obey(g, takeJob);
  obey(g, takeJob);
  expect(g.seas["The Neighbours"]?.facts.end).toBe("job");
  const sapog = anchor("Sapog");
  expect(g.seas["The Neighbours"]?.facts[`met${sapog}`]).toBe(1);
  const doors = g.seas["The Small Hours"]?.facts;
  expect(doors?.[`door${tinder}`]).toBe(true);
  expect(doors?.[`door${sapog}`]).toBeUndefined();
  expect(parseSave(writeSave(g)).seas["The Small Hours"]?.facts).toEqual(doors);
});

it("preserves the local sales pitches and checks existing drives in the seller's order", () => {
  const g = embark("yards");
  for (const [island, drive, about] of [
    ["Kotel", "steam", "The boiler's spare engine. Burns coal, bitumen or timber."],
    ["Stumpage", "diesel", "Level 5. Burns oil."],
    ["The Pile", "nuclear", undefined],
    ["Tick", undefined, "Needs level 5. Keeps out scrap-sickness. A little slower."],
  ] as const) {
    const land = g.world.islands.find((i) => i.name === island);
    if (!land) throw Error(island);
    anchorBy(g, land);
    if (about) expect(salesOn(g, land.id)[0]?.about).toBe(about);
    if (drive) {
      g.ship.drive = drive;
      expect(obey(g, { type: "sea-buy", drive })).toEqual([{ type: "refused", why: "fitted" }]);
    }
  }
});
