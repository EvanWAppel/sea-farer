import { expect, it } from "vitest";
import { contactOn } from "../../src/app/contact";
import { openingLine } from "../../src/app/talking";
import { accost, isHunter } from "../../src/sim/boats";
import { claimCards } from "../../src/sim/claiming";
import { standing } from "../../src/sim/dealings";
import { canHappen } from "../../src/sim/events";
import { mostHands } from "../../src/sim/fittings";
import { embark, type Game, obey, step } from "../../src/sim/game";
import { holdingOn, takeIsland } from "../../src/sim/holdings";
import { hireBill } from "../../src/sim/port";
import { powerOf } from "../../src/sim/powers";
import { parseSave, writeSave } from "../../src/sim/save";
import { perksOf } from "../../src/sim/sea-memory";
import { barefoot, ice, resume, visiting } from "../../src/sim/seas/kopekiya-water";
import { gather } from "../../src/sim/sites";
import { startInSea } from "../../src/sim/testing";
import { atLanding, conversation } from "../../src/sim/ur-people";
import { addBoat } from "../helpers/battle";
import { meet } from "../helpers/fight";
import { anchorBy } from "../helpers/game";

const cast = {
  Blankograd: "Odarka",
  Nakhod: "Fenya",
  Sapog: "Tolko",
  Pechat: "Grisha",
  Ochered: "Lyuda",
  Kopirka: "Osip, Osip and Osip",
  Kotel: "Marfa",
  Slukh: "Yegor",
  Nul: "Zoya",
};
it("starts two seas widdershins, with nine hosts and somewhere to fish", () => {
  const g = embark("snow", "sail", true);
  const id = g.region + 10;
  startInSea(g, id);
  const here = g.world.islands.filter((i) => i.region === id);
  expect([g.world.regions[g.region]?.name, ...here.map((i) => i.name).sort()]).toEqual([
    "Kopekiya",
    ...Object.keys(cast).sort(),
  ]);
  expect(g.world.regions[id]?.difficulty).toBe(2);
  expect(g.world.sites.some((s) => s.kind === "fish" && s.region === id)).toBe(true);
  for (const i of here) {
    const name = cast[i.name as keyof typeof cast];
    const file = name === "Osip, Osip and Osip" ? "osips" : name.toLowerCase();
    expect(contactOn(g, i.id)).toMatchObject({
      name,
      portrait: `contacts/kopekiya/${file}.jpg`,
      description: expect.stringContaining(name),
    });
    g.claims.forced.push(i.id);
    expect(contactOn(g, i.id)).toMatchObject({ hurt: `contacts/kopekiya/${file}-hurt.jpg` });
  }
});

