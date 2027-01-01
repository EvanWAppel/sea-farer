import { expect, it } from "vitest";
import { captainReport, payroll } from "../../src/app/captains";
import { contactOn, faceForSpeaker } from "../../src/app/contact";
import { crewReport } from "../../src/app/crew";
import { Session } from "../../src/app/session";
import { testSeas } from "../../src/app/testing";
import { rules } from "../../src/content/seas/much-obliged-words";
import { DISC } from "../../src/content/tuning";
import { boardOdds, fight } from "../../src/sim/battle";
import { hiredCount, passCaptains } from "../../src/sim/captains";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { mostHands } from "../../src/sim/fittings";
import { isFree } from "../../src/sim/fleets";
import { embark, embarkInSea, newGame, obey, step } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { loseShip } from "../../src/sim/loss";
import { passPeople } from "../../src/sim/people";
import { defenceOf } from "../../src/sim/raids";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf, written } from "../../src/sim/sea-memory";
import { finishTalk, talkFor } from "../../src/sim/sea-talk";
import { wall } from "../../src/sim/seas/inherent-vice";
import {
  answerHail,
  cursed,
  fleet,
  marginalia,
  mural,
  passage,
  sail,
  wageRate,
} from "../../src/sim/seas/much-obliged-water";
import { type Game, ticksIn } from "../../src/sim/state";
import { barToRock } from "../../src/sim/story";
import { hex, meetAtSea, setBattle } from "../helpers/battle";
import { anchorBy } from "../helpers/game";

const name = "Much Obliged";
it("puts the nine manuscript shores in the unseated inner sea and offers a test start", () => {
  const g = embark("gloves");
  const sea = g.world.regions.find(
    (r) =>
      r.ring === "inner" &&
      !g.powers.some((p) => g.world.islands.find((i) => i.id === p.seat)?.region === r.id),
  );
  if (!sea) throw Error("no free sea");
  const islands = g.world.islands.filter((i) => i.region === sea.id);
  expect(sea.name).toBe(name);
  expect(islands).toHaveLength(9);
  for (const i of islands)
    expect(contactOn(g, i.id)?.portrait).toMatch(/^contacts\/much-obliged\/[a-z-]+\.jpg$/);
  expect(
    written(g.world, sea.id)
      ?.contacts?.map((c) => c.island)
      .sort(),
  ).toEqual(islands.map((i) => i.name).sort());
  expect(testSeas().slice(11)).toContainEqual(expect.objectContaining({ name, id: sea.id }));
  const voyage = embarkInSea("gloves", sea.id);
  for (const i of islands)
    expect(obey(voyage, { type: "test-island", island: i.id })).not.toContainEqual(
      expect.objectContaining({ type: "refused" }),
    );
});

