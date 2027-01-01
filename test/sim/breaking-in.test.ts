import { expect, it } from "vitest";
import { contactOn } from "../../src/app/contact";
import { testSeas } from "../../src/app/testing";
import { barWords } from "../../src/app/trial";
import { BLOCKADE, LINES } from "../../src/content/breaking-in";
import { HULLS } from "../../src/content/hulls";
import { HULL, TICKS_PER_SECOND } from "../../src/content/tuning";
import { passBoats } from "../../src/sim/boats";
import { orderCaptain } from "../../src/sim/captains";
import { boatFor, canRoute, captainCrossing, routeAccess, setOut } from "../../src/sim/convoy";
import { crossingBar, givePassage } from "../../src/sim/deep-passage";
import { xpFor } from "../../src/sim/experience";
import { trackOf } from "../../src/sim/fleets";
import { embark, embarkInSea, type Game, newGame, obey, step } from "../../src/sim/game";
import { innerWarning } from "../../src/sim/inner";
import { launchSpeech } from "../../src/sim/launch";
import { syncRoster } from "../../src/sim/roster";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { blankSea, written } from "../../src/sim/sea-memory";
import { buySub, diver } from "../../src/sim/seas/dive";
import { ticksIn } from "../../src/sim/state";
import { atSea, conversation } from "../../src/sim/ur-people";
import { regionAt } from "../../src/sim/world";
import { addBoat, hex, setBattle } from "../helpers/battle";
import { approach, atLine } from "../helpers/breaking-in";
import { anchorBy, clearTheSky } from "../helpers/game";
import { commission, passFor } from "../helpers/routes";
import { hold } from "../helpers/upkeep";

function need<T>(value: T | null | undefined): T {
  if (value == null) throw Error("missing blockade fixture");
  return value;
}
function voyage() {
  const g = clearTheSky(embark("breaking in", "sail", true));
  givePassage(g);
  g.memory.introduced = true;
  Object.assign(g.ship, {
    kind: "leviathan",
    hands: HULLS.leviathan.maxHands,
    gear: ["guns", "muskets"],
    drive: "diesel",
    anchored: false,
  });
  g.ship.hold.oil = 20;
  syncRoster(g);
  return g;
}
const sides = (g: Game) => g.world.regions.filter((r) => r.ring === "inner");
const deeps = (g: Game) =>
  g.world.regions.filter((r) => r.ring === "deep" && written(g.world, r.id));
