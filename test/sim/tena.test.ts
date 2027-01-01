import { expect, it } from "vitest";
import { captainsAllowed } from "../../src/app/captains";
import { contactOn } from "../../src/app/contact";
import { gaugeOf, helmWords } from "../../src/app/drives";
import { testSeas } from "../../src/app/testing";
import { greetingFor } from "../../src/content/reception";
import { boardOdds } from "../../src/sim/battle";
import { captainBill } from "../../src/sim/captains";
import { noGoods } from "../../src/sim/cargo";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { watersOf } from "../../src/sim/depths";
import { passDrive } from "../../src/sim/drives";
import { chooseAct } from "../../src/sim/foe";
import { embark, type Game, obey } from "../../src/sim/game";
import { handlingOf } from "../../src/sim/handling";
import { holdingOn, takeIsland, waysOnto } from "../../src/sim/holdings";
import { demandOdds } from "../../src/sim/meeting";
import { barToRefit } from "../../src/sim/refits";
import { mealsFor } from "../../src/sim/routes";
import { parseSave, writeSave } from "../../src/sim/save";
import { forcesOn } from "../../src/sim/stability";
import { ticksIn } from "../../src/sim/state";
import { tollOf } from "../../src/sim/storm";
import { startInSea } from "../../src/sim/testing";
import { atLanding, conversation } from "../../src/sim/ur-people";
import { fitness } from "../../src/sim/waterway";
import { addBoat, joinBattle, meet } from "../helpers/fight";
import { anchorBy } from "../helpers/game";

const names = ["Ordan", "Dzuun", "Khevt", "Tolgai", "Suun", "Boroo", "Zurag", "Uulen", "Gants"];
function begin() {
  const g = embark("felt", "sail", true);
  const r = g.world.regions.find((r) => r.ring === "rim" && r.difficulty === 1 && r.x < 0);
  if (!r) throw Error("missing sea");
  startInSea(g, r.id);
  g.memory.introduced = true;
  return g;
}
function shore(g: Game, name: string) {
  const island = g.world.islands.find((i) => i.name === name);
  if (!island) throw Error(name);
  anchorBy(g, island);
  g.region = island.region;
  return island.id;
}
const save = (g: Game) => parseSave(writeSave(g), g.testing);
it("starts a test game one sea widdershins with all nine contacts", () => {
  const g = begin();
  expect([
    g.world.regions[g.region]?.name,
    ...g.world.islands.filter((i) => i.region === g.region).map((i) => i.name),
  ]).toEqual(["Tena", ...names]);
  const portraits = [
    "ogdo",
    "saruul",
    "munkha",
    "nomi",
    "chimeg",
    "batu",
    "enkhe",
    "tuya",
    "sarnai",
  ];
  for (const [index, name] of names.entries()) {
    const id = shore(g, name);
    const person = contactOn(g, id);
    expect(person?.portrait).toBe(`contacts/tena/${portraits[index]}.jpg`);
    expect(person?.description).toContain(person?.name);
    expect(atLanding(g)).toBe("ashore");
  }
  expect(obey(g, { type: "conversation", scene: "ashore" })).toEqual([]);
  expect(conversation(save(g))?.text).toContain("Kind of inconvenient");
  obey(g, { type: "conversation", scene: "next" });
  shore(g, "Khevt");
  expect(atLanding(save(g))).toBeNull();
});