const save = (g: Game) => parseSave(writeSave(g));
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  anchorBy(g, i);
  g.region = i.region;
  return i.id;
}
function arrive(name = "Blankograd") {
  const g = embark("stamp");
  land(g, name);
  expect(atLanding(g)).toBe("ashore");
  obey(g, { type: "conversation", scene: "ashore" });
  expect(conversation(save(g))).toMatchObject({
    speaker: "Fenya",
    text: expect.stringContaining("Monday"),
  });
  obey(g, { type: "conversation", scene: "next" });
  expect(atLanding(g)).toBeNull();
  return g;
}
function find(g: Game, says: string) {
  return claimCards(g).find((c) => c.card.choices.some((a) => a.says === says));
}
function answer(g: Game, says: string) {
  const card = find(g, says);
  if (!card) throw Error(says);
  const { island, step } = card;
  const choice = card.card.choices.findIndex((a) => a.says === says);
  const cmd = { type: "respond", island, step, choice } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(save(g).claims.reply).toMatchObject({ island, step, choice });
    events = obey(g, cmd);
  }
  expect(events[0]?.type).not.toBe("refused");
  return events;
}
function fish(g: Game) {
  const site = g.world.sites.find((s) => s.region === g.region && s.kind === "fish");
  if (!site) throw Error("no fishing");
  Object.assign(g.ship, { x: site.x, y: site.y });
  return gather(g, { site: site.id, progress: 1 }, 1);
}
it.each(Object.keys(cast))("Fenya finds the first landing at %s", (name) => {
  arrive(name);
});
it.each([null, "force", "agreement"] as const)(
  "only local catches after landing count, even with Nakhod taken by %s",
  (how) => {
    const before = embark("stamp");
    land(before, "Nakhod");
    for (let n = 0; n < 3; n++) fish(before);
    expect(before.seas.Kopekiya?.facts.folder).toBeUndefined();
    let g = arrive("Sapog");
    const id = land(g, "Nakhod");
    if (how) takeIsland(g, id, how);
    expect(find(g, "BURN IT DOWN")).toBeUndefined();
    for (let n = 0; n < 3; n++) fish(g);
    g = save(g);
    land(g, "Nakhod");
    const button = find(g, "BURN IT DOWN");
    expect(button?.button?.after).toBe("DENIED: SUBMIT IN TRIPLICATE");
    obey(g, { type: "conversation", scene: "read", island: id });
    g = save(g);
    const coin = g.coin;
    answer(g, "BURN IT DOWN");
    g = save(g);
    expect(g.coin).toBe(coin);
    expect(find(g, "BURN IT DOWN")).toBeUndefined();
    expect(contactOn(g, land(g, "Ochered"))?.line).toBeUndefined();
    land(g, "Nakhod");
    answer(g, "Hand back SHOES");
    expect(holdingOn(g, id)).toBeTruthy();
    expect(contactOn(save(g), land(g, "Ochered"))?.line).toBe("I know it's important.");
  },
);
it.each([1, 2, 3, 4])("takes Osip %i as just one hand", (n) => {
  const g = arrive("Kopirka");
  g.ship.hands--;
  const hands = g.ship.hands;
  answer(g, `Osip ${n}`);
  expect(save(g).ship.hands).toBe(hands + 1);
  expect(save(g).ship.logbook?.crew).toContainEqual({
    name: "Osip",
    origin: land(g, "Kopirka"),
    xp: 0,
  });
  expect(find(g, `Osip ${n}`)).toBeUndefined();
});
it("plays the six other problems, keeping the correction and pilot separate from the heating", () => {
  let g = arrive("Sapog");
  const factory = land(g, "Sapog");
  expect(obey(g, { type: "conversation", scene: "read" })).toEqual([]);
  expect(save(g).memory.read?.turn).toBe(0);
  obey(g, { type: "conversation", scene: "read", choice: 1 });
  answer(g, "Fill in a correction");
  expect(holdingOn(g, factory)).toBeFalsy();
  land(g, "Pechat");
  answer(g, "Approve the correction");
  answer(g, "Cancel the arrest");
  land(g, "Ochered");
  answer(g, "Hold her place");
  answer(g, "Back of the queue");
  land(g, "Kotel");
  answer(g, "Light the pilot");
  answer(g, "Try another match");
  answer(g, "Call the stoker");
  answer(g, "Threaten to call the secret police");
  expect(g.seas.Kopekiya?.facts.pilot).toBe(true);
  expect(perksOf(g)).toEqual([]);
  land(g, "Slukh");
  answer(g, "Say something filthy");
  land(g, "Nul");
  answer(g, "Give the eulogy");
  g = save(g);
  expect(g.holdings).toHaveLength(6);
  expect(g.claims.conflicts).toEqual([]);
});
function eight(how: "force" | "agreement") {
  const g = arrive();
  for (const name of Object.keys(cast).slice(1)) {
    expect(g.claims.conflicts).toHaveLength(0);
    takeIsland(g, land(g, name), how);
  }
  expect(claimCards(g)[0]?.step).toBe("conflict");
  return save(g);
}
it("shows the consequence of each big decision on its reply", () => {
  function check(g: Game, says: string, file: string) {
    const card = find(g, says);
    if (!card) throw Error(says);
    const { island, step } = card;
    const choice = card.card.choices.findIndex((a) => a.says === says);
    obey(g, { type: "respond", island, step, choice });
    expect(g.claims.reply).toMatchObject({ island, step, choice });
    expect.soft(find(g, says)?.card.choices[choice], says).toMatchObject({
      after: expect.stringMatching(/\S/),
      picture: { path: `outcomes/kopekiya/${file}.jpg`, description: expect.stringMatching(/\S/) },
    });
  }

  const shoes = arrive("Nakhod");
  for (let n = 0; n < 3; n++) fish(shoes);
  land(shoes, "Nakhod");
  check(shoes, "Hand back SHOES", "shoes");
  for (const n of [1, 2, 3, 4]) {
    const crew = arrive("Kopirka");
    crew.ship.hands--;
    check(crew, `Osip ${n}`, "berth");
  }

  const files = eight("agreement");
  answer(files, "Organize it");
  for (const name of ["Nakhod", "Ochered", "Slukh"]) {
    land(files, name);
    answer(files, "Take the file");
  }
  land(files, "Blankograd");
  check(files, "File the papers", "spring");

  const order = eight("agreement");
  answer(order, "Forge the document");
  land(order, "Nul");
  answer(order, "Write the order");
  land(order, "Kopirka");
  answer(order, "Make three copies");
  land(order, "Pechat");
  check(order, "Approve the order", "fuel");
});
it("keeps both conflicts, perks and trader remarks in one voyage", () => {
  const g = eight("agreement");
  answer(g, "Organize it");
  const inn = land(g, "Twisted Pines Inn");
  for (const i of g.world.islands)
    if (i.region === g.region && i.id !== inn) takeIsland(g, i.id, "agreement");
  expect(find(g, "Mulch first")?.card.choices[0].costs).toBeUndefined();
  for (const name of ["Slukh", "Nakhod", "Ochered"]) {
    expect(find(g, "Take the file")).toBeUndefined();
    expect(find(g, "Mulch first")?.host).toBe(inn);
    const host = land(g, name);
    expect(find(g, "Take the file")?.host).toBe(host);
    answer(g, "Take the file");
  }
  land(g, "Blankograd");
  answer(g, "File the papers");
  const back = save(g);
  land(back, "Twisted Pines Inn");
  const fee = find(back, "Mulch first")?.card.choices[0].costs?.coin;
  if (!fee) throw Error("missing fee");
  back.coin = fee;
  answer(back, "Mulch first");
  expect(back.coin).toBe(0);
  const both = save(back);
  expect(
    perksOf(both)
      .map((p) => p.name)
      .sort(),
  ).toEqual(["Bureaucrat", "Skeptic"]);
  meet(both, addBoat(both, {}, "trader"));
  expect(openingLine(both)).toMatch(/^Busy\. You can see that the prices are rigged\./);
});
it.each(["force", "agreement"] as const)("organizes in any collection order after %s", (how) => {
  const g = eight(how);
  answer(g, "Organize it");
  land(g, "Slukh");
  answer(g, "Take the file");
  land(g, "Blankograd");
  expect(find(g, "File the papers")).toBeUndefined();
  for (const name of ["Nakhod", "Ochered"]) {
    land(g, name);
    answer(g, "Take the file");
    expect(find(g, "Take the file")).toBeUndefined();
  }
  land(g, "Blankograd");
  answer(g, "File the papers");
  checkEnd(save(g), "Bureaucrat", "alphabetically");
});
function checkEnd(g: Game, name: string, line: string) {
  expect(perksOf(g)).toMatchObject([{ name }]);
  expect(holdingOn(g, land(g, "Blankograd"))).toBeTruthy();
  expect(contactOn(g, land(g, "Blankograd"))?.line).toContain(line);
  for (const island of Object.keys(cast)) expect(contactOn(g, land(g, island))?.line).toBeTruthy();
  expect(claimCards(g).some((c) => c.step === "conflict")).toBe(false);
}
it("writes, copies and stamps in order, even with the islands taken by force", () => {
  let g = eight("force");
  answer(g, "Forge the document");
  land(g, "Pechat");
  expect(find(g, "Approve the order")).toBeUndefined();
  land(g, "Nul");
  answer(g, "Write the order");
  g = save(g);
  land(g, "Kopirka");
  answer(g, "Make three copies");
  land(g, "Pechat");
  answer(g, "Approve the order");
  checkEnd(save(g), "Firebrand", "very warm");
});
it.each([true, false])(
  "Zoya writes a free resume regardless of purchase %s, Grisha stamps it and a blank form",
  (bought) => {
    let g = bought ? eight("agreement") : arrive("Nul");
    const coin = g.coin;
    answer(g, "Ask for a resume");
    answer(g, "Tell her what you've done");
    answer(g, "Take the resume");
    expect(g.coin).toBe(coin);
    expect(!!holdingOn(g, land(g, "Nul"))).toBe(bought);
    land(g, "Pechat");
    answer(g, "Show the resume");
    answer(g, "Take a blank form");
    g = save(g);
    expect(g.seas.Kopekiya?.facts).toMatchObject({ resume: true, approved: true, blank: true });
    expect(find(g, "Take a blank form")).toBeUndefined();
    expect(find(g, "Show the resume")).toBeUndefined();
  },
);
it("sells cheap coal repeatedly and fits the ordinary steam engine", () => {
  const g = arrive("Kotel");
  g.coin = 500;
  const coal = g.ship.hold.coal;
  answer(g, "Buy coal");
  answer(g, "Buy coal");
  expect(g.ship.hold.coal).toBeGreaterThan(coal);
  expect(500 - g.coin).toBeLessThan(g.ship.hold.coal - coal);
  g.xp = 50000;
  expect(obey(g, { type: "sea-buy", drive: "steam" })).toContainEqual(
    expect.objectContaining({ type: "refitted" }),
  );
});