function settle(g: Game) {
  for (const r of deeps(g)) g.seas[r.name] = { ...blankSea(), settled: g.tick };
}
function win(g: Game) {
  if (!g.battle) throw Error("missing fight");
  for (const f of g.battle.fighters) if (f.side === "them") f.out = "struck";
  obey(g, { type: "battle", act: { do: "brace" } });
  expect(g.battle?.stage).toBe("spoils");
  obey(g, { type: "spoils", choose: "release", take: {} });
  expect(g.battle).toBeNull();
}
it("starts in each inner sea in a leviathan, with just that side open and no victory", () => {
  for (const r of sides(voyage())) {
    expect(testSeas().some((s) => s.id === r.id)).toBe(true);
    const g = embarkInSea("gate", r.id);
    expect(g.ship.kind).toBe("leviathan");
    expect(parseSave(writeSave(g), true).inner).toMatchObject({ open: [r.id], broken: [] });
    expect(g.claims.conflicts).toEqual([]);
  }
});
it("names each outstanding deep sea and turns back even a leviathan without firing", () => {
  const g = voyage();
  expect(deeps(g).length).toBeGreaterThan(0);
  for (const sea of deeps(g)) {
    settle(g);
    delete g.seas[sea.name];
    expect(innerWarning(g)).toContain(sea.name);
    const e = approach(g, need(sides(g)[0]));
    expect(JSON.stringify(e)).toContain(sea.name);
    expect(g.world.regions[g.region]?.ring).toBe("deep");
    expect(g.ship.hull).toBe(HULL.max);
    expect(g.battle).toBeNull();
  }
});
it("checks every way in, never an exit, and gives the fleet just the side she broke", () => {
  const voices = new Set<string>();
  for (const r of sides(voyage())) {
    const g = voyage();
    settle(g);
    g.ship.kind = "frigate";
    g.ship.hands = HULLS.frigate.maxHands;
    expect(JSON.stringify(approach(g, r))).toContain("Nobody fires.");
    expect(g.ship.hull).toBe(HULL.max);
    expect(g.world.regions[g.region]?.ring).toBe("deep");
    expect(canRoute(g, g.ship, g.ship, r)).toBe(false);
    approach(g, r, true);
    expect(g.world.regions[g.region]?.ring).toBe("deep");
    expect(g.inner.open).toEqual([]);
    g.ship.kind = "leviathan";
    const events = approach(g, r);
    voices.add(events.find((e) => e.type === "claim-log")?.text ?? "");
    expect(g.battle).not.toBeNull();
    const seats = g.powers.map((p) => p.seat);
    win(g);
    expect(g.inner.open).toEqual([]);
    step(g, [{ type: "sail", set: 1 }]);
    expect(g.inner.open).toEqual([]);
    step(g, [{ type: "sail", set: 2 }]);
    for (let n = 0; n < 10 * TICKS_PER_SECOND && g.inner.ram; n++) step(g, []);
    expect(g.inner.open).toEqual([r.id]);
    expect(g.inner.broken).toEqual([r.id]);
    const contact = g.world.islands.find((i) => i.region === r.id && contactOn(g, i.id));
    if (contact && written(g.world, r.id))
      expect(contactOn(g, contact.id)?.opening).toContain("blockade");
    expect(g.region).toBe(r.id);
    expect(g.ship.hull).toBeLessThan(HULL.max);
    expect(g.powers.map((p) => p.seat)).toEqual(seats);
    expect(g.claims.conflicts).toEqual([]);
    expect(g.hub.stage).toBe("sealed");
    g.ship.kind = "frigate";
    approach(g, r, true);
    expect(canRoute(g, g.ship, g.ship, r)).toBe(true);
    approach(g, r);
    expect(g.region).toBe(r.id);
  }
  expect(voices.size).toBe(sides(voyage()).length);
});
it("drives her back alive in battle and on a faltering run, then lets her try again", () => {
  const g = voyage(),
    r = need(sides(g)[0]);
  settle(g);
  approach(g, r);
  g.ship.hull = 0;
  need(need(g.battle).fighters[0]).out = "sunk";
  obey(g, { type: "battle", act: { do: "brace" } });
  expect(g.losses).toBe(0);
  expect(g.ship.hull).toBeGreaterThan(0);
  expect(g.ship.hull).toBeLessThan(HULL.holed);
  expect(g.battle).toBeNull();
  g.ship.hull = HULL.max;
  approach(g, r);
  win(g);
  step(g, [{ type: "sail", set: 2 }]);
  step(g, [{ type: "sail", set: 1 }]);
  for (let n = 0; n < 40 * TICKS_PER_SECOND && g.inner.ram; n++) step(g, []);
  expect(g.ship.hull).toBeGreaterThan(0);
  expect(g.ship.hull).toBeLessThan(HULL.holed);
  expect(g.world.regions[g.region]?.ring).toBe("deep");
  expect(g.inner.open).toEqual([]);
  expect(g.losses).toBe(0);
  expect(obey(g, { type: "patch" })).toEqual([]);
  approach(g, r);
  expect(g.battle).not.toBeNull();
});
it("keeps the old sides a player visited separately from a new breach", () => {
  const g = voyage(),
    [a, b] = sides(g);
  if (!a || !b) throw Error("missing inner seas");
  const land = need(g.world.islands.find((i) => i.region === b.id));
  need(g.ship.logbook).port = land.id;
  g.region = a.id;
  Object.assign(g.ship, { x: a.x, y: a.y });
  const file = JSON.parse(writeSave(g));
  file.version = SAVE_VERSION - 1;
  delete file.game.inner;
  delete file.game.deep;
  const saved = parseSave(JSON.stringify(file), true);
  expect(saved.inner.open.sort()).toEqual([a.id, b.id].sort());
  expect(saved.inner.broken).toEqual([]);
  expect(saved.deep.legacy).toBe(true);
});
function yard(g: Game, name: string) {
  const land = need(g.world.islands.find((i) => i.name === name));
  anchorBy(g, land);
  g.region = land.region;
  return land.id;
}
function lines(g: Game) {
  expect(atSea(g)).toBe("launch");
  obey(g, { type: "conversation", scene: "launch" });
  const seen: string[] = [];
  while (g.memory.active) {
    const p = need(conversation(g));
    seen.push(`${p.speaker} ${p.text}`);
    obey(g, { type: "conversation", scene: "next" });
  }
  return seen.join(" ");
}
it("counts actual sales, the first bigger boat, amends and the guests at the slip", () => {
  const g = voyage();
  g.xp = xpFor(9);
  g.claims.burned.push(yard(g, "Qarit"));
  g.ship.hands = 4;
  obey(g, { type: "ur-buy", what: "sloop" });
  const ennan = yard(g, "Erubat");
  obey(g, { type: "ur-buy", what: "steam" });
  const batu = yard(g, "Boroo");
  obey(g, { type: "sea-buy", drive: "horse" });
  yard(g, "Stumpage");
  obey(g, { type: "ur-buy", what: "brig" });
  expect(lines(g)).toContain("corners");
  yard(g, "Brake");
  obey(g, { type: "sea-buy", item: "frigate" });
  expect(atSea(g)).not.toBe("launch");
  g.claims.forced.push(ennan, batu);
  g.seas.Tena = { ...blankSea(), won: [batu] };
  g.jobs.push({ hull: "leviathan", called: "Saturday", ticks: 1 });
  step(g, []);
  const said = lines(g);
  for (const s of ["Temmet", "Batu", "He knows what it means.", "Bev", "Dunmore", "couldn't clap"])
    expect(said).toContain(s);
  expect(said).not.toContain("Ennan");
  expect(atSea(g)).not.toBe("launch");
});
it("admits Ennan and his mother for the engine alone, with a free, skippable launch", () => {
  const g = voyage();
  g.xp = xpFor(9);
  g.claims.burned.push(yard(g, "Erubat"));
  obey(g, { type: "ur-buy", what: "steam" });
  g.jobs.push({ hull: "leviathan", called: "Saturday", ticks: 1 });
  step(g, []);
  const copy = structuredClone(g);
  const cash = g.coin;
  const said = lines(g);
  expect(said).toContain("Ennan's mother");
  expect(said).not.toMatch(/Temmet|Batu|Bev|Dunmore/);
  expect(g.coin).toBe(cash);
  obey(copy, { type: "conversation", scene: "launch" });
  expect(obey(copy, { type: "conversation", scene: "close" })).toEqual([]);
  expect(atSea(copy)).not.toBe("launch");
});
it("lets the player resume the fight and the run, and remembers the breach", () => {
  const g = clearTheSky(newGame("entry", "sail", true));
  givePassage(g);
  Object.assign(g.ship, { kind: "leviathan", hands: 30, gear: ["guns", "muskets"] });
  syncRoster(g);
  const side = need(sides(g)[0]);
  approach(g, side);
  const fight = parseSave(writeSave(g), true);
  win(fight);
  step(fight, [{ type: "sail", set: 2 }]);
  const run = parseSave(writeSave(fight), true);
  expect(run.inner.ram?.progress).toBe(1);
  for (let t = 0; t < 10 * TICKS_PER_SECOND && run.inner.ram; t++) step(run, []);
  expect(parseSave(writeSave(run), true).inner.open).toEqual([side.id]);
  run.inner.open.push(side.id);
  expect(() => parseSave(writeSave(run), true)).toThrow(/inner/);
});
it("a shot that holes the ship breaks off the fight without a sinking", () => {
  const g = voyage();
  settle(g);
  approach(g, need(sides(g)[0]));
  g.ship.hull = HULL.holed;
  const b = need(g.battle);
  Object.assign(need(b.fighters[0]), { at: hex(0, 0), facing: 1, target: "hold" });
  Object.assign(need(b.fighters[1]), { at: hex(2, 0), facing: 1 });
  b.land = [];
  b.turn = 1;
  const events = obey(g, { type: "battle", act: { do: "fire", at: 0, aim: "ship" } });
  expect(
    events.some((e) => e.type === "battle" && e.note.what === "fired" && e.note.at === 0),
  ).toBe(true);
  expect(g.battle).toBeNull();
  expect(g.ship.kind).toBe("leviathan");
  expect(g.ship.hull).toBeGreaterThan(0);
  expect(g.ship.hull).toBeLessThan(HULL.holed);
  expect(g.losses).toBe(0);
  expect(JSON.stringify(events)).toContain("still afloat");
});
it.each(["commandeer", "send"] as const)(
  "names a prize at home once (%s), without a level or a purchase",
  (choose) => {
    const g = voyage();
    const boat = addBoat(g, { kind: "leviathan", hands: 30 });
    const name = boat.name;
    const b = setBattle(
      g,
      { at: hex(0, 0), facing: 1 },
      { at: hex(1, 0), facing: 1 },
      { stage: "spoils" },
    );
    need(b.fighters[1]).out = "struck";
    obey(g, { type: "spoils", choose, take: {} });
    const called = choose === "send" ? g.laidUp[0]?.called : g.called;
    expect(called).not.toBe(name);
    expect(g.inner.launch).toEqual({ island: g.home, called });
    expect(lines(g)).toContain("Arcadia");
    expect(g.inner.launched).toBe(true);
  },
);
it("a submarine stays on its side of the sea boundary", () => {
  const g = voyage();
  g.ship.kind = "frigate";
  approach(g, need(sides(g)[0]));
  const m = blankSea();
  g.seas["The United"] = m;
  buySub(g, m.facts);
  expect(obey(g, { type: "submarine", action: "dive" })).toMatchObject([{ type: "refused" }]);
  expect(diver(g)).toBeUndefined();
  expect(g.inner.open).toEqual([]);
});
it("a stopover is no way round the nearest guard", () => {
  const g = voyage();
  const stop = need(
    g.world.regions.find((r) => r.ring === "stopover" && r.difficulty === sides(g)[0]?.difficulty),
  );
  expect(JSON.stringify(approach(g, stop))).toContain("blockade");
  expect(g.world.regions[g.region]?.ring).toBe("deep");
});
it("only a bigger hull brings the visitor, and Batu can come alone", () => {
  const g = voyage();
  g.xp = xpFor(9);
  yard(g, "Boroo");
  obey(g, { type: "sea-buy", drive: "horse" });
  yard(g, "Stumpage");
  obey(g, { type: "ur-buy", what: "strakes" });
  expect(g.inner.sellers).toEqual(["Batu"]);
  expect(atSea(g)).not.toBe("launch");
  yard(g, "Brake");
  obey(g, { type: "sea-buy", item: "brig" });
  expect(lines(g)).toContain("Batu");
  expect(g.inner.sellers).toEqual(["Batu", "Dunmore"]);
});

