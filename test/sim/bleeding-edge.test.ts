import { expect, it, vi } from "vitest";
import { contactOn } from "../../src/app/contact";
import { FIELD } from "../../src/content/battle";
import { EDGE } from "../../src/content/seas/bleeding-edge";
import { DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
import { claimCards } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { embark, type Game, obey, step } from "../../src/sim/game";
import { handlingOf } from "../../src/sim/handling";
import { takeIsland } from "../../src/sim/holdings";
import { trade } from "../../src/sim/market";
import { passNeon } from "../../src/sim/neon";
import { signOnFee, willing } from "../../src/sim/people";
import { sail } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import * as records from "../../src/sim/sea-memory";
import { luckyShot } from "../../src/sim/seas/bleeding-edge";
import { crewMood, marketWater, passing, shakes, stopAtRail } from "../../src/sim/seas/edge-water";
import { ticksIn } from "../../src/sim/state";
import { barToRock } from "../../src/sim/story";
import { startInSea } from "../../src/sim/testing";
import { salesOn } from "../../src/sim/ur-goods";
import { atLanding, conversation } from "../../src/sim/ur-people";
import { beforeFinders } from "../helpers/finders-keepers";
import { anchorBy } from "../helpers/game";
import { beforeCastle } from "../helpers/much-obliged";
import { beforeComposure } from "../helpers/not-amused";
import { invite, pourOut, visitIsland } from "../helpers/warlords";

const sea = "The Bleeding Edge";
const islands = [
  "Slurp",
  "Ladle Row",
  "Eh?",
  "Hush",
  "Last Look",
  "Odds",
  "Flicker",
  "Holdfast",
  "Brake",
];
function start() {
  const game = embark("noodles");
  game.memory.introduced = true;
  return game;
}
function shore(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  anchorBy(g, i);
  return i.id;
}
const reload = (g: Game) => parseSave(writeSave(g), g.testing);
it("starts a test voyage three seas widdershins, with nine named contacts", () => {
  const g = embark("neon", "sail", true);
  const region = g.world.regions.find((r) => r.name === sea || r.name === "The Audible Edge");
  if (!region) throw Error("no market");
  const local = g.world.islands.filter((i) => i.region === region.id);

  expect(g.world.landmarks.filter((m) => local.some((i) => i.id === m.island)).length).toBe(0);
  const seat = local.find((i) => i.name === "Slurp");
  expect(
    barToRock(
      { ...g.world, islands: g.world.islands.filter((i) => i !== seat) },
      seat ?? region,
    ) === null,
  ).toBe(true);
  expect(local).toHaveLength(9);
  for (const name of [...islands, sea])
    expect(
      g.world.islands.some((i) => i.nick === name) || g.world.regions.some((r) => r.nick === name),
      name,
    ).toBe(false);
  startInSea(g, region.id);
  expect(region).toMatchObject({ name: sea, difficulty: 3 });
  expect(local.map((i) => i.name)).toEqual([...islands.slice(1), islands[0]]);
  const portraits = [
    "loosi",
    "pim",
    "wick",
    "ottershaw",
    "bettany",
    "tully",
    "fizz",
    "marrow",
    "dunmore",
  ];
  for (const i of local) {
    const person = contactOn(g, i.id);
    expect(person?.portrait).toBe(
      `contacts/bleeding-edge/${portraits[islands.indexOf(i.name)]}.jpg`,
    );
    expect(person?.description).toContain(person?.name);
  }
  expect(reload(g).region).toBe(region.id);
});

function answer(g: Game, name: string, index = 0) {
  const c = claimCards(g).find(
    (c) => g.world.islands.find((i) => i.id === c.island)?.name === name,
  );
  if (!c) throw Error(`No offer for ${name}`);
  const cmd = { type: "respond", island: c.island, step: c.step, choice: index } as const;
  const events = obey(g, cmd);
  if (g.claims.reply) {
    expect(reload(g).claims.reply).toEqual(g.claims.reply);
    events.push(...obey(g, cmd));
  }
  expect(events.some((e) => e.type === "refused")).toBe(false);
  return events;
}
function held(g: Game, name: string) {
  return g.holdings.some((h) => g.world.islands.find((i) => i.id === h.island)?.name === name);
}
function dinner() {
  const g = start();
  for (const name of islands.slice(1)) {
    expect(g.claims.conflicts).toEqual([]);
    takeIsland(g, shore(g, name), name === "Odds" ? "force" : "agreement");
  }
  expect(claimCards(g).some((c) => c.step === "conflict")).toBe(false);
  shore(g, "Slurp");
  return g;
}
it("updates the chart and preserves the eight existing holdings in an older save", () => {
  const g = start();
  const host = shore(g, "Slurp");
  g.world.islands = g.world.islands.filter((i) => i.id !== host && i.name !== "Bated");
  beforeComposure(g);
  beforeFinders(g);
  beforeCastle(g);
  const region = g.world.regions.find((r) => r.name === sea);
  if (!region) throw Error(sea);
  region.name = "The Audible Edge";
  for (const i of g.world.islands.filter((i) => i.region === region.id)) {
    i.name = `Old ${i.id}`;
    takeIsland(g, i.id, "force");
  }
  const copy = reload(reload(g));
  expect(copy.world.regions[region.id]?.name).toBe(sea);
  expect(copy.claims.forced).toHaveLength(8);
  expect(copy.world.islands.filter((i) => i.id >= host).map((i) => [i.id, i.name])).toEqual([
    [196, "Slurp"],
    [197, "Bated"],
    [198, "High Dudgeon"],
    [199, "Back in Five"],
    [200, "Composure"],
  ]);
  expect(copy.claims.conflicts).toEqual([{ island: host, result: null }]);
});
it.each(islands)("Loosi falls once, even starting at %s", (name) => {
  const g = start();
  shore(g, name);
  expect(atLanding(g)).toBe("ashore");
  obey(g, { type: "conversation", scene: "ashore" });
  const copy = reload(g);
  expect(conversation(copy)?.text).toContain("balcony");
  expect(conversation(copy)?.text).toContain("it is an ordinary evening.");
  expect(conversation(copy)?.scene).toContain("Holograms");
  while (copy.memory.active)
    expect(obey(copy, { type: "conversation", scene: "next" })).toEqual([]);
  shore(copy, "Slurp");
  expect(atLanding(reload(copy))).toBeNull();
});
it.each([0, 1])("settles the eight problems, answer %i, and keeps the dinner open", (choice) => {
  const g = start();
  const wick = shore(g, "Eh?");
  expect(contactOn(g, wick)).toMatchObject({ greeting: expect.stringContaining("shouting") });
  answer(g, "Eh?");
  expect(claimCards(g)[0]?.card.text).toContain("DO YOU WANT TO GET OUT OF HERE?!");
  answer(g, "Eh?", choice);
  expect(contactOn(g, wick)?.line).toContain("DRESSING ROOM");
  shore(g, "Hush");
  answer(g, "Hush");
  expect(g.tick).toBeGreaterThan(0);
  expect(crewMood(reload(g))).toBe(EDGE.odd);
  expect(held(g, "Hush")).toBe(false);
  shore(g, "Eh?");
  answer(g, "Hush");
  shore(g, "Odds");
  answer(g, "Odds");
  expect(held(g, "Odds")).toBe(false);
  for (const name of ["Last Look", "Flicker", "Ladle Row"]) {
    shore(g, name);
    expect(obey(g, { type: "anchor", down: true })).toContainEqual(
      expect.objectContaining({ type: "claim-log" }),
    );
    answer(g, name);
  }
  shore(g, "Slurp");
  answer(g, "Flicker");
  expect(g.seas[sea]?.facts.moreSigns).toBe(true);
  shore(g, "Odds");
  answer(g, "Odds");
  for (const name of ["Holdfast", "Brake"]) {
    shore(g, name);
    answer(g, name, choice);
  }
  const copy = reload(g);
  for (const name of islands.slice(1)) expect(held(copy, name), name).toBe(true);
  shore(copy, "Slurp");
  expect(claimCards(copy)[0]?.button?.says).toBe("YOUR SAUCE SUCKS");
  expect(crewMood(copy)).toBe(choice ? EDGE.day : EDGE.odd);
  answer(copy, "Slurp");
  expect(claimCards(copy)[0]?.card.text.includes(EDGE.cheer)).toBe(!choice);
  copy.tick += ticksIn(1);
  expect(crewMood(copy)).toBeUndefined();
  expect(held(copy, "Slurp")).toBe(false);
});
it("keeps the cricket after force and saves mid-speech", () => {
  const g = start();
  const id = shore(g, "Hush");
  takeIsland(g, id, "force");
  expect(obey(g, { type: "conversation", scene: "read", island: id })).toEqual([]);
  const copy = reload(g);
  expect(copy.memory.read?.turn).toBe(0);
  obey(copy, { type: "conversation", scene: "read", choice: 1 });
  answer(copy, "Hush");
  shore(copy, "Eh?");
  answer(copy, "Hush");
  expect(reload(copy).claims.forced).toContain(id);
});
it.each([0, 1])("can turn in early, retry, outlast Loosi, and choose ending %i", (choice) => {
  let g = dinner();
  answer(g, "Slurp");
  answer(g, "Slurp", 1);
  expect(claimCards(g)[0]?.button).toBeTruthy();
  answer(g, "Slurp");
  for (let n = 0; n < 10 && !g.seas[sea]?.facts.won; n++) {
    g = reload(g);
    answer(g, "Slurp", claimCards(g)[0]?.card.text.includes("turned in") ? 1 : 0);
  }
  expect(g.seas[sea]?.facts.won).toBe("ride");
  expect(claimCards(g)[0]?.button).toBeUndefined();
  expect(claimCards(g)[0]?.card.turns?.join(" ")).toContain("A whole fortune");
  answer(g, "Slurp", choice);
  expect(held(g, "Slurp")).toBe(true);
  expect(reload(g).seas[sea]?.facts.blessing).toBe(true);
  expect(g.claims.conflicts[0]?.result).toBe(choice ? "ride" : "rail");
  for (const name of islands) expect(contactOn(g, shore(g, name))?.line).toBeTruthy();
});
it("keeps both invitations, blessings and perks separate on one voyage", () => {
  const g = dinner();
  const flue = g.world.islands.find((i) => i.name === "Flue");
  if (!flue) throw Error("Missing Flue");
  for (const land of g.world.islands)
    if (land.region === flue.region && land !== flue) takeIsland(g, land.id, "agreement");
  const invitations = (game: Game) =>
    claimCards(game)
      .filter((c) => c.step === "conflict")
      .map((c) => c.button?.says);
  expect(invitations(g)).toEqual(["YOUR SAUCE SUCKS"]);
  shore(g, "Flue");
  expect(invitations(g)).toEqual(["BURN THE GOAT"]);
  answer(g, "Flue", 1);
  answer(g, "Flue", 2);
  shore(g, "Slurp");
  const back = reload(g);
  expect(invitations(back)).toEqual(["YOUR SAUCE SUCKS"]);
  answer(back, "Slurp");
  for (let turn = 0; turn < EDGE.hold; turn++) answer(back, "Slurp");
  answer(back, "Slurp", 1);
  answer(back, "Slurp", 1);
  shore(back, "Flue");
  answer(back, "Flue", 2);
  answer(back, "Flue", 2);
  const saved = reload(back);
  for (const name of [sea, "The Small Hours"]) expect(saved.seas[name]?.facts.blessing).toBe(true);
  expect(
    records
      .perksOf(saved)
      .map((p) => p.name)
      .sort(),
  ).toEqual(["Edge Rider", "Let Off"]);
});
it("loses the ship by hanging on too long", () => {
  const g = dinner();
  for (let n = 0; n < 12 && !g.losses; n++) answer(g, "Slurp");
  expect(reload(g).losses).toBe(1);
  expect(reload(g).seas["Much Obliged"]?.facts.edge).toBe(true);
  expect(g.claims.conflicts[0]?.result).toBeNull();
});
it("the sauce button launches a sea battle and the quiet comes only once", () => {
  const g = dinner();
  g.ship.kind = "brig";
  g.ship.hands = 22;
  g.ship.gear = ["guns", "chaser", "muskets"];
  expect(answer(g, "Slurp", 1)).toContainEqual(
    expect.objectContaining({ type: "battle-joined", first: "them" }),
  );
  expect(reload(g).battle?.stage).toBe("fight");
  const boat = g.boats.find((b) => b.id === g.seas[sea]?.facts.foe);
  if (!boat) throw Error("Loosi");
  const rig = boat.ship.rig;
  luckyShot(g, 0, []);
  expect(boat.ship.rig).toBe(rig);
  luckyShot(g, 1, []);
  expect(boat.ship.rig).toBeGreaterThan(rig);
});

it.each([
  ["brig", 5],
  ["frigate", 7],
  ["keel", 4],
  ["strakes", 3],
  ["diesel", 5],
] as const)("sells %s at Brake, checking both level and location", (item, level) => {
  const g = start();
  g.coin = 5000;
  if (item === "keel" || item === "strakes") g.ship.kind = "brig";
  const id = shore(g, "Brake");
  takeIsland(g, id, "force");
  const cmd =
    item === "diesel"
      ? ({ type: "sea-buy", drive: item } as const)
      : ({ type: "sea-buy", item } as const);
  expect(salesOn(g, id)).toContainEqual(expect.objectContaining({ command: cmd, level }));
  g.xp = xpFor(level - 1);
  expect(obey(g, cmd)).toEqual([{ type: "refused", why: "level" }]);
  g.xp = xpFor(level);
  shore(g, "Hush");
  expect(obey(g, cmd)).toEqual([{ type: "refused", why: "not-now" }]);
  shore(g, "Brake");
  expect(obey(g, cmd)[0]?.type).not.toBe("refused");
  const copy = reload(g);
  expect(copy.coin).toBeLessThan(5000);
  if (item === "brig" || item === "frigate") {
    expect(copy.ship).toMatchObject({ kind: item, drive: "sail", anchored: true });
    expect(copy.laidUp).toHaveLength(1);
  } else if (item === "diesel") expect(copy.ship.drive).toBe("diesel");
  else expect(copy.ship.gear).toContain(item);
});
it("sells only one jar of silence at a time", () => {
  const g = start();
  g.coin = 100;
  g.xp = xpFor(5);
  shore(g, "Hush");
  const cmd = { type: "sea-buy", item: "silence" } as const;
  expect(obey(g, cmd)).toContainEqual(
    expect.objectContaining({
      type: "claim-log",
      text: expect.stringContaining("sealed on Tuesday"),
    }),
  );
  expect(reload(g).seas[sea]?.facts.silence).toBe(true);
  expect(obey(g, cmd)).toEqual([{ type: "refused", why: "fitted" }]);
});
it("changes the sign rate only after Fizz's errand without changing the draws", () => {
  const g = start();
  shore(g, "Flicker");
  answer(g, "Flicker");
  shore(g, "Slurp");
  const before = reload(g);
  answer(g, "Flicker");
  let extra = 0;
  for (let n = 0; n < 30; n++) {
    g.neon.islands = [];
    before.neon.islands = [];
    passNeon(g);
    passNeon(before);
    expect(g.neon.rng).toEqual(before.neon.rng);
    for (const id of before.neon.islands) expect(g.neon.islands).toContain(id);
    extra += g.neon.islands.length - before.neon.islands.length;
  }
  expect(extra).toBeGreaterThan(0);
});
it("can reopen dinner after Frunkle wrecks Loosi's attacking ship", () => {
  const start = dinner();
  start.seas["Mai Tai Town"] = { ...records.blankSea(), facts: { free: true } };
  for (let seed = 0; seed < 32; seed++) {
    const g = structuredClone(start);
    g.rng.s = seed;
    const foe = g.nextBoat;
    answer(g, "Slurp", 1);
    if (!g.wrecks.some((wreck) => wreck.id === foe)) continue;
    expect(g.battle).toBeNull();
    const saved = reload(g);
    expect(saved.seas[sea]?.facts.foe).toBeUndefined();
    expect(saved.seas[sea]?.facts.won).toBe("fight");
    return;
  }
  throw Error("no rescue");
});

it("lets the warlord attack again after flight and gives the choice without a payout on victory", () => {
  const g = dinner();
  Object.assign(g.ship, { kind: "brig", hands: 24, gear: ["guns", "chaser", "muskets"] });
  expect(claimCards(g)[0]?.button?.after).toContain("The music stops");
  answer(g, "Slurp", 1);
  const battle = g.battle;
  if (!battle) throw Error("no battle");
  if (!battle.fighters[0]) throw Error("no flagship");
  Object.assign(battle.fighters[0], {
    at: { q: -FIELD.radius, r: 0 },
    facing: 3,
    moves: 4,
    most: 4,
  });
  battle.land = [];
  expect(obey(g, { type: "battle", act: { do: "flee" } })).toContainEqual(
    expect.objectContaining({ type: "battle-over", how: "fled" }),
  );
  shore(g, "Slurp");
  expect(claimCards(g)[0]?.button?.after).toBeUndefined();
  expect(claimCards(g)[0]?.button?.says).toBe("YOUR SAUCE SUCKS");
  answer(g, "Slurp", 1);
  const second = g.battle;
  if (!second) throw Error("no retry");
  const boat = g.boats.find((b) => b.id === second.fighters[1]?.boat);
  if (!boat) throw Error("no warlord");
  boat.ship.hands = 1;
  second.land = [];
  if (!second.fighters[0] || !second.fighters[1]) throw Error("missing fighters");
  Object.assign(second.fighters[0], { at: { q: 0, r: 0 }, facing: 0 });
  Object.assign(second.fighters[1], { at: { q: 1, r: 0 } });
  obey(g, { type: "battle", act: { do: "board", at: 1 } });
  expect(second.stage).toBe("spoils");
  obey(g, { type: "spoils", choose: "release", take: {} });
  const won = reload(g);
  expect(won.seas[sea]?.facts.won).toBe("fight");
  expect(claimCards(won)[0]?.card.turns?.join(" ")).toContain("last barrel");
  expect(claimCards(won)[0]?.card.turns?.join(" ")).not.toContain("whole fortune");
  answer(won, "Slurp");
  expect(reload(won).seas[sea]?.facts.blessing).toBe(true);
  expect(contactOn(won, shore(won, "Last Look"))?.opening).toContain(EDGE.brushes);
  const host = shore(won, "Slurp");
  expect(contactOn(won, host)?.opening).not.toContain(EDGE.batch);
  won.tick += ticksIn(1);
  expect(contactOn(won, host)?.opening).toContain(EDGE.batch);
});

function outlastLoosi() {
  const g = dinner();
  answer(g, "Slurp");
  for (let n = 0; n < 4; n++) answer(g, "Slurp");
  answer(g, "Slurp", 1);
  return g;
}
it.each([
  ["Brake", "Put the noodles back in the sea", "freed"],
  ["Brake", "Eat them", "eaten"],
  ["Slurp", "Put up a rail", "rail"],
  ["Slurp", "Keep the Ride", "ride"],
] as const)("shows the picture at %s after choosing %s", (name, says, file) => {
  const g = name === "Brake" ? start() : outlastLoosi();
  if (name === "Brake") shore(g, name);
  const card = claimCards(g)[0];
  if (!card) throw Error(says);
  const choice = card.card.choices.findIndex((a) => a.says === says);
  expect(obey(g, { type: "respond", island: card.island, step: card.step, choice })).toEqual([]);
  expect(g.claims.reply).toMatchObject({ choice });
  expect(claimCards(reload(g))[0]?.card.choices[choice]).toMatchObject({
    after: expect.any(String),
    picture: {
      path: `outcomes/bleeding-edge/${file}.jpg`,
      description: expect.stringMatching(/\S/),
    },
  });
});

function settled(choice: number) {
  const g = outlastLoosi();
  answer(g, "Slurp", choice);
  return g;
}
it("the pull reaches a ship before the fall, the rail stops it here only", () => {
  const g = settled(0);
  Object.assign(g.ship, { anchored: false, x: -DISC.radius + 1, y: 0 });
  const here = handlingOf(g).current;
  expect(here).toBeGreaterThan(handlingOf(g, { x: DISC.radius - 1, y: 0 }).current);
  step(g, []);
  expect(g.losses).toBe(0);
  expect(Math.hypot(g.ship.x, g.ship.y)).toBeLessThan(DISC.radius);
  const other = { x: DISC.radius + 1, y: 0 };
  stopAtRail(g, other);
  expect(other.x).toBeGreaterThan(DISC.radius);
  const companion = { x: -DISC.radius - 1, y: 0 };
  stopAtRail(g, companion);
  expect(Math.abs(companion.x)).toBeLessThan(DISC.radius);
  const rider = settled(1);
  Object.assign(rider.ship, { anchored: false, x: -DISC.radius + 1, y: 0 });
  expect(step(rider, [])).toContainEqual({ type: "lost-over-rim" });
});
it("kelp waves on each pass or drags until the crew cut it", () => {
  for (const choice of [0, 1]) {
    const g = start();
    shore(g, "Holdfast");
    answer(g, "Holdfast", choice);
    g.ship.anchored = false;
    const speed = handlingOf(g).speed;
    const hull = g.ship.hull;
    const events = marketWater(g);
    if (!choice) {
      expect(events[0]).toMatchObject({ text: expect.stringContaining("waves") });
      expect(marketWater(g)).toEqual([]);
    } else {
      expect(handlingOf(g).speed).toBeLessThan(speed);
      g.tick += ticksIn(1);
      marketWater(g);
      expect(handlingOf(g).speed).toBe(speed);
    }
    expect(g.ship.hull).toBe(hull);
  }
});
it("warns of both crossings with time to steer and never sinks the ship", () => {
  const g = start();
  Object.assign(g.ship, { x: -46500, y: 2400, anchored: false, hull: 1, sail: 0, speed: 0 });
  const found = new Set();
  for (let n = 1; n <= 60; n++) {
    g.tick = n * EDGE.traffic * TICKS_PER_SECOND;
    marketWater(g);
    const boat = passing(g);
    if (!boat) continue;
    found.add(boat.kind);
    expect(passing(reload(g))).toEqual(boat);
    expect(Math.hypot(boat.x - g.ship.x, boat.y - g.ship.y)).toBeGreaterThan(200);
    g.tick += EDGE.warning * TICKS_PER_SECOND;
    expect(marketWater(g)[0]?.type).toBe("claim-log");
    expect(g.ship.hull).toBe(1);
    if (found.size === 2) break;
  }
  expect(found).toEqual(new Set(["silent", "joy"]));
});
it("only Edge Rider draws brave crew and shakes most pursuers near any edge", () => {
  const g = settled(1),
    rail = settled(0);
  const person = { role: "cook", trait: "brave", name: "Lou", owed: 0 } as const;
  expect(signOnFee(person, g)).toBeLessThan(signOnFee(person));
  expect(willing(rail, person)).toBe(false);
  expect(willing(g, person)).toBe(true);
  expect(shakes(g, 1)).toBe(false);
  Object.assign(g.ship, { x: DISC.radius - 4000, y: 0 });
  const chase = Array.from({ length: 12 }, (_, n) => shakes(g, n));
  expect(chase.filter(Boolean).length).toBeGreaterThan(6);
  expect(chase).toContain(false);
});
it("never takes a specialist or last hand over the rail", () => {
  const g = settled(1);
  Object.assign(g.ship, { x: -DISC.radius + 2200, y: 0, anchored: false, hands: 3 });
  g.people = [{ role: "cook", trait: "brave", name: "Lou", owed: 0 }];
  for (let i = 1; i < 2000; i++) {
    g.tick = ticksIn(i);
    marketWater(g);
  }
  expect(g.ship.hands).toBe(1);
  expect(g.people).toHaveLength(1);
});

it("keeps Wick unreadable when the club was taken without a pencil", () => {
  const g = settled(0);
  expect(contactOn(g, shore(g, "Eh?"))?.line).toContain("shouting");
});
it("allows the flagship to sail back in from the rail", () => {
  const g = settled(0);
  const x = -DISC.radius + EDGE.railInset;
  Object.assign(g.ship, { x, y: 0, anchored: false, speed: 60, sail: 2, heading: 0 });
  step(g, []);
  expect(g.ship.x).toBeGreaterThan(x + 0.1);
  expect(g.losses).toBe(0);
  Object.assign(g.ship, { x, y: 0, anchored: false, speed: 60, sail: 2, heading: 0 });
  sail(g.ship, g.world, 0, handlingOf(g));
  expect(g.ship.x).toBeGreaterThan(x);
});
it("rejects a rail, signs or a victory that never happened", () => {
  for (const fake of [
    { rail: true },
    { moreSigns: true },
    { won: "fight" },
    { won: "ride", run: 1 },
  ]) {
    const game = dinner();
    Object.assign(game.seas[sea]?.facts ?? {}, fake);
    expect(() => reload(game)).toThrow(/seas/);
  }
});
it("hears Loosi's boast before going over on the Ride", () => {
  const game = dinner();
  for (let n = 0; n < 7; n++) answer(game, "Slurp");
  expect(claimCards(game)[0]?.card.choices[0].after).toContain("around to New Year");
});
it("accepts any two different clues, never the same one twice", () => {
  const places = ["Slurp", "Ladle Row", "Flicker", "Last Look"];
  for (const [index, first] of places.entries())
    for (const second of places.slice(index + 1)) {
      const g = start();
      shore(g, "Odds");
      answer(g, "Odds");
      for (const place of [first, first, second]) {
        shore(g, place);
        obey(g, { type: "anchor", down: true });
        shore(g, "Odds");
        expect(claimCards(g).some((c) => c.card.text.includes("paint on her nose"))).toBe(
          place === second,
        );
      }
    }
});
it("keeps the noodle choices and adds only a Skeptic's aside", () => {
  const g = start();
  shore(g, "Brake");
  const plain = claimCards(g)[0]?.card;
  const perks = vi.spyOn(records, "perksOf").mockReturnValue([{ name: "Skeptic", does: "test" }]);
  try {
    expect(claimCards(g)[0]?.card.more).toContain("steam, probably");
    expect(claimCards(g)[0]?.card.choices).toEqual(plain?.choices);
  } finally {
    perks.mockRestore();
  }
});
it.each([
  ["Iconoclast", 3],
  ["Devout", 5],
  ["Bureaucrat", 5],
] as const)("alters the Ride for a %s", (name, holds) => {
  const g = dinner();
  const perks = vi.spyOn(records, "perksOf").mockReturnValue([{ name, does: "test" }]);
  try {
    answer(g, "Slurp");
    for (let k = 0; k < holds; k++) {
      expect(claimCards(g)[0]?.card.text).not.toContain("turned in");
      answer(g, "Slurp");
    }
    expect(claimCards(g)[0]?.card.text).toContain("turned in");
    answer(g, "Slurp", 1);
    expect(g.seas[sea]?.facts.won).toBe("ride");
  } finally {
    perks.mockRestore();
  }
});
it("gives a keel another turn of water", () => {
  const g = dinner();
  g.ship.kind = "brig";
  g.ship.gear = ["keel"];
  for (let n = 0; n < 8; n++) answer(g, "Slurp");
  expect(reload(g).losses).toBe(0);
  g.ship.gear = [];
  expect(reload(g).seas[sea]?.facts.run).toBe(7);
  answer(g, "Slurp", 1);
  expect(g.seas[sea]?.facts.won).toBe("ride");
});
it("earns trust sooner under Handrail only at later harbours", () => {
  const goodwill = (choice: number, later: boolean) => {
    const g = settled(choice);
    const port = g.world.ports.find((p) => {
      const land = g.world.islands.find((i) => i.id === p.island);
      const sea = land && g.world.regions[land.region];
      return sea && sea.difficulty === (later ? 4 : 1) && p.makes.length;
    });
    if (!port?.makes[0]) throw Error("no harbour");
    const good = port.makes[0];
    g.coin = 1000;
    port.goodwill = 0;
    expect(trade(g, { market: port, port }, g.ship.hold, good, "buy", 1)[0]?.type).toBe("bought");
    return port.goodwill;
  };
  expect(goodwill(0, true)).toBeGreaterThan(goodwill(1, true));
  expect(goodwill(0, false)).toBe(goodwill(1, false));
});

it("requires a fifth hold while Delphine hunts", () => {
  const g = start();
  pourOut(g);
  invite(g, "Slurp");
  for (let n = 0; n < 5; n++) answer(g, "Slurp");
  const early = reload(g);
  answer(early, "Slurp", 1);
  expect(reload(early).seas[sea]?.facts.won).toBeUndefined();
  answer(g, "Slurp");
  answer(g, "Slurp", 1);
  expect(reload(g).seas[sea]?.facts.won).toBe("ride");
});

it("brings an ordinary hand back from the Ride once under Second Wind", () => {
  let g = settled(1);
  invite(g, "Well Away");
  answer(g, "Well Away", 1);
  visitIsland(g, "Slurp");
  g.ship.anchored = false;
  const hands = g.ship.hands;
  const overboard = () => {
    for (let i = 0; i < 200; i++) {
      g.tick += ticksIn(1);
      if (marketWater(g).some((e) => e.type === "claim-log" && e.text === EDGE.hand)) return;
    }
    throw Error("no casualty");
  };
  overboard();
  g = reload(g);
  expect(g.ship.hands).toBe(hands);
  overboard();
  expect(reload(g).ship.hands).toBe(hands - 1);
});