const castle = "High Dudgeon";
function start() {
  const sea = testSeas().find((s) => s.name === name);
  if (!sea) throw Error(name);
  return embarkInSea("snail", sea.id);
}
function at(g: Game, place: string) {
  const i = g.world.islands.find((i) => i.name === place);
  if (!i) throw Error(place);
  g.work = null;
  anchorBy(g, i);
  g.region = i.region;
  obey(g, { type: "anchor", down: true });
  return i.id;
}
function card(g: Game) {
  const c = claimCards(g)[0];
  if (!c) throw Error("No card");
  return c;
}
function answer(g: Game, choice = 0) {
  const { island, step } = card(g);
  const cmd = { type: "respond", island, step, choice } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) events = obey(g, cmd);
  expect(events).not.toContainEqual(expect.objectContaining({ type: "refused" }));
  return events;
}
const load = (g: Game) => parseSave(writeSave(g), true);
const facts = (g: Game) => g.seas[name]?.facts;
it("shows both at Tilt, their separate visits, and the High Dudgeon gallery", () => {
  const g = start();
  const tilt = at(g, "Tilt");
  expect(contactOn(g, tilt)?.portrait).toBe("contacts/much-obliged/osbert-and-nan.jpg");
  takeIsland(g, tilt, "agreement");
  expect(contactOn(g, tilt)?.portrait).toBe("contacts/much-obliged/osbert.jpg");
  expect(faceForSpeaker(g, talkFor(g, "inspect")?.speaker ?? "")?.person.portrait).toBe(
    "contacts/much-obliged/nan.jpg",
  );
  at(g, castle);
  expect(faceForSpeaker(g, talkFor(g, "inspect")?.speaker ?? "")?.person.portrait).toBe(
    "contacts/much-obliged/gallery.jpg",
  );
});
it("keeps the gloves and long speeches across saves, and never grants the sword for a purchase", () => {
  const g = start();
  g.gender = "woman";
  at(g, "Forty Kings");
  expect(talkFor(g, "ashore")?.speech.lines.join(" ")).toContain("She *accepts!*");
  finishTalk(g, "ashore", null);
  expect(talkFor(g, "ashore")?.kind).not.toBe("first");
  expect(card(g).card.choices.map((a) => a.says)).not.toContain("Show the resume");
  const bought = load(g);
  takeIsland(bought, card(bought).island, "agreement");
  expect(facts(load(bought))?.sword).toBeUndefined();
  const nul = at(g, "Nul");
  expect(g.seas.Kopekiya?.facts[`visit${nul}`]).toBe(true);
  at(g, "Forty Kings");
  answer(g);
  g.tick += ticksIn(4);
  passClaims(g);
  expect(g.seas.Kopekiya?.facts.resume).toBe(true);
  expect(card(g).card.choices[0]?.says).toBe("Show the resume");
  answer(g);
  expect(facts(load(g))?.sword).toBe(true);
});
it("settles the eight problems, sends out Ermengard, and only then offers the joust", () => {
  const g = start();
  g.gender = "woman";
  g.seas.Kopekiya = { ...blankSea(), facts: { offered: true, told: true, resume: true } };
  for (const place of [
    "Tilt",
    "Swoon",
    "Lists",
    "Margin",
    "Forty Kings",
    "Blot",
    "Favour",
    "Arrears",
  ]) {
    expect(g.claims.conflicts).toEqual([]);
    const id = at(g, place);
    if (place === "Lists") expect(card(g).card.choices[0]?.says).toContain("God Empress!");
    if (place === "Margin") {
      expect(card(g).card.turns?.length).toBeGreaterThan(1);
      obey(g, { type: "conversation", scene: "read", choice: 1 });
      expect(load(g).memory.read?.turn).toBe(1);
    }
    answer(g);
    expect(load(g).holdings.some((h) => h.island === id)).toBe(true);
    if (place === "Margin")
      expect(contactOn(g, id)).toMatchObject({
        name: "The snail",
        portrait: "contacts/much-obliged/snail.jpg",
      });
  }
  expect(g.captains.find((c) => c.name === "Ermengard")?.order).toEqual({ kind: "escort" });
  expect(hiredCount(g)).toBe(0);
  expect(g.claims.conflicts).toHaveLength(1);
  const id = at(g, castle);
  expect(card(g).button?.says).toBe("THROW THE SNAIL");
  answer(g, card(g).card.choices.length - 1);
  expect(load(g).seas[name]?.pressed).toBe(true);
  expect(card(g).button).toBeUndefined();
  expect(g.holdings.some((h) => h.island === id)).toBe(false);
});
function win() {
  let g = start();
  g.ship.kind = "leviathan";
  for (const i of g.world.islands)
    if (i.region === g.region && i.name !== castle) takeIsland(g, i.id, "force");
  const id = at(g, castle);
  for (let n = 0; n < 30 && !facts(g)?.defeated; n++) {
    answer(g);
    g = load(g);
  }
  expect(facts(g)?.defeated).toBe(true);
  expect(g.holdings.filter((h) => h.island === id)).toHaveLength(1);
  expect(perksOf(g)).toEqual([]);
  return g;
}
it.each([
  ["Let the snail have him", "snail"],
  ["Take the curse off him", "coat"],
])("shows the outcome on the reply to %s", (label, file) => {
  const g = win();
  const { island, step, card: offer } = card(g);
  const choice = offer.choices.findIndex((a) => a.says === label);
  expect(choice).toBeGreaterThanOrEqual(0);
  obey(g, { type: "respond", island, step, choice });
  expect(g.claims.reply).toMatchObject({ island, step, choice });
  expect(card(g).card.choices[choice]).toMatchObject({
    after: expect.any(String),
    picture: {
      path: `outcomes/much-obliged/${file}.jpg`,
      description: expect.stringMatching(/\S/),
    },
  });
});
it("holds the castle before the choice, then promotes the line only once", () => {
  const g = win();
  answer(g);
  expect(perksOf(load(g)).map((p) => p.name)).toEqual(["Next in Line"]);
  expect(contactOn(g, at(g, castle))).toMatchObject({
    name: "Fanshaw",
    portrait: "contacts/much-obliged/fanshaw-card.jpg",
  });
  expect(g.holdings).toHaveLength(9);
});
it("revives aboard with cargo, pays interest, warns, and finally washes up without either perk", () => {
  const g = win();
  answer(g, 1);
  expect(perksOf(g).map((p) => p.name)).toEqual(["Long Live Me"]);
  expect(contactOn(g, at(g, castle))?.portrait).toBe("contacts/much-obliged/old-man.jpg");
  const ship = g.ship;
  ship.hull = 0;
  loseShip(g, "sunk");
  expect(g.ship).toBe(ship);
  expect(g.ship.hull).toBeGreaterThan(0);
  const before = g.coin;
  g.tick += ticksIn(366);
  const events = passClaims(g);
  expect(g.coin).toBeGreaterThan(before);
  expect(events.some((e) => e.type === "claim-log" && e.text.includes("shoes"))).toBe(true);
  expect(g.ship).toBe(ship);
  g.tick += ticksIn(2);
  passClaims(g);
  expect(g.ship).not.toBe(ship);
  expect(perksOf(load(g))).toEqual([]);
  expect(g.holdings).toHaveLength(9);
});
it("sends the Company a loss only when the cursed ship actually goes over the rim", () => {
  const g = win();
  answer(g, 1);
  const company = blankSea();
  company.facts.end = "found";
  g.seas["Finders Keepers"] = company;
  const ship = g.ship;
  ship.hull = 0;
  ship.hold.salvage = 0;
  loseShip(g, "sunk");
  expect(g.ship).toBe(ship);
  expect(company.facts.returnAt).toBeUndefined();
  expect(g.seas["The Place It Breathes Out"]?.facts.rock).toBeUndefined();
  loseShip(g, "lost-over-rim");
  expect(g.ship).not.toBe(ship);
  expect(company.facts.returnAt).toBeGreaterThan(g.tick);
  expect(company.facts["return:salvage"]).toBeGreaterThan(0);
  expect(company.facts["return:salvage"]).toBe(2);
  expect(g.seas["The Place It Breathes Out"]?.facts.edge).toBe(1);
  expect(cursed(g)).toBe(true);
});
it("only a settled Blot starts repeatable seeded paintings", () => {
  const run = (settle: boolean) => {
    const g = start();
    const id = at(g, "Blot");
    if (settle) answer(g);
    else takeIsland(g, id, "agreement");
    g.tick += ticksIn(5);
    step(g, []);
    return Object.entries(facts(load(g)) ?? {}).filter(([k]) => k.startsWith("art:"));
  };
  const art = run(true);
  expect(art.length).toBeGreaterThan(0);
  expect(run(true)).toEqual(art);
  expect(run(false)).toEqual([]);
});