it("a captain cannot cut through on a crossing between other seas", () => {
  const g = voyage(),
    side = need(sides(g)[0]);
  settle(g);
  approach(g, side);
  const { from, to } = need(g.inner.ram);
  const captain = commission(g, g.home, {}, { kind: "frigate" });
  const ship = { ...captain.ship, ...to };
  expect(captainCrossing(g, captain, ship, from)).not.toBeNull();
  expect(regionAt(g.world, ship).ring).toBe("deep");
  expect(ship.hull).toBe(HULL.max);
  Object.assign(ship, from);
  expect(captainCrossing(g, captain, ship, to)).toBeNull();
});
it("resumes a launch and remembers skipping it after another reload", () => {
  const g = voyage();
  g.inner.sellers.push("Temmet", "Batu");
  g.jobs.push({ hull: "leviathan", called: "Saturday", ticks: 1 });
  step(g, []);
  obey(g, { type: "conversation", scene: "launch" });
  const open = parseSave(writeSave(g), true);
  expect(conversation(open)?.speaker).toBe("Temmet");
  obey(open, { type: "conversation", scene: "close" });
  expect(parseSave(writeSave(open), true).inner.launched).toBe(true);
});

it("the yard clock still runs while the guard waves her off, and wrecks expire on the run", () => {
  const g = voyage();
  const r = need(sides(g)[0]);
  g.jobs.push({ hull: "leviathan", called: "Saturday", ticks: 1 });
  approach(g, r);
  expect(g.inner.launch?.called).toBe("Saturday");
  lines(g);
  settle(g);
  approach(g, r);
  win(g);
  g.wrecks.push({ x: 1, y: 2, id: 5, name: "Flotsam", salvage: 1, until: g.tick + 1 });
  step(g, []);
  expect(g.wrecks).toEqual([]);
});