function answer(g: Game, name: string, which: number | string = 0) {
  const island = g.world.islands.find((i) => i.name === name)?.id;
  const c = claimCards(g).find((c) => c.island === island);
  if (!c) throw Error(`missing ${name}`);
  const choice =
    typeof which === "number" ? which : c.card.choices.findIndex((a) => a.says === which);
  const cmd = { type: "respond", island: c.island, step: c.step, choice } as const;
  const events = obey(g, cmd);
  expect(events[0]?.type).not.toBe("refused");
  if (!g.claims.reply) return events;
  expect(save(g).claims.reply).toEqual(g.claims.reply);
  return obey(g, cmd);
}
it("offers treadmill paddles only at Boroo and burns provisions only when the horses work", () => {
  const g = begin();
  const cmd = { type: "sea-buy", drive: "horse" } as const;
  expect(barToRefit(g, "horse")).not.toBeNull();
  shore(g, "Suun");
  expect(obey(g, cmd)[0]?.type).toBe("refused");
  shore(g, "Boroo");
  g.coin = 500;
  g.ship.hold = noGoods({ provisions: 3 });
  expect(obey(g, cmd)[0]?.type).toBe("refitted");
  const { ship } = g;
  expect(save(g).ship.drive).toBe("horse");
  expect(fitness({ ...ship, kind: "skiff", gear: [] })).toBe(1);
  Object.assign(ship, { anchored: false, sail: 2 });
  passDrive(g);
  expect(ship.hold.provisions).toBe(2);
  const speed = handlingOf(g).thrust;
  ship.heading += Math.PI;
  expect(handlingOf(g).thrust).toBeCloseTo(speed);
  for (const strength of [1, 2, 3])
    expect(tollOf(ship, { strength, cloud: 1, force: 0.01 }).speed).toBe(0);
  ship.hold.provisions = ship.fire = 0;
  expect(handlingOf(g).thrust).toBeGreaterThan(0);
  expect(handlingOf(g).thrust).toBeLessThan(speed);
});
it.each([0, 1])("settles the lease and birthday both ways (%i), the shift, pose and cup", (n) => {
  const g = begin();
  for (const name of ["Khevt", "Gants", "Boroo", "Tolgai", "Suun"]) {
    const id = shore(g, name);
    answer(g, name);
    if (name === "Khevt")
      expect(claimCards(g)[0]?.card.speaker?.portrait).toBe("contacts/tena/horse.jpg");
    if (["Gants", "Khevt", "Suun"].includes(name)) answer(g, name, name === "Suun" ? 0 : n);
    expect(holdingOn(save(g), id)).toBeTruthy();
  }
  expect(contactOn(g, shore(g, "Tolgai"))?.opening).toContain("nostrils");
});
it("requires a clockwise lap and a voyage away from Uulen", () => {
  const g = begin();
  for (const name of ["Dzuun", "Uulen"]) {
    const id = shore(g, name);
    const i = g.world.islands.find((i) => i.id === id);
    if (!i) throw Error(name);
    answer(g, name);
    expect(holdingOn(g, id)).toBeFalsy();
    expect(claimCards(g).some((c) => c.island === id)).toBe(false);
    g.ship.anchored = false;
    for (let n = 0; n <= 42; n++) {
      const angle = (Math.PI * n) / 20;
      Object.assign(g.ship, {
        x: i.x + Math.cos(angle) * (i.reach + 180),
        y: i.y + Math.sin(angle) * (i.reach + 180),
      });
      g.tick += ticksIn(1 / 200);
      passClaims(g);
    }
    shore(g, name);
    answer(g, name);
    expect(holdingOn(save(g), id)).toBeTruthy();
  }
});
it("puts the monster aboard when asked, wakes it in a crossing and returns it for a map", () => {
  const g = begin();
  const id = shore(g, "Zurag");
  obey(g, { type: "conversation", scene: "read", island: id });
  expect(save(g).claims.things).toContain("felt monster");
  obey(g, { type: "conversation", scene: "close" });
  const crossing = watersOf(g.world).crossings[0];
  if (!crossing) throw Error("crossing");
  g.ship.anchored = false;
  const before = g.ship.hold.provisions;
  Object.assign(g.ship, {
    x: (crossing.start.x + crossing.end.x) / 2,
    y: (crossing.start.y + crossing.end.y) / 2,
  });
  passClaims(g);
  expect(g.ship.hold.provisions).toBeLessThan(before);
  shore(g, "Zurag");
  expect(claimCards(g).some((c) => c.island === id)).toBe(false);
  g.tick += ticksIn(1);
  passClaims(g);
  answer(g, "Zurag");
  expect(save(g).claims.things).toEqual(["Enkhe's map of the hub"]);
});

it("saves Sarnai's picture and hires her only on Go on", () => {
  const g = begin();
  g.gender = "neither";
  const island = shore(g, "Gants");
  const c = claimCards(g).find((c) => c.island === island);
  if (!c) throw Error("Gants");
  const choice = c.card.choices.findIndex((a) => a.says === "Take Sarnai on");
  const cmd = { type: "respond", island, step: c.step, choice } as const;
  expect(obey(g, cmd)).toEqual([]);
  expect(g.captains).toHaveLength(0);
  const back = save(g);
  expect(back.claims.reply).toEqual({ island, step: c.step, choice });
  const pending = claimCards(back).find((c) => c.island === island)?.card.choices[choice];
  expect(pending?.after).toBeUndefined();
  expect(pending?.picture).toEqual({
    path: "outcomes/tena/sarnai.jpg",
    description: expect.stringMatching(/Sarnai/),
  });
  expect(obey(back, cmd)).toMatchObject([{ type: "captain-hired" }]);
  expect(back.captains).toMatchObject([{ name: "Sarnai" }]);
});