it("thins the fleet by any route, most for the bill, and offers a way past a chain", () => {
  const g = start();
  const initial = fleet(g);
  const i = at(g, "Blot");
  takeIsland(g, i, "force");
  expect(fleet(g)).toBe(initial - 1);
  at(g, "Arrears");
  answer(g);
  expect(fleet(g)).toBe(initial - 2 - rules.arrears);
  const sea = g.world.regions[g.region];
  if (!sea) throw Error(name);
  Object.assign(g.ship, { x: sea.x + rules.chainRadius[0], y: sea.y, anchored: false, sail: 1 });
  sail(g);
  expect(passage(g)?.lines[0]).toContain("HALT");
  const cash = g.coin;
  answerHail(g, 0);
  expect(g.coin).toBe(cash - rules.toll);
  expect(passage(g)).toBeUndefined();
});
it("raises pay and sends help on only the first ending", () => {
  const g = win();
  const holding = g.holdings[0];
  if (!holding) throw Error(name);
  const defence = defenceOf(g, holding);
  answer(g);
  expect(wageRate(g)).toBeGreaterThan(1);
  expect(defenceOf(g, holding)).toBeGreaterThan(defence);
  expect(cursed(g)).toBe(false);
});

it("keeps the nobles on the chart until the win, protects claims, and credits old holdings", () => {
  const g = start();
  const id = at(g, "Tilt");
  expect(isFree(g, id)).toBe(false);
  const region = g.world.regions[g.region];
  if (!region) throw Error(name);
  const host = g.world.islands.find((i) => i.name === castle);
  if (!host) throw Error(castle);
  g.world.islands = g.world.islands.filter((i) => i !== host);
  region.name = "Sea of Adequate Tranquility";
  delete g.seas[name];
  takeIsland(g, id, "agreement");
  const opened = load(g);
  expect(opened.seas[name]?.bought).toContain(id);
  expect(opened.world.islands.find((i) => i.name === castle)?.id).toBe(host.id);
  expect(load(opened).world.islands.filter((i) => i.name === castle)).toHaveLength(1);
});
it("fits a level-gated lance and strikes only bow first, with the sword helping only our boarders", () => {
  const game = start();
  at(game, "Lists");
  const buy = { type: "sea-buy", item: "lance" } as const;
  expect(obey(game, buy)).toContainEqual({ type: "refused", why: "level" });
  game.xp = xpFor(rules.level);
  obey(game, buy);
  const g = meetAtSea();
  g.called = game.called;
  g.seas[name] = load(game).seas[name] ?? blankSea();
  setBattle(g, { at: hex(0, 0), facing: 0 }, { at: hex(2, 0), facing: 3 });
  const target = g.boats[0];
  if (!target) throw Error("ship");
  const old = target.ship.hull;
  fight(g, { do: "sail", path: ["ahead"] });
  expect(target.ship.hull).toBe(old - rules.ram);
  const ours = boardOdds(g, 0, 1),
    theirs = boardOdds(g, 1, 0);
  g.seas[name].facts.sword = true;
  expect(boardOdds(g, 0, 1)).toBeGreaterThan(Number(ours));
  const sword = boardOdds(g, 0, 1);
  g.seas["Up to the Hilt"] = { ...blankSea(), facts: { swords: 1 } };
  expect(boardOdds(g, 0, 1)).toBeGreaterThan(Number(sword));
  expect(boardOdds(g, 1, 0)).toBe(theirs);
});
it("keeps the curse when the player goes over the edge", () => {
  const g = win();
  answer(g, 1);
  const ship = g.ship;
  Object.assign(ship, { x: DISC.radius + 10, y: 0, anchored: false });
  step(g, []);
  expect(g.ship).not.toBe(ship);
  expect(cursed(load(g))).toBe(true);
  expect(facts(g)?.edge).toBe(true);
});
it("never paints under the camera and only erases after someone has seen it and left", () => {
  const g = start();
  at(g, "Blot");
  answer(g);
  g.tick += ticksIn(2);
  marginalia(g, { x: 0, y: 0, halfWidth: DISC.radius, halfHeight: DISC.radius });
  expect(Object.keys(facts(g) ?? {}).some((k) => k.startsWith("art:"))).toBe(false);
  g.tick += ticksIn(2);
  marginalia(g);
  const island = g.world.islands.find((i) => mural(g, i.id));
  if (!island) throw Error("wall");
  const old = mural(g, island.id);
  g.tick += ticksIn(10);
  marginalia(g);
  expect(mural(g, island.id)).toEqual(old);
  anchorBy(g, island);
  g.tick += ticksIn(2);
  marginalia(g);
  at(g, "Blot");
  g.tick += ticksIn(3);
  marginalia(g, { x: island.x, y: island.y, halfWidth: 100, halfHeight: 100 });
  expect(mural(g, island.id)).toEqual(old);
  g.tick += ticksIn(3);
  marginalia(g);
  expect(mural(g, island.id)).toBeUndefined();
});
it("announces an inheritance before claiming a weak shore, never a player's claim", () => {
  const g = start();
  const id = at(g, "Tilt");
  takeIsland(g, id, "agreement");
  const target = g.world.islands.find(
    (i) =>
      g.world.regions[i.region]?.ring === "rim" &&
      g.world.regions[i.region]?.difficulty === 2 &&
      isFree(g, i.id),
  );
  if (!target) throw Error("No weak island");
  const domain = g.domains.find((d) => !g.powers.some((p) => p.seat === d.island));
  if (!domain) throw Error("No domain");
  domain.strength = 0.01;
  g.tick += ticksIn(rules.inheritDays);
  expect(passClaims(g)).toContainEqual(
    expect.objectContaining({ type: "claim-log", text: expect.stringContaining("herald") }),
  );
  expect(g.domains).toContain(domain);
  g.tick += ticksIn(rules.noticeDays);
  passClaims(g);
  expect(g.domains).not.toContain(domain);
  expect(isFree(g, domain.island)).toBe(false);
  expect(load(g).holdings.some((h) => h.island === id)).toBe(true);
});
it("leaves generated names alone even on a planet named like a save slot", () => {
  for (const seed of ["planet#2:xyz", "random play"]) {
    const game = newGame(seed);
    expect(parseSave(writeSave(game)).world.regions).toEqual(game.world.regions);
  }
});
it("leaves a safe channel round High Dudgeon", () => {
  const { world } = start();
  const host = world.islands.find((i) => i.name === castle);
  if (!host) throw Error(castle);
  expect(
    barToRock({ ...world, islands: world.islands.filter((i) => i !== host) }, host),
  ).toBeNull();
});
it("rejects a counterfeit castle and invalid art in saves", () => {
  const g = start();
  at(g, "Blot");
  answer(g);
  const f = facts(g);
  if (!f) throw Error(name);
  f.defeated = true;
  expect(() => load(g)).toThrow(/seas/);
  delete f.defeated;
  f["art:9"] = 100;
  expect(() => load(g)).toThrow(/seas/);
});
it("shows a fresh snail only along a recent track and dries it in place", () => {
  const g = start();
  at(g, "Blot");
  answer(g);
  const f = facts(g);
  if (!f) throw Error(name);
  f.end = "curse";
  for (const region of g.world.regions) {
    f[`trail:${region.id}`] = g.tick;
    f[`heading:${region.id}`] = 0;
  }
  g.tick += ticksIn(rules.artDays);
  marginalia(g);
  const place = g.world.islands.find((i) => f[`wet:${i.id}`] !== undefined);
  if (!place) throw Error("no wet snail");
  expect(mural(g, place.id)).toContain("Still wet.");
  expect(f[`wet:${place.id}`]).toBe(0);
  g.tick += ticksIn(rules.wetDays);
  marginalia(g);
  expect(mural(g, place.id)).toContain("snail");
  expect(mural(g, place.id)).not.toContain("Still wet.");
});
it("counts the snail's clue on the accident, and remembers who heard the castle run", () => {
  const g = start();
  at(g, "Swoon");
  at(g, "Lists");
  at(g, "Margin");
  expect(answer(g)).toContainEqual({
    type: "claim-log",
    text: "The High Lords are a remarkable family for chins.",
  });
  const m = g.seas[name];
  if (!m) throw Error(name);
  m.arrived = true;
  m.pressed = true;
  m.seen = true;
  expect(talkFor(g, "ashore")?.speech.lines.join(" ")).toContain("Twice");
  finishTalk(g, "ashore", null);
  expect(talkFor(load(g), "ashore")).toBeUndefined();
});
it("reports the raised daily rates to crews and captains, and pays them", () => {
  const g = start();
  at(g, "Swoon");
  answer(g);
  const captain = g.captains[0];
  if (!captain) throw Error("Missing escort");
  g.people.push({ name: "Bo", role: "cook", trait: "tidy", owed: 0 });
  const before = crewReport(g).wages;
  const bill = payroll(g);
  const wage = captainReport(g, captain).wage;
  const f = facts(g);
  if (!f) throw Error(name);
  f.end = "line";
  expect(crewReport(g).people[0]?.job).toContain("Senior");
  expect(captainReport(g, captain).name).toContain("Senior Captain");
  expect(crewReport(g).wages).toBeCloseTo(before * rules.raise);
  expect(payroll(g)).toBeCloseTo(bill * rules.raise);
  expect(captainReport(g, captain).wage).not.toBe(wage);
  g.coin = 0;
  g.tick += ticksIn(1);
  passPeople(g, 1);
  passCaptains(g, 1);
  expect(captain.owed).toBeCloseTo(payroll(g));
  expect(g.people[0]?.owed).toBeCloseTo(crewReport(g).wages);
});
it("sends no herald before the first glove has been thrown", () => {
  const met = (arrived: boolean) => {
    const g = start();
    g.seas[name] = { ...blankSea(), arrived };
    const sea = g.world.regions[g.region];
    if (!sea) throw Error(name);
    Object.assign(g.ship, { x: sea.x + rules.patrolRadius, y: sea.y, anchored: false });
    for (let n = 0; n < 40 && !passage(g); n++) {
      g.tick += ticksIn(rules.patrolDays);
      sail(g);
    }
    return passage(g) !== undefined;
  };
  expect(met(true)).toBe(true);
  expect(met(false)).toBe(false);
});
it("leaves sunk ships out of the next joust, even after reopening", () => {
  const g = start();
  g.ship.kind = "frigate";
  g.ship.hands = mostHands(g.ship);
  for (const i of g.world.islands)
    if (i.region === g.region && i.name !== castle) takeIsland(g, i.id, "force");
  at(g, castle);
  const before = fleet(g);
  g.rng.s = 1;
  for (let n = 0; n < 3; n++) answer(g);
  const again = load(g);
  expect(facts(again)?.lost).toBe(true);
  expect(fleet(again)).toBe(before - 1);
  expect(card(again).card.choices[0]?.says).toBe("Pass 1 of 3");
});
it("doesn't credit a player for rites still under discussion", () => {
  const g = start();
  at(g, "Forty Kings");
  g.seas.Kopekiya = { ...blankSea(), facts: { resume: true, told: true, offered: true } };
  g.claims.rites = "offer";
  expect(card(g).card.turns?.join(" ")).not.toContain("Retained all existing staff.");
});
it("charges by Ur-Gamesh's ending, drops the chain for papers and sends another ship for Tengis", () => {
  const g = start();
  at(g, "Arrears");
  const land = g.world.islands.find((i) => i.name === "Gamesh");
  const sea = g.world.regions[g.region];
  if (!land || !sea) throw Error(name);
  Object.assign(g.ship, { x: sea.x + rules.chainRadius[0], y: sea.y, anchored: false });
  for (const [result, price] of [
    ["kept", rules.toll / 2],
    ["burned", rules.toll * 2],
  ] as const) {
    g.claims.conflicts = [{ island: land.id, result }];
    sail(g);
    const before = g.coin;
    answerHail(g, 0);
    expect(g.coin).toBe(before - price);
    g.ship.x = sea.x;
    sail(g);
    g.ship.x += rules.chainRadius[0];
  }
  g.seas.Kopekiya = { ...blankSea(), facts: { organized: true } };
  expect(sail(g)).toContainEqual({
    type: "claim-log",
    text: "They know who you are. The chain drops.",
  });
  expect(passage(g)).toBeUndefined();
  const ships = fleet(g);
  g.seas.Tena = { ...blankSea(), facts: { ending: "mandate" } };
  expect(fleet(g)).toBe(ships + 1);
});