it("the two Ur-Gamesh sellers come back only when won round", () => {
  const g = voyage();
  g.inner.sellers.push("Temmet", "Ennan");
  g.claims.forced.push(yard(g, "Qarit"), yard(g, "Erubat"));
  g.inner.launch = { island: g.home, called: "Saturday" };
  const absent = lines(structuredClone(g));
  expect(absent).toContain("Saturday");
  expect(absent).not.toMatch(/Ennan|Temmet|clap/);
  g.memory.won.push(...g.claims.forced);
  const said = lines(g);
  expect(said).toContain("Temmet");
  expect(said).toContain("Ennan's mother");
  expect(said).not.toContain("clap");
});

it("sailing round inside and returning by a grandfathered side need no settlements", () => {
  const g = voyage();
  const [a, b] = sides(g);
  if (!a || !b) throw Error("missing sides");
  g.ship.kind = "frigate";
  g.inner.open.push(a.id);
  approach(g, a);
  expect(g.region).toBe(a.id);
  expect(canRoute(g, g.ship, a, b)).toBe(true);
  expect(canRoute(g, g.ship, b, need(g.world.regions.find((r) => r.ring === "deep")))).toBe(true);
  expect(g.inner.broken).toEqual([]);
});

function startRun() {
  const g = clearTheSky(newGame("entry", "sail", true));
  givePassage(g);
  Object.assign(g.ship, { kind: "leviathan", hands: 30, gear: ["guns", "muskets"] });
  syncRoster(g);
  approach(g, need(sides(g)[0]));
  win(g);
  step(g, [{ type: "sail", set: 2 }]);
  step(g, []);
  return g;
}

