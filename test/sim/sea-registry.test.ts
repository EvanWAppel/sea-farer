import { expect, it } from "vitest";
import { TRAFFIC } from "../../src/content/boats";
import { SEA_CLAIMS } from "../../src/content/claiming";
import { wards } from "../../src/content/seas/asylum-words";
import { passBoats } from "../../src/sim/boats";
import { embark, embarkInSea, obey } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { freshNeon } from "../../src/sim/neon";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { blankSea, written } from "../../src/sim/sea-memory";
import { salesOn } from "../../src/sim/ur-goods";
import { addBoat } from "../helpers/fight";
import { beforeFinders } from "../helpers/finders-keepers";
import { anchorBy } from "../helpers/game";
import { beforeCastle } from "../helpers/much-obliged";
import { beforeComposure } from "../helpers/not-amused";

it("keeps one chart and distinct contacts, landmarks and perks for both sides of the rim", () => {
  const { world } = embark("round the rim");
  const ids = new Set(world.islands.map((i) => i.id));
  const stops = world.islands.filter((i) => world.regions[i.region]?.ring === "stopover");
  expect(stops.map((i) => i.id)).toEqual([...Array.from({ length: 40 }, (_, i) => 153 + i), 200]);
  expect(stops.find((i) => i.id === 200)?.name).toBe("Composure");
  expect(
    [193, 194, 195, 196, 197, 198, 199].map((id) => world.islands.find((i) => i.id === id)?.name),
  ).toEqual(["Lid", "Tinder", "Between", "Slurp", "Bated", "High Dudgeon", "Back in Five"]);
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
    "The Place It Breathes Out",
    "Blue Murder",
    "Finders Keepers",
    "Much Obliged",
  ]) {
    const region = world.regions.find((r) => r.name === name);
    if (!region) throw Error(name);
    const sea = written(world, region.id);
    const islands = world.islands.filter((i) => i.region === region.id);
    expect(islands).toHaveLength(name === "Blue Murder" ? 8 : 9);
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

it("restores missing seats without renumbering an older frozen chart", () => {
  const g = embark("older seats");
  const edge = g.world.regions.find((r) => r.name === "The Bleeding Edge");
  if (!edge) throw Error("missing market");
  edge.name = "The Audible Edge";
  const bated = g.world.islands.find((i) => i.name === "Bated");
  if (!bated) throw Error("missing seat");
  g.world.islands = g.world.islands.filter((i) => i.name !== "Slurp" && i.name !== "Bated");
  g.neon = freshNeon(g.seed, g.world.islands);
  const reopen = () => parseSave(writeSave(parseSave(writeSave(g))));
  const seats = (game: typeof g) =>
    game.world.islands
      .filter((i) => i.name === "Slurp" || i.name === "Bated")
      .sort((a, b) => a.id - b.id)
      .map((i) => [i.name, i.id]);
  const expected = [
    ["Slurp", 196],
    ["Bated", 197],
  ];
  expect(seats(reopen())).toEqual(expected);
  g.world.islands.push(bated);
  expect(seats(reopen())).toEqual(expected);

  // An older chart may already use Slurp's ID. Keep the existing island there.
  bated.id = 196;
  expect(seats(reopen())).toEqual([
    ["Bated", 196],
    ["Slurp", 201],
  ]);
  beforeComposure(g);
  beforeFinders(g);
  beforeCastle(g);
  const opened = reopen();
  expect(seats(opened)).toEqual([
    ["Bated", 196],
    ["Slurp", 197],
  ]);
  expect(new Set(opened.world.islands.map((i) => i.id)).size).toBe(opened.world.islands.length);
});

it("fills free IDs below an existing palace on an older chart", () => {
  const g = embark("missing ports");
  beforeFinders(g);
  beforeCastle(g);
  const saved = parseSave(writeSave(parseSave(writeSave(g))));
  expect(saved.world.islands.filter((i) => i.id >= 197).map((i) => [i.id, i.name])).toEqual([
    [197, "Bated"],
    [200, "Composure"],
    [198, "High Dudgeon"],
    [199, "Back in Five"],
  ]);
});

it("credits a held inner port and a deep host once on the same older chart", () => {
  const g = embark("old inner and deep");
  for (const [name, former] of [
    ["The Asylum", "Lower Paperwork"],
    ["Pleasure", "Waters Previously Mentioned"],
  ] as const) {
    const region = g.world.regions.find((r) => r.name === name);
    const sea = region && written(g.world, region.id);
    const host = g.world.islands.find((i) => i.name === sea?.conflict?.island);
    if (!region || !sea || !host) throw Error(name);
    region.name = former;
    for (const i of g.world.islands.filter((i) => i.region === region.id))
      i.name = wards.find((c) => c.island === i.name)?.former ?? "Old port";
    takeIsland(g, host.id, "force");
  }
  const opened = parseSave(writeSave(parseSave(writeSave(g))));
  expect(opened.holdings).toEqual(g.holdings);
  expect(opened.claimedSkiffs).toEqual(g.claimedSkiffs);
  const asylum = opened.seas["The Asylum"]?.facts;
  expect(asylum?.claimedHost).toBe(g.holdings[0]?.island);
  expect(asylum?.priorHost).toBeUndefined();
  expect(opened.seas.Pleasure?.facts.priorHost).toBe(g.holdings[1]?.island);
  expect(opened.claims.conflicts).toEqual([{ island: g.holdings[1]?.island, result: null }]);
});

it("restores Bated and a held deep host together just once", () => {
  const g = embark("old rim and deep");
  const host = g.world.islands.find((i) => i.name === "Tender");
  const sea = host && g.world.regions[host.region];
  if (!host || !sea) throw Error("missing Tender");
  sea.name = "Waters Previously Mentioned";
  host.name = "Old port";
  takeIsland(g, host.id, "agreement");
  g.world.islands = g.world.islands.filter((i) => i.name !== "Bated");
  g.neon = freshNeon(g.seed, g.world.islands);

  const opened = parseSave(writeSave(parseSave(writeSave(g))));
  expect(opened.world.islands.filter((i) => i.name === "Bated").map((i) => i.id)).toEqual([197]);
  expect(opened.seas.Pleasure?.facts.priorHost).toBe(host.id);
  expect(opened.claims.conflicts).toEqual([{ island: host.id, result: null }]);
  expect(opened.holdings).toEqual(g.holdings);
});

it("hides behind a false front until the trader hears the foghorn", () => {
  const sea = embark("chart").world.regions.find((r) => r.name === "Inherent Vice");
  if (!sea) throw Error("missing sea");
  const g = embarkInSea("horn", sea.id);
  const enemy = g.powers[0];
  if (!enemy) throw Error("missing power");
  enemy.terms.kind = "war";
  const trader = addBoat(g, "trader", { kind: "brig", x: g.ship.x + 900 }, { flag: enemy.id });
  g.tick += TRAFFIC.think - ((g.tick + trader.id) % TRAFFIC.think);
  const vice = blankSea();
  g.seas["Inherent Vice"] = vice;
  vice.facts[`front:${g.called}`] = g.ship.heading;
  const quiet = structuredClone(g);
  const horn = blankSea();
  g.seas["The Place It Breathes Out"] = horn;
  horn.facts.horn = g.tick + 1;
  passBoats(quiet);
  passBoats(g);
  expect(quiet.boats.find((b) => b.id === trader.id)?.mood).toBe("sailing");
  expect(trader.mood).toBe("fleeing");
});

it("keeps the three later shores and a holding on a pre-pilot chart without Bated", () => {
  const g = embark("before Bated");
  g.world.islands = g.world.islands.filter((i) => i.name !== "Bated");
  for (const i of g.world.islands) if (i.id > 197) i.id--;
  g.neon = freshNeon(g.seed, g.world.islands);
  takeIsland(g, 198, "agreement");
  const file = JSON.parse(writeSave(g));
  file.version = SAVE_VERSION - 1;
  delete file.game.deep;
  const opened = parseSave(JSON.stringify(file));
  const again = parseSave(writeSave(opened));
  expect(again.holdings).toEqual(g.holdings);
  expect(again.deep.legacy).toBe(true);
  expect(again.world.islands.filter((i) => i.id >= 197).map((i) => [i.id, i.name])).toEqual([
    [197, "High Dudgeon"],
    [198, "Back in Five"],
    [199, "Composure"],
    [200, "Bated"],
  ]);
});

it("keeps Composure at 197 on a chart that had the stopover before the Company", () => {
  const g = embark("the palace came first");
  beforeFinders(g);
  beforeCastle(g);
  const palace = g.world.islands.find((i) => i.name === "Composure");
  const seat = g.world.islands.find((i) => i.name === "Provisional Kettle");
  if (!palace || !seat) throw Error("missing shore");
  g.world.islands = g.world.islands.filter((i) => i.name !== "Bated");
  palace.id = 197;
  g.neon = freshNeon(g.seed, g.world.islands);
  takeIsland(g, seat.id, "agreement");
  const again = parseSave(writeSave(parseSave(writeSave(g))));
  expect(again.holdings).toEqual(g.holdings);
  expect(again.world.islands.find((i) => i.id === seat.id)?.name).toBe("Back in Five");
  expect(again.world.islands.filter((i) => i.id >= 197).map((i) => [i.id, i.name])).toEqual([
    [197, "Composure"],
    [198, "Bated"],
    [199, "High Dudgeon"],
    [200, "Going Concern"],
  ]);
});

it("appends the castle after both existing shores on a pre-nobles chart", () => {
  const g = embark("the Company came first");
  beforeCastle(g);
  g.world.islands = g.world.islands.filter((i) => i.name !== "Bated");
  for (const i of g.world.islands) if (i.id >= 199) i.id -= 2;
  g.neon = freshNeon(g.seed, g.world.islands);
  takeIsland(g, 197, "agreement");
  const again = parseSave(writeSave(parseSave(writeSave(g))));
  expect(again.holdings).toEqual(g.holdings);
  expect(again.world.islands.filter((i) => i.id >= 197).map((i) => [i.id, i.name])).toEqual([
    [197, "Back in Five"],
    [198, "Composure"],
    [199, "Bated"],
    [200, "High Dudgeon"],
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
    [
      "Tick",
      undefined,
      "Needs level 5. Keeps out scrap-sickness in any sea. Makes the ship a little slower.",
    ],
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