it("takes Sarnai only as Neither, without claiming Gants, and keeps Oyuna", () => {
  const g = begin();
  const id = shore(g, "Gants");
  g.player = "Nell";
  for (const gender of ["woman", "man"] as const) {
    g.gender = gender;
    expect(contactOn(g, id)?.line).toContain(gender === "woman" ? "hobby" : "house-trained");
    expect(claimCards(g)[0]?.card.choices.some((a) => a.says === "Take Sarnai on")).toBe(false);
  }
  g.gender = "neither";
  expect(contactOn(g, id)?.line).toContain("God Throne Nell!");
  const coin = g.coin;
  answer(g, "Gants", "Take Sarnai on");
  expect(g.coin).toBe(coin);
  expect(holdingOn(g, id)).toBeFalsy();
  expect(captainBill(g.captains)).toBeGreaterThan(0);
  g.gender = "woman";
  const copy = save(g);
  expect(copy.captains).toMatchObject([{ name: "Sarnai", ship: { drive: "horse" } }]);
  expect(contactOn(copy, id)).toMatchObject({
    name: "Oyuna",
    portrait: "contacts/tena/oyuna.jpg",
    description: expect.stringContaining("Oyuna"),
    line: expect.stringContaining("Still conquering"),
  });
  expect(greetingFor("Oyuna", "warm").tile).toBeNull();
  answer(copy, "Gants");
  expect(claimCards(copy)[0]?.card.text).toContain("Oyuna");
  answer(copy, "Gants", 1);
  expect(holdingOn(save(copy), id)).toBeTruthy();
});
it.each([true, false])("teaches two notes once with the island already claimed: %s", (claimed) => {
  const g = begin();
  const id = shore(g, "Suun");
  if (claimed) takeIsland(g, id, "force");
  answer(g, "Suun", "Learn throat singing");
  answer(g, "Suun", "Gargle");
  answer(g, "Suun", "Try again");
  answer(g, "Suun", "What is it for?");
  expect(!!holdingOn(g, id)).toBe(claimed);
  shore(g, "Arcadia");
  expect(save(g).seas.Tena?.facts.singing).toBe(true);
  expect(answer(g, "Suun", "Sing")).toContainEqual(expect.objectContaining({ type: "claim-log" }));
});
function challenge(posed: boolean) {
  const g = begin();
  const ruler = shore(g, "Ordan");
  expect(waysOnto(g, ruler)).toEqual([]);
  for (const name of names.slice(1)) {
    expect(g.claims.conflicts).toHaveLength(0);
    const id = shore(g, name);
    if (name === "Tolgai" && posed) answer(g, name);
    else takeIsland(g, id, "agreement");
  }
  expect(claimCards(g)[0]?.card.text).toContain("Bureau of Levels");
  expect(claimCards(g)[0]?.button).toBeUndefined();
  const fresh = embark("felt").ship;
  Object.assign(g.ship, {
    kind: fresh.kind,
    hands: fresh.hands,
    gear: ["muskets"],
    drive: "sail",
    hold: fresh.hold,
  });
  shore(g, "Ordan");
  answer(g, "Ordan");
  expect(g.boats.some((b) => b.ship.drive === "horse")).toBe(true);
  return save(g);
}
it.each([0, 1])(
  "fights with starting muskets, leaves a choice after the sons and settles once (%i)",
  (n) => {
    const g = challenge(!n);
    for (let i = 0; g.battle?.stage === "fight" && i < 100; i++) {
      const act = chooseAct(g, g.battle.turn);
      obey(g, { type: "battle", act });
    }
    if (g.battle?.stage === "spoils") obey(g, { type: "spoils", choose: "release", take: {} });
    const card = claimCards(g)[0];
    expect(card?.button?.says).toBe("I AM TENGIS");
    expect(card?.button?.after?.includes("sandwich")).toBe(!n);
    answer(g, "Ordan", "I AM TENGIS");
    expect(save(g).claims.conflicts[0]?.result).toBeNull();
    expect(claimCards(g)[0]?.button).toBeUndefined();
    answer(g, "Ordan", n);
    expect(save(g).claims.conflicts[0]?.result).toBe(n ? "mandate" : "conquered");
    expect(holdingOn(g, shore(g, "Ordan"))).toBeTruthy();
    for (const name of names) expect(contactOn(g, shore(g, name))?.line).toBeTruthy();
    shore(g, "Arcadia");
    g.ship.anchored = false;
    g.tick += ticksIn(10);
    passClaims(g);
    expect(claimCards(g).some((c) => c.card.text.includes("forty coins"))).toBe(true);
    answer(g, "Uulen", n);
    expect(save(g).seas.Tena?.pressed).toBe(true);
  },
);
it("takes one good, leaves the last meal and the ship alone", () => {
  const g = begin();
  g.ship.hold = noGoods({ provisions: 1, timber: 2 });
  const hull = g.ship.hull;
  g.tick = ticksIn(1);
  passClaims(g);
  expect(g.ship.hold.timber).toBe(1);
  expect(g.ship.hold.provisions).toBe(1);
  expect(g.ship.hull).toBe(hull);
});