it.each(["pay-toll", "part", "talk"] as const)(
  "inspectors take %s and use the current gender",
  (type) => {
    const g = arrive("Sapog");
    g.gender = "woman";
    g.coin = 35;
    g.ship.anchored = false;
    const b = addBoat(g, { x: g.ship.x + 60 });
    accost(g, b);
    expect(openingLine(save(g))).toBe("Papers. Not those papers.");
    expect(g.meeting?.toll).toBe(12);
    const events = obey(g, { type });
    if (type === "pay-toll")
      expect(events).toContainEqual({ type: "claim-log", text: "Good day." });
    expect(g.meeting).toBeNull();
    expect(g.coin).toBe(type === "pay-toll" ? 23 : 35);
    expect(!!g.battle).toBe(type === "part");
  },
);
it("a change to Neither releases the ship with no fine", () => {
  const g = arrive("Sapog");
  g.ship.anchored = false;
  const b = addBoat(g, { x: g.ship.x + 60 });
  g.gender = "neither";
  expect(accost(g, b)).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("two boxes"),
  });
  expect(g.meeting).toBeNull();
});
it("keeps the resume current and inspectors still want the other papers", () => {
  const g = arrive("Nul");
  g.player = "Lida";
  answer(g, "Ask for a resume");
  answer(g, "Tell her what you've done");
  answer(g, "Take the resume");
  expect(resume(g)).toContain("Lida");
  expect(resume(g)).not.toContain("Nul");
  answer(g, "Give the eulogy");
  expect(resume(save(g))).toContain("Nul");
  g.gender = "man";
  const b = addBoat(g, { x: g.ship.x + 50 });
  accost(g, b);
  expect(openingLine(g)).toContain("resume");
});
it("stamps the player once, keeps bare feet local and records visits separately from sight", () => {
  const g = arrive("Pechat");
  const pechat = land(g, "Pechat");
  expect(barefoot(g)).toBe(true);
  g.ship.anchored = false;
  const down = { type: "anchor", down: true } as const;
  expect(obey(g, down)).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("APPROVED"),
  });
  expect(visiting(save(g), pechat)).toBe(true);
  obey(g, { type: "anchor", down: false });
  expect(obey(g, down)).not.toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("APPROVED"),
  });
  land(g, "Arcadia");
  expect(barefoot(g)).toBe(false);
});
it("ice drifts on the clock and wears the hull where it is drawn, even before landing", () => {
  const g = embark("floe");
  const sea = g.world.regions.find((r) => r.name === "Kopekiya");
  if (!sea) throw Error("missing sea");
  g.region = sea.id;
  const floe = ice(g, sea)[0];
  if (!floe) throw Error("missing ice");
  Object.assign(g.ship, floe, { anchored: false, sail: 0 });
  const hull = g.ship.hull;
  step(g, []);
  expect(g.ship.hull).toBeLessThan(hull);
  expect(ice(g, sea)[0]).not.toEqual(floe);
  expect(ice(save(g), sea)).toEqual(ice(g, sea));
});
it.each(["organized", "forged"])("applies %s to filing factions and ends inspections", (route) => {
  const g = eight("agreement");
  const p = powerOf(g, "bureau");
  const u = powerOf(g, "unmoored");
  p.view = 35;
  const before = u.view;
  const usual = hireBill(g);
  if (route === "organized") {
    answer(g, "Organize it");
    for (const name of ["Slukh", "Nakhod", "Ochered"]) {
      land(g, name);
      answer(g, "Take the file");
    }
    land(g, "Blankograd");
    answer(g, "File the papers");
  } else {
    answer(g, "Forge the document");
    land(g, "Nul");
    answer(g, "Write the order");
    land(g, "Kopirka");
    answer(g, "Make three copies");
    land(g, "Pechat");
    answer(g, "Approve the order");
  }
  expect(u.view).toBe(before);
  p.terms.kind = "neutral";
  p.hears = 0;
  expect(standing(g, "bureau", "pact")).toBe(route === "organized" ? null : "cool");
  expect(canHappen(g, "namesake", ["ship"])).toBe(route === "forged");
  if (route === "forged") {
    expect(p.view).toBeLessThan(35);
    land(g, "Nul");
    expect(hireBill(g)).not.toEqual(usual);
  }
  p.terms.kind = "war";
  const patrol = addBoat(g, { x: g.ship.x + 150 }, "patrol");
  patrol.flag = "bureau";
  expect(isHunter(g, patrol)).toBe(route === "forged");
  g.ship.anchored = false;
  const pirate = addBoat(g, { x: g.ship.x + 50 });
  accost(g, pirate);
  expect(openingLine(g)).not.toContain("papers");
});

