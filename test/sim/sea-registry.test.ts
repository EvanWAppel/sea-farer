import { expect, it } from "vitest";
import { SEA_CLAIMS } from "../../src/content/claiming";
import { embark, obey } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { parseSave, writeSave } from "../../src/sim/save";
import { written } from "../../src/sim/sea-memory";
import { salesOn } from "../../src/sim/ur-goods";
import { anchorBy } from "../helpers/game";

it("keeps one chart and distinct contacts, landmarks and perks for both sides of the rim", () => {
  const { world } = embark("round the rim");
  const ids = new Set(world.islands.map((i) => i.id));
  const stops = world.islands.filter((i) => world.regions[i.region]?.ring === "stopover");
  expect(stops.map((i) => i.id)).toEqual(Array.from({ length: 40 }, (_, i) => 153 + i));
  expect([193, 194, 195, 196].map((id) => world.islands.find((i) => i.id === id)?.name)).toEqual([
    "Lid",
    "Tinder",
    "Between",
    "Slurp",
  ]);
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
  ]) {
    const region = world.regions.find((r) => r.name === name);
    if (!region) throw Error(name);
    const sea = written(world, region.id);
    const islands = world.islands.filter((i) => i.region === region.id);
    expect(islands).toHaveLength(9);
    expect(sea?.contacts?.map((c) => c.island).sort()).toEqual(islands.map((i) => i.name).sort());
  }
});

it("opens all three deep stories on an older chart without giving any host twice", () => {
  const g = embark("two old ports");
  const hosts = [];
  for (const [name, former, host, count] of [
    ["Inherent Vice", "Gulf of Second Opinions", "Alibi", 2],
    ["Over My Dead Body", "Thursday Water", "Glare", 2],
    ["Pleasure", "Waters Previously Mentioned", "Tender", 1],
  ] as const) {
    const sea = g.world.regions.find((r) => r.name === name);
    if (!sea) throw Error(name);
    sea.name = former;
    const islands = g.world.islands.filter((i) => i.region === sea.id);
    expect(islands).toHaveLength(count);
    for (const i of islands) {
      expect(i.id).toBeLessThan(153);
      if (i.name === host) hosts.push(i.id);
      i.name = `Old ${i.id}`;
      takeIsland(g, i.id, "force");
    }
  }
  expect(hosts).toHaveLength(3);
  const opened = parseSave(writeSave(parseSave(writeSave(g))));
  expect(opened.seas.Pleasure?.facts.priorHost).toBe(hosts[2]);
  expect(opened.holdings).toEqual(g.holdings);
  expect(opened.claimedSkiffs).toEqual(g.claimedSkiffs);
  expect(opened.claims.conflicts).toEqual(hosts.map((island) => ({ island, result: null })));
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