it("offers Tena in the test menu and excludes Sarnai from the hired count", () => {
  const g = begin();
  expect(testSeas()).toContainEqual(expect.objectContaining({ id: g.region, name: "Tena" }));
  const allowance = captainsAllowed(g);
  g.gender = "neither";
  shore(g, "Gants");
  answer(g, "Gants", "Take Sarnai on");
  expect(captainsAllowed(save(g))).toBe(allowance);
});
it("losing the challenge allows a fresh attempt without handing over Ordan", () => {
  const g = challenge(false);
  const player = g.battle?.fighters[0];
  if (!player) throw Error("fight");
  player.out = "struck";
  obey(g, { type: "battle", act: { do: "brace" } });
  expect(g.battle).toBeNull();
  expect(g.losses).toBe(1);
  expect(save(g).claims.conflicts[0]?.result).toBeNull();
  shore(g, "Arcadia");
  expect(claimCards(g).some((c) => c.step === "conflict")).toBe(false);
  shore(g, "Ordan");
  answer(g, "Ordan");
  expect(g.battle?.stage).toBe("fight");
});
it("remembers the turn of Saruul’s speech", () => {
  const g = begin(),
    island = shore(g, "Dzuun");
  obey(g, { type: "conversation", scene: "read", island });
  expect(claimCards(g)[0]?.card.turns).toHaveLength(2);
  obey(g, { type: "conversation", scene: "read", choice: 1 });
  expect(save(g).memory.read).toEqual({ island, turn: 1 });
  obey(g, { type: "conversation", scene: "close" });
  expect(g.memory.read).toBeNull();
});
it.each(["conquered", "mandate"])("only applies the perks for %s", (ending) => {
  const g = begin();
  const id = shore(g, "Khevt");
  takeIsland(g, id, "agreement");
  const h = holdingOn(g, id);
  if (!h || !g.seas.Tena) throw Error("missing");
  const f = g.seas.Tena.facts;
  g.ship.kind = "skiff";
  g.ship.gear = ["muskets"];
  g.ship.hands = 3;
  const boat = addBoat(g, "pirate");
  shore(g, "Arcadia");
  meet(g, boat);
  const before = demandOdds(g);
  f.ending = ending;
  expect(demandOdds(g) > before).toBe(ending === "conquered");
  expect(forcesOn(g, h).some((w) => w.what === "resentful")).toBe(ending === "conquered");
  joinBattle(g, boat, { at: { q: 0, r: 0 } }, { at: { q: 1, r: 0 } });
  const odds = boardOdds(g, 0, 1);
  delete f.ending;
  expect(Number(odds) > Number(boardOdds(g, 0, 1))).toBe(ending === "mandate");
});

it("feeds a captain's horses as well as her crew", () => {
  const { ship } = begin();
  const feed = mealsFor(ship, 1);
  ship.drive = "horse";
  expect(mealsFor(ship, 1)).toBeGreaterThan(feed);
});
it("can let Chimeg refill the cup and try again", () => {
  const g = begin();
  const id = shore(g, "Suun");
  answer(g, "Suun");
  g.tick += ticksIn(1);
  passClaims(g);
  expect(claimCards(save(g))[0]?.step).toBe(0);
  expect(holdingOn(g, id)).toBeFalsy();
});
it("leaves Ogdo's ordinary answers after declining the temptation, including at reload", () => {
  const g = begin();
  for (const name of names.slice(1)) takeIsland(g, shore(g, name), "agreement");
  const m = g.seas.Tena;
  if (!m) throw Error("no Tena");
  m.facts.victory = true;
  const island = shore(g, "Ordan");
  obey(g, { type: "conversation", scene: "read", island });
  expect(claimCards(save(g))[0]?.button?.says).toBe("I AM TENGIS");
  obey(g, { type: "conversation", scene: "close" });
  expect(claimCards(save(g))[0]?.card.choices).toHaveLength(2);
  answer(g, "Ordan", 1);
  g.ship.anchored = false;
  g.tick += ticksIn(11);
  expect(passClaims(g)).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("grumbling") }),
  );
  expect(g.powers.find((p) => p.id === "bureau")?.view).toBeLessThan(0);
  expect(save(g).seas.Tena?.pressed).toBe(false);
});