it("rejects a folder before the first landing and an approval without a resume", () => {
  const g = arrive();
  const m = g.seas.Kopekiya;
  if (!m) throw Error("missing memory");
  m.facts.folder = true;
  expect(() => save(g)).toThrow(/seas/);
  delete m.facts.folder;
  m.facts.approved = true;
  expect(() => save(g)).toThrow(/seas/);
});
it("keeps the third catch, never counting a load of fish from another sea", () => {
  const g = arrive();
  const home = g.world.islands.find((i) => i.id === g.home);
  if (!home) throw Error("missing home");
  g.region = home.region;
  fish(g);
  land(g, "Nakhod");
  fish(g);
  fish(g);
  expect(g.seas.Kopekiya?.facts.folder).toBeUndefined();
  const copy = save(g);
  expect(fish(copy)).toContainEqual({ type: "claim-log", text: expect.stringContaining("SHOES") });
  expect(save(copy).seas.Kopekiya?.facts.folder).toBe(true);
});

it("makes room for a hand before choosing Osip and checks cargo and coin before selling coal", () => {
  const g = arrive("Kopirka");
  g.ship.hands = mostHands(g.ship);
  const osip = find(g, "Osip 1");
  if (!osip) throw Error("no Osip");
  const { island, step } = osip;
  const attempts = () => obey(g, { type: "respond", island, step, choice: 0 });
  expect(attempts()).toMatchObject([{ type: "refused", why: "crew-full" }]);
  expect(holdingOn(g, island)).toBeFalsy();
  land(g, "Kotel");
  const card = find(g, "Buy coal");
  if (!card) throw Error("no coal");
  const buy = () =>
    obey(g, {
      type: "respond",
      island: card.island,
      step: card.step,
      choice: card.card.choices.findIndex((a) => a.says === "Buy coal"),
    });
  g.coin = 0;
  expect(buy()).toMatchObject([{ type: "refused", why: "no-coin" }]);
  g.coin = 100;
  g.ship.hold.timber = 999;
  expect(buy()).toMatchObject([{ type: "refused", why: "hold-full" }]);
  expect(g.coin).toBe(100);
});
it("allows a postponed resume after the boiler is lit and the sea is settled", () => {
  const g = eight("agreement");
  answer(g, "Forge the document");
  land(g, "Nul");
  answer(g, "Write the order");
  land(g, "Kopirka");
  answer(g, "Make three copies");
  land(g, "Pechat");
  answer(g, "Approve the order");
  expect(barefoot(g)).toBe(false);
  land(g, "Nul");
  answer(g, "Ask for a resume");
  answer(g, "Tell her what you've done");
  answer(g, "Take the resume");
  expect(resume(save(g))).toContain("Blankograd");
});
it("keeps a bought clerk's folder return open across the forge route", () => {
  const g = eight("agreement");
  for (let n = 0; n < 3; n++) fish(g);
  answer(g, "Forge the document");
  land(g, "Nul");
  answer(g, "Write the order");
  land(g, "Kopirka");
  answer(g, "Make three copies");
  land(g, "Pechat");
  answer(g, "Approve the order");
  const copy = save(g);
  land(copy, "Nakhod");
  expect(find(copy, "BURN IT DOWN")).toBeTruthy();
  answer(copy, "Hand back SHOES");
  expect(save(copy).holdings).toHaveLength(9);
  expect(barefoot(copy)).toBe(false);
});
it("shows the stamp once even if the player leaves without pressing it", () => {
  const g = arrive("Nakhod");
  for (let n = 0; n < 3; n++) fish(g);
  const island = land(g, "Nakhod");
  expect(find(g, "BURN IT DOWN")).toBeTruthy();
  obey(g, { type: "conversation", scene: "read", island });
  obey(g, { type: "conversation", scene: "close" });
  const back = save(g);
  expect(find(back, "BURN IT DOWN")).toBeUndefined();
  expect(find(back, "Hand back SHOES")).toBeTruthy();
});
it("keeps long requests separate from the greeting and the Osips speak for all four", () => {
  const g = arrive();
  for (const name of ["Sapog", "Slukh", "Pechat", "Nul", "Kotel", "Ochered", "Kopirka"]) {
    land(g, name);
    const card = claimCards(g)[0]?.card;
    expect(card?.speaker?.name).toBe(
      name === "Kopirka" ? "Osip, Osip, Osip and Osip" : cast[name as keyof typeof cast],
    );
    const file = name === "Kopirka" ? "four-osips" : cast[name as keyof typeof cast].toLowerCase();
    expect(card?.speaker?.portrait).toBe(`contacts/kopekiya/${file}.jpg`);
    for (const turn of card?.turns ?? [card?.text ?? ""])
      expect(turn.split(/\s+/).length).toBeLessThanOrEqual(62);
  }
});

it("shows just the files still missing before committing the collection", () => {
  const g = eight("agreement");
  expect(find(g, "Organize it")?.card.choices[0].after).toContain("Slukh");
  answer(g, "Organize it");
  land(g, "Nakhod");
  const text = find(g, "Take the file")?.card.choices[0].after;
  expect(text).toContain("Slukh");
  expect(text).not.toContain("Nakhod");
  expect(answer(g, "Take the file")).toContainEqual({ type: "claim-log", text });
});