it("keeps a wall's caption open across a save, without sending Fig home", () => {
  const g = start();
  g.memory.introduced = true;
  at(g, "Blot");
  finishTalk(g, "ashore", null);
  answer(g);
  const id = at(g, "Arrears");
  const f = facts(g);
  if (!f) throw Error(name);
  f[`wall:${g.region}`] = id;
  f[`art:${id}`] = 0;
  obey(g, { type: "conversation", scene: "inspect" });
  const copy = load(g);
  expect(copy.memory.active?.scene).toBe("inspect");
  expect(talkFor(copy, "inspect")?.speech.lines).toEqual(["The snail, jousting. It is winning."]);
});

it("reports getting back up instead of washing ashore in the curse", () => {
  const g = start();
  const s = new Session(g);
  g.seas[name] = { ...blankSea(), facts: { end: "curse" } };
  g.ship.hull = 0;
  s.frame(100);
  expect(s.notices.map((n) => n.text)).toContain("You get up where you fell.");
});
it("counts a story's fall over the rim without moving the ship off the chart first", () => {
  const g = win();
  answer(g, 1);
  const ship = g.ship;
  loseShip(g, "lost-over-rim");
  expect(g.ship).not.toBe(ship);
  expect(cursed(load(g))).toBe(true);
  expect(facts(g)?.edge).toBe(true);
});