it("says who is on the treadmill when the food runs out", () => {
  const { ship } = begin();
  ship.drive = "horse";
  ship.sail = 2;
  ship.hold.provisions = 0;
  expect(gaugeOf(ship)?.says).toContain("treadmill");
  expect(helmWords(ship)).toContain("treadmill");
});
it("lets only the sons ask for forty and never takes the money twice", () => {
  const g = embark("sons");
  for (const name of names.slice(1)) takeIsland(g, shore(g, name), "agreement");
  const m = g.seas.Tena;
  if (!m) throw Error("missing history");
  m.facts.victory = true;
  const island = shore(g, "Ordan");
  answer(g, "Ordan", "I AM TENGIS");
  const turns = claimCards(g)[0]?.card.turns ?? [];
  expect(turns.join(" ")).toContain("slippers");
  for (let choice = 0; choice < turns.length; choice++) {
    obey(g, { type: "conversation", scene: "read", island, choice });
    expect(claimCards(save(g))[0]?.button).toBeUndefined();
  }
  answer(g, "Ordan", 0);
  shore(g, "Arcadia");
  g.coin = 80;
  g.ship.anchored = false;
  g.tick += ticksIn(10);
  passClaims(g);
  const c = claimCards(g).find((c) => c.card.text.includes("forty coins"));
  if (!c) throw Error("missing sons");
  expect(c.card.speaker?.portrait).toBe("contacts/tena/sons.jpg");
  const cmd = { type: "respond", island: c.island, step: c.step, choice: 0 } as const;
  obey(g, cmd);
  expect(g.coin).toBe(80);
  const copy = parseSave(writeSave(g));
  obey(copy, cmd);
  expect(copy.coin).toBe(40);
  expect(obey(copy, cmd)[0]?.type).toBe("refused");
  copy.tick += ticksIn(10);
  passClaims(copy);
  expect(claimCards(copy).some((c) => c.card.text.includes("forty coins"))).toBe(true);
});

it.each([
  ["Declare them conquered", "conquered"],
  ["Inherit the mandate of God", "mandate"],
])("shows the picture on Ogdo's reply to %s", (says, file) => {
  const g = begin();
  for (const name of names.slice(1)) takeIsland(g, shore(g, name), "agreement");
  const m = g.seas.Tena;
  if (!m) throw Error("missing history");
  m.facts.victory = true;
  const island = shore(g, "Ordan");
  const choice = claimCards(g)[0]?.card.choices.findIndex((a) => a.says === says) ?? -1;
  const reply = { island, step: "conflict", choice } as const;
  expect(obey(g, { type: "respond", ...reply })).toEqual([]);
  expect(g.claims.reply).toEqual(reply);
  expect(claimCards(g)[0]?.card.choices[choice]).toMatchObject({
    says,
    picture: { path: `outcomes/tena/${file}.jpg` },
  });
});

it.each([0, 1])("keeps Oyuna's own greeting after settling Tena (%i)", (n) => {
  const g = begin();
  for (const name of names.slice(1)) takeIsland(g, shore(g, name), "agreement");
  const m = g.seas.Tena;
  if (!m) throw Error("missing history");
  m.facts.victory = true;
  answer(g, "Ordan", n);
  g.gender = "neither";
  const id = shore(g, "Gants");
  answer(g, "Gants", "Take Sarnai on");
  expect(contactOn(save(g), id)).toMatchObject({
    name: "Oyuna",
    line: expect.stringContaining(n ? "She'd get up on that rock" : "our own chief went off with"),
  });
});

it("stops the raids at sea after Ogdo's choice", () => {
  const g = begin();
  for (const name of names.slice(1)) takeIsland(g, shore(g, name), "agreement");
  const m = g.seas.Tena;
  if (!m) throw Error("missing Tena");
  m.facts.victory = true;
  shore(g, "Ordan");
  answer(g, "Ordan", 0);
  g.ship.anchored = false;
  g.ship.hold = noGoods({ timber: 2 });
  g.tick = ticksIn(1);
  passClaims(g);
  expect(g.ship.hold.timber).toBe(2);
});