it("restarts a run after slowing", () => {
  const g = startRun();
  step(g, [{ type: "sail", set: 1 }]);
  expect(g.inner.ram?.progress).toBe(0);
});
it("saves several ticks of headway", () => {
  const g = startRun();
  step(g, []);
  expect(parseSave(writeSave(g), true).inner.ram?.progress).toBe(3);
});
it("lets a leviathan out through a closed side", () => {
  const g = voyage();
  settle(g);
  const b = sides(g)[1];
  approach(g, need(b), true);
  expect(g.world.regions[g.region]?.ring).toBe("deep");
  expect(g.battle).toBeNull();
});
it("keeps both breaches", () => {
  const g = voyage();
  settle(g);
  const [a, b] = sides(g);
  for (const side of [need(a), need(b)]) {
    approach(g, side);
    win(g);
    step(g, [{ type: "sail", set: 2 }]);
    for (let t = 1; t < BLOCKADE.seconds * TICKS_PER_SECOND; t++) step(g, []);
  }
  expect(g.inner.open).toEqual([need(a).id, need(b).id]);
});
it("records the frigate Bev sold", () => {
  const g = voyage();
  g.xp = xpFor(9);
  yard(g, "Stumpage");
  expect(obey(g, { type: "ur-buy", what: "frigate" }).some((e) => e.type === "launched")).toBe(
    true,
  );
  expect(g.inner.sellers).toEqual(["Bev"]);
});
it("brings Bev without Dunmore when only Bev sold something", () => {
  const g = voyage();
  g.inner.sellers = ["Bev"];
  g.inner.launch = { island: g.home, called: "Saturday" };
  expect(launchSpeech(g)?.speakers).toEqual(["Bev"]);
});
it("launches once at the yard where the first leviathan is ready", () => {
  const g = voyage();
  const island = yard(g, "Stumpage");
  g.inner.sellers = ["Bev"];
  hold(g, island, { buildings: ["yard"] }).jobs.push({
    hull: "leviathan",
    called: "Saturday",
    ticks: 1,
  });
  step(g, []);
  expect(g.inner.launch).toEqual({ island, called: "Saturday" });
  expect(launchSpeech(g)?.speakers).toEqual(["Bev"]);
  expect(lines(g)).toContain(LINES.Bev);
  g.jobs.push({ hull: "leviathan", called: "Sunday", ticks: 1 });
  step(g, []);
  expect(launchSpeech(g)).toBeUndefined();
});
it.each([
  ["Stumpage", "Bev"],
  ["Brake", "Dunmore"],
])("brings the diesel seller at %s even without a ship purchase", (place, who) => {
  const g = voyage();
  g.xp = xpFor(9);
  g.ship.drive = "sail";
  g.coin = 5000;
  yard(g, place);
  expect(obey(g, { type: "sea-buy", drive: "diesel" }).some((e) => e.type === "refitted")).toBe(
    true,
  );
  g.jobs.push({ hull: "leviathan", called: "Saturday", ticks: 1 });
  step(g, []);
  expect(launchSpeech(g)?.speakers).toEqual([who]);
  expect(launchSpeech(parseSave(writeSave(g), true))?.speakers).toEqual([who]);
});
it("keeps the first bigger ship visit separate from an earlier diesel sale", () => {
  const g = voyage();
  g.xp = xpFor(9);
  g.ship.drive = "sail";
  g.inner.sellers = ["Temmet"];
  yard(g, "Stumpage");
  obey(g, { type: "sea-buy", drive: "diesel" });
  expect(g.inner.sellers).toEqual(["Temmet", "Bev"]);
  expect(launchSpeech(g)).toBeUndefined();
  const saved = parseSave(writeSave(g), true);
  obey(saved, { type: "ur-buy", what: "frigate" });
  expect(lines(saved)).toContain(LINES.under);
  expect(saved.inner.sellers).toEqual(["Temmet", "Bev"]);
});
it("omits the man's absence line when only Temmet stayed away", () => {
  const g = voyage();
  g.inner.sellers = ["Temmet", "Ennan"];
  g.claims.forced = [yard(g, "Qarit")];
  g.inner.launch = { island: g.home, called: "Saturday" };
  expect(lines(g)).not.toContain(LINES.absent);
});
it("brings a captain home from Tender without repeated turnbacks", () => {
  const g = voyage();
  g.coin = 100000;
  const i = need(g.world.islands.find((i) => i.name === "Tender"));
  const c = commission(g, i.id, {}, { kind: "frigate" });
  const ev = passFor(g, 20);
  expect(g.captains).toContain(c);
  expect(ev.filter((e) => e.type === "captain-idle")).toHaveLength(0);
  expect(c.island).toBe(g.home);
  expect(c.leg).toBeNull();
});
it("takes a patrol to Forty Kings by its open side", () => {
  const g = voyage();
  g.coin = 100000;
  const i = need(g.world.islands.find((i) => i.name === "Forty Kings"));
  g.inner.open = [i.region];
  hold(g, i.id);
  const c = commission(g, g.home, {}, { kind: "frigate" });
  expect(orderCaptain(g, c.id, { kind: "patrol", region: i.region })).toEqual([]);
  passFor(g, 15);
  expect(c.island).toBe(i.id);
  expect(c.order?.kind).toBe("patrol");
});
it("gives a frigate the blockade warning for an escort on a closed side", () => {
  const g = voyage();
  const [a, b] = sides(g);
  g.inner.open = [need(a).id];
  const c = commission(g, g.home, {}, { kind: "frigate" });
  Object.assign(g.ship, { x: need(b).x, y: need(b).y });
  g.region = need(b).id;
  expect(barWords(g, { type: "order-captain", id: c.id, order: { kind: "escort" } })).toBe(
    BLOCKADE.need,
  );
});