it("refuses a brig at the joust", () => {
  const g = start();
  g.ship.kind = "brig";
  for (const i of g.world.islands)
    if (i.region === g.region && i.name !== castle) takeIsland(g, i.id, "agreement");
  at(g, castle);
  expect(card(g).card.choices.map((a) => a.says)).not.toContain("Pass 1 of 3");
});
it("doesn't accept an unfinished application at Forty Kings", () => {
  const g = start();
  at(g, "Forty Kings");
  g.seas.Kopekiya = { ...blankSea(), facts: { offered: true } };
  expect(card(g).card.choices.map((a) => a.says)).not.toContain("Show the resume");
});
it("gives the player the promised year before the snail moves", () => {
  const g = win();
  answer(g, 1);
  const start = [facts(g)?.x, facts(g)?.y];
  at(g, "Margin");
  g.tick += ticksIn(rules.year - 1);
  passClaims(g);
  expect([facts(g)?.x, facts(g)?.y]).toEqual(start);
});
it("waits for the head start to end before sending travel news", () => {
  const g = win();
  answer(g, 1);
  g.tick += ticksIn(rules.letterDays);
  expect(JSON.stringify(passClaims(g))).not.toContain("Just passed Greenwood");
});
it("never paints wet snails on an old trail", () => {
  const g = start();
  at(g, "Blot");
  answer(g);
  const f = facts(g);
  if (!f) throw Error(name);
  f.end = "curse";
  for (const region of g.world.regions) {
    f[`trail:${region.id}`] = g.tick;
    f[`heading:${region.id}`] = 0;
  }
  g.tick += ticksIn(rules.wetDays + rules.artDays);
  marginalia(g);
  expect(Object.keys(f).some((k) => k.startsWith("art:"))).toBe(true);
  expect(Object.keys(f).some((k) => k.startsWith("wet:"))).toBe(false);
});
it("shows Ermengard when the crew can call for The Distress again", () => {
  const g = start();
  at(g, "Swoon");
  answer(g);
  g.captains = g.captains.filter((c) => c.id !== facts(g)?.distress);
  expect(card(g).card.speaker?.portrait).toBe("contacts/much-obliged/ermengard.jpg");
});
it("doesn't replace The Distress while she is laid up", () => {
  const g = start();
  at(g, "Swoon");
  answer(g);
  const c = g.captains.find((c) => c.id === facts(g)?.distress);
  if (!c) throw Error("Ermengard");
  g.holdings.find((h) => h.island === c.island)?.buildings.push("harbour");
  expect(obey(g, { type: "pay-off", id: c.id })[0]?.type).toBe("captain-gone");
  const copy = load(g);
  expect(claimCards(copy).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(
    "Call for The Distress",
  );
  expect([...copy.laidUp, ...copy.captains].filter((s) => s.called === c.called)).toHaveLength(1);
});
it("loses the bowsprit lance when the flagship sinks", () => {
  const g = start();
  at(g, "Lists");
  g.xp = xpFor(rules.level);
  expect(obey(g, { type: "sea-buy", item: "lance" })[0]?.type).toBe("claim-log");
  loseShip(g, "sunk");
  g.boats = meetAtSea().boats;
  setBattle(g, { at: hex(0, 0), facing: 0 }, { at: hex(2, 0), facing: 3 });
  const target = g.boats[0]?.ship;
  if (!target) throw Error("target");
  const before = target.hull;
  fight(g, { do: "sail", path: ["ahead"] });
  expect(target.hull).toBe(before);
});
it("lets a funeral through the toll chain", () => {
  const g = start();
  at(g, "Crape");
  obey(g, { type: "sea-buy", item: "black-sails" });
  expect(g.seas["Not Amused"]?.facts.raised).toBe(g.called);
  at(g, "Lists");
  const sea = g.world.regions[g.region];
  if (!sea) throw Error(name);
  Object.assign(g.ship, { anchored: false, x: sea.x + rules.chainRadius[0], y: sea.y, sail: 1 });
  expect.soft(sail(g)).toContainEqual({
    type: "claim-log",
    text: "They see your black sails, and take their hats off.",
  });
  expect(passage(g)).toBeUndefined();
});

it("keeps an old lance on the ship that brought it into port", () => {
  const g = start();
  at(g, "Lists");
  g.xp = xpFor(rules.level);
  const f = facts(g);
  if (!f) throw Error(name);
  f.lance = true;
  const saved = load(g);
  const buy = { type: "sea-buy", item: "lance" } as const;
  expect(obey(saved, buy)).toEqual([{ type: "refused", why: "fitted" }]);
  saved.called = "Spare";
  expect(obey(saved, buy)[0]?.type).toBe("claim-log");
});

it.each([0, 1])("puts the chin on Lucky's wall after castle choice %i", (choice) => {
  const g = win();
  expect(wall(g).join(" ")).not.toContain("CHIN");
  answer(g, choice);
  const h = load(g);
  at(h, "Alibi");
  expect(wall(h)).toContain(
    "LORD'S CHIN IN QUESTION · You take any crime you like, Dock, and you follow it up, and up. Sooner or later you come to a chin.",
  );
});

function chooseLine(g: Game, label: string) {
  const c = claimCards(g).find((c) => c.card.choices.some((a) => a.says === label));
  if (!c)
    throw Error(
      `${label} missing: ${claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))}`,
    );
  const cmd = {
    type: "respond",
    island: c.island,
    step: c.step,
    choice: c.card.choices.findIndex((a) => a.says === label),
  } as const;
  const events = obey(g, cmd);
  if (g.claims.reply) events.push(...obey(g, cmd));
  expect(events.some((e) => e.type === "refused")).toBe(false);
  return events;
}
function surround(g: Game, host: string) {
  const id = at(g, host);
  const out = g.world.islands.filter((i) => i.region === g.region && i.id !== id);
  for (const i of out) takeIsland(g, i.id, "agreement");
  return out;
}
const knights = expect.objectContaining({ text: expect.stringContaining("knights") });
it.each(["Observation", "Datum", "Going Concern"])("brings Next in Line late to %s", (host) => {
  const start = win();
  answer(start);
  const g = load(start);
  const shores = surround(g, host);
  if (host === "Observation") {
    chooseLine(g, "Get everybody out");
    for (const i of shores) {
      at(g, i.name);
      chooseLine(g, "Take them aboard");
    }
    g.tick += ticksIn(0.1);
    expect(passClaims(g)).toContainEqual(
      expect.objectContaining({ text: expect.stringContaining("fall asleep") }),
    );
  } else if (host === "Datum") {
    chooseLine(g, "Show the flag");
    const sea = g.world.regions[g.region];
    if (!sea) throw Error("missing sea");
    Object.assign(g.ship, { anchored: false, x: sea.x + 400, y: sea.y + 400 });
    expect(passClaims(g)).toContainEqual(
      expect.objectContaining({ text: expect.stringContaining("run aground") }),
    );
  } else {
    expect(chooseLine(g, "Run")).not.toContainEqual(knights);
    expect(chooseLine(g, "Outrun the escort")).toContainEqual(knights);
  }
});
it("leaves the raiders puzzled about their accounts under Long Live Me", () => {
  const start = win();
  answer(start, 1);
  const g = load(start);
  surround(g, "Going Concern");
  chooseLine(g, "Run");
  expect(card(g).card.text).toContain("you get up again when you're sunk");
});
it("loses even the cursed flagship when the Ride goes over the edge", () => {
  const start = win();
  answer(start, 1);
  const g = load(start);
  surround(g, "Slurp");
  const ship = g.ship;
  for (let n = 0; n < 10 && g.ship === ship; n++) answer(g);
  expect(g.ship).not.toBe(ship);
});
it.each(["list", "card"])("answers the snail after the %s", (mode) => {
  const g = start();
  at(g, "Checkout");
  chooseLine(g, "Tell him he's dead");
  takeIsland(g, at(g, "Curfew"), "agreement");
  finishTalk(g, "visit", 1);
  at(g, "Glare");
  chooseLine(g, "Sit down");
  chooseLine(g, "The dead guest");
  chooseLine(g, "Finish the list");
  if (mode === "list") {
    chooseLine(g, "Give them the list");
    chooseLine(g, "Send the list");
  } else {
    chooseLine(g, "Make everybody a member");
    chooseLine(g, "A wrap");
  }
  const h = load(g);
  surround(h, castle);
  for (let n = 0; n < 30 && !facts(h)?.defeated; n++) answer(h);
  expect(facts(h)?.defeated).toBe(true);
  if (mode === "list") {
    const k = load(h);
    answer(k, 0);
    expect(talkFor(k, "aboard")?.speech.lines.join(" ")).toContain("liked to be asked");
  }
  answer(h, 1);
  if (mode === "card") {
    expect(talkFor(h, "aboard")?.speech.lines.join(" ")).toContain("card already covers it");
  } else {
    const v = load(h);
    at(v, "Motive");
    obey(v, { type: "anchor", down: false });
    const f = facts(v);
    if (!f) throw Error(name);
    f.warning = v.tick + ticksIn(1);
    expect(passClaims(v).some((e) => e.type === "battle-joined")).toBe(false);
    delete f.warning;
    expect(passClaims(v)).toContainEqual(expect.objectContaining({ type: "battle-joined" }));
    expect(load(v).boats.some((b) => b.name === "The Callers")).toBe(true);
  }
});