it("checks a tow back towards Going Concern after sailing out through the line", () => {
  const g = voyage();
  const side = need(sides(g).find((r) => r.name === "Finders Keepers"));
  atLine(g, side);
  expect(g.world.regions[g.region]?.ring).toBe("deep");
  // Just outside, before this tick's region update. The Company still has a tow on her.
  g.region = side.id;
  g.tick = ticksIn(1);
  Object.assign(g.ship, { anchored: true, speed: 0, sail: 0 });
  g.seas[side.name] = { ...blankSea(), facts: { idle: 0 } };
  const e = step(g, []);
  expect(JSON.stringify(e)).toContain(BLOCKADE.need);
  expect(g.world.regions[g.region]?.ring).toBe("deep");
});

it("crosses each open side on the way to its islands, even after a reload", () => {
  const g = voyage();
  const c = commission(g, g.home, {}, { kind: "frigate" });
  syncRoster(g);
  for (const side of sides(g)) {
    g.inner.open = [side.id];
    for (const island of g.world.islands.filter((i) => i.region === side.id)) {
      setOut(g, c, island.id, g.home);
      const leg = need(c.leg);
      const track = trackOf(g, { ...leg, to: island.id }, routeAccess(g, c.ship, leg));
      let prev = track(leg.left);
      for (let n = 1; n <= 100; n++) {
        const here = track(leg.left + ((leg.lands - leg.left) * n) / 100);
        const refusal = crossingBar(g, c.ship, prev, here);
        expect(refusal, island.name).toBeNull();
        prev = here;
      }
      expect(regionAt(g.world, prev).id).toBe(side.id);
    }
    const saved = parseSave(writeSave(g), true);
    expect(saved.captains[0]?.leg).toEqual(c.leg);
  }
});

it("steers a visible captain around a closed side on the way home", () => {
  const g = voyage();
  const side = need(sides(g).sort((a, b) => b.y - a.y)[0]);
  atLine(g, side);
  const r = Math.hypot(side.x, side.y);
  g.ship.x += (side.x / r) * 600;
  g.ship.y += (side.y / r) * 600;
  const c = commission(
    g,
    need(g.world.islands.find((i) => i.name === "Tender")).id,
    {},
    { kind: "frigate", drive: "diesel" },
  );
  setOut(g, c, g.home);
  c.ship.hold.oil = 20;
  const boat = boatFor(g, c, g.ship);
  g.boats.push(boat);
  for (let t = 0; t < 30 * TICKS_PER_SECOND && c.leg; t++) {
    g.tick++;
    passBoats(g, false);
  }
  expect(g.boats).toContain(boat);
  expect(Math.hypot(g.ship.x - boat.ship.x, g.ship.y - boat.ship.y)).toBeGreaterThan(600);
  expect(c.putBack).not.toBe(true);
  expect(c.leg).not.toBeNull();
});
