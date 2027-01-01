import { expect, it } from "vitest";
import { answersFor, askAshore, contactOn } from "../../src/app/contact";
import { recordReport } from "../../src/app/record";
import { Session } from "../../src/app/session";
import { VIEW } from "../../src/content/powers";
import { UR_CONTACTS } from "../../src/content/ur-gamesh";
import { FIRE_LOG, SEA_PERKS, VOICES } from "../../src/content/ur-story";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { passTerms } from "../../src/sim/dealings";
import { watersOf } from "../../src/sim/depths";
import { embark, embarkInSea, type Game, obey, step } from "../../src/sim/game";
import { claimsHere, holdingOn, takeIsland } from "../../src/sim/holdings";
import { loseShip } from "../../src/sim/loss";
import { parseSave, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { burnTemple } from "../../src/sim/temples";
import { levelUp, testIsland } from "../../src/sim/testing";
import { addBeast, siteBy } from "../helpers/edge";
import { addBoat, joinBattle, meet } from "../helpers/fight";
import { anchorBy } from "../helpers/game";
import { expectRefusal } from "../helpers/harbour";

function land(g: Game, name: string) {
  const at = g.world.islands.find((i) => i.name === name);
  if (!at) throw Error(name);
  return at;
}
function visit(g: Game, name: string) {
  const at = land(g, name);
  anchorBy(g, at);
  return at.id;
}
const save = (g: Game) => parseSave(writeSave(g), g.testing);
function ask(g: Game, name: string) {
  const card = claimCards(g).find((c) => c.island === land(g, name).id);
  if (!card) throw Error(name);
  return card;
}
function choose(g: Game, name: string, choice = 0) {
  const card = ask(g, name);
  const option = answersFor(g, card)[choice];
  if (!option?.command || !option.can) throw Error(name);
  const events = obey(g, option.command);
  expect(events[0]?.type).not.toBe("refused");
  if (card.card.choices[choice]?.after) {
    expect(g.claims.reply).toMatchObject({ island: card.island, step: card.step, choice });
    const next = obey(g, option.command);
    expect(next[0]?.type).not.toBe("refused");
    expect(g.claims.reply).toBeNull();
    return next;
  }
  return events;
}
function begun() {
  const g = embark("incense");
  visit(g, "Gamesh");
  choose(g, "Gamesh");
  return g;
}
function begunTest() {
  const g = embark("incense", "sail", true);
  visit(g, "Gamesh");
  choose(g, "Gamesh");
  return g;
}
function crossing(g: Game, home = false) {
  const ur = land(g, "Gamesh").region;
  const c = watersOf(g.world).crossings.find((c) => (home ? c.to : c.from).region === ur);
  if (!c) throw Error("crossing");
  const [here, there] = home ? [c.end, c.start] : [c.start, c.end];
  Object.assign(g.ship, {
    anchored: false,
    x: here.x + (there.x - here.x) / 4,
    y: here.y + (there.y - here.y) / 4,
  });
}
it.each(UR_CONTACTS)("puts the priest ahead of claims on $island", ({ island, afterFire }) => {
  const g = embarkInSea("incense", land(embark("sea"), island).region);
  const id = visit(g, island);
  expect(askAshore(g)).toBe(true);
  expect(claimsHere(g)).toEqual([]);
  for (const command of [{ type: "claim", how: "agreement" }, { type: "assault" }] as const)
    expect(obey(g, command)).toMatchObject([{ type: "refused" }]);
  const card = ask(g, island);
  expect(card.card.text).toMatch(/^Welcome, traveller/);
  expect(answersFor(g, card).map((o) => o.name)).toEqual([
    "Kick over a brazier",
    "Accept your fate",
  ]);
  const altar = save(g);
  choose(altar, island, 1);
  const resumed = save(altar);
  expect(answersFor(resumed, ask(resumed, island)).map((o) => o.name)).toEqual([
    "Burn the fucker to the ground!",
  ]);
  expect(obey(resumed, { type: "anchor", down: false })).toMatchObject([{ type: "refused" }]);
  choose(resumed, island);
  choose(g, island);
  for (const fired of [save(g), save(resumed)]) {
    expect(fired.claims.burned).toEqual([id]);
    expect(fired.claims.conflicts).toEqual([]);
    expect(fired.perks).toEqual([]);
    expect(contactOn(fired, id)).toMatchObject({ greeting: afterFire });
    for (const other of UR_CONTACTS.filter((o) => o.island !== island)) {
      const next = visit(fired, other.island);
      expect(contactOn(fired, next)).not.toMatchObject({ greeting: other.afterFire });
      expect(claimCards(fired).some((c) => c.step === "welcome")).toBe(false);
    }
  }
});
it("sends the four gifts down together, even when their hosts already belong to us", () => {
  let g = begun();
  const id = visit(g, "Tell Ushmu");
  choose(g, "Tell Ushmu");
  expect(answersFor(g, ask(g, "Tell Ushmu"))[0]?.can).toBe(false);
  for (const name of ["Erubat", "Dubbar", "Shikkar", "Qarit"]) {
    const host = visit(g, name);
    takeIsland(g, host, "force");
    expect(askAshore(g)).toBe(true);
    choose(g, "Tell Ushmu");
    g = save(g);
    expect(claimCards(g).some((c) => c.island === id)).toBe(false);
  }
  expect(g.claims.things).toHaveLength(4);
  visit(g, "Tell Ushmu");
  choose(g, "Tell Ushmu");
  expect(save(g).claims.things).toEqual([]);
  expect(holdingOn(g, id)).toBeTruthy();
});
it.each([
  ["Qarit", [0]],
  ["Qarit", [1]],
  ["Zamug", [0, 1, 0, 0]],
  ["Zamug", [1]],
  ["Shikkar", [0, 1, 0]],
  ["Shikkar", [1, 0]],
  ["Dubbar", [0]],
  ["Dubbar", [1]],
  ["Erubat", [0]],
  ["Erubat", [1, 0]],
] as const)("settles %s by %j", (name, route) => {
  let g = begun();
  const id = visit(g, name);
  g.coin = 100;
  for (const n of route) {
    choose(g, name, n);
    g = save(g);
  }
  expect(holdingOn(g, id)).toBeTruthy();
  if (name === "Zamug") expect(g.coin).toBe(route[0] === 1 ? 60 : 100);
});
it("gets three different clean returns and puts the final stroke in the log", () => {
  let g = begun();
  const id = visit(g, "Hursan");
  choose(g, "Hursan");
  const replies = new Set();
  for (const where of ["Hursan", "Gamesh", "Abna"]) {
    visit(g, where);
    replies.add(ask(g, "Hursan").card.choices[0].after);
    choose(g, "Hursan");
    g = save(g);
    expect(holdingOn(g, id)).toBeNull();
  }
  expect(replies.size).toBe(3);
  crossing(g);
  const session = new Session(g);
  const command = answersFor(g, ask(g, "Hursan"))[0]?.command;
  if (!command) throw Error("overboard");
  session.order(command);
  expect(ask(save(g), "Hursan").card.choices[0].after).toContain("breaststroke");
  session.order(command);
  expect(session.heard.some((n) => n.text.includes("breaststroke"))).toBe(true);
  expect(session.notices.some((n) => n.text.includes("breaststroke"))).toBe(false);
  expect(holdingOn(save(g), id)).toBeTruthy();
});
it("hears Pirrig aboard and lands the claim on leaving the shelf", () => {
  const g = begun();
  const id = visit(g, "Abna");
  choose(g, "Abna");
  const copy = save(g);
  let heard = false;
  for (let n = 0; n < ticksIn(0.2); n += 15) {
    copy.tick = n + 14;
    if (step(copy, []).some((e) => e.type === "claim-log")) {
      heard = true;
      break;
    }
  }
  expect(heard).toBe(true);
  expect(holdingOn(copy, id)).toBeNull();
  copy.ship.kind = "sloop";
  crossing(copy);
  expect(step(copy, [])).toContainEqual({ type: "claimed", island: id, how: "agreement" });
  expect(holdingOn(save(copy), id)).toBeTruthy();
});
it.each(["outward", "home"])("keeps Pirrig aboard after a refusal until sailing %s", (way) => {
  const g = begun();
  const island = visit(g, "Abna");
  choose(g, "Abna");
  const aboard = structuredClone(g.claims.problems);
  crossing(g);
  const events = step(g, []);
  expect(events).toContainEqual({ type: "turned-back" });
  // Pirrig keeps shouting at his usual intervals through the lost half-day.
  expect(events.filter((e) => e.type === "claim-log").length).toBeGreaterThan(1);
  expect(events.some((e) => e.type === "claimed")).toBe(false);
  expect(g.region).toBe(land(g, "Abna").region);
  expect(holdingOn(g, island)).toBeNull();
  const again = save(g);
  expect(again.claims.problems).toEqual(aboard);
  if (way === "outward") again.ship.kind = "sloop";
  crossing(again, way === "home");
  expect(step(again, [])).toContainEqual({ type: "claimed", island, how: "agreement" });
  expect(save(again).claims.problems).toMatchObject([{ island, step: null, claimed: true }]);
});
it.each(["burned", "travellers", "prisoners"] as const)(
  "keeps one decision forever (%s)",
  (way) => {
    let g = begun();
    const king = land(g, "Gamesh");
    for (const i of g.world.islands.filter((i) => i.region === king.region && i !== king)) {
      expect(g.claims.conflicts).toEqual([]);
      takeIsland(g, i.id, "force");
    }
    crossing(g);
    g = save(g);
    const before = g.powers.map((p) => p.view);
    choose(g, "Gamesh", way === "burned" ? 0 : way === "travellers" ? 1 : 2);
    g = save(g);
    expect(ask(g, "Gamesh").card.text).toMatch(/^You hold eight of our nine islands/);
    const result = way === "burned" ? "burned" : "kept";
    choose(g, "Gamesh", result === "burned" ? 1 : 0);
    if (way !== "burned") {
      g = save(g);
      expect(holdingOn(g, king.id)).toBeNull();
      choose(g, "Gamesh", way === "travellers" ? 0 : 1);
    }
    g = save(g);
    expect(g.claims.conflicts).toEqual([{ island: king.id, result }]);
    expect(recordReport(g).earned?.name).toBe(result === "burned" ? "Iconoclast" : "Devout");
    expect(g.claims.rites).toBe(way === "burned" ? null : way);
    expect(holdingOn(g, king.id)).toBeTruthy();
    expect(g.claims.burned).toHaveLength(result === "burned" ? 9 : 1);
    expect(g.perks).toEqual([]);
    for (const [n, p] of g.powers.entries()) {
      const change = p.view - (before[n] as number);
      expect(Math.sign(change)).toBe(
        p.id === "salvage" ? 0 : (p.id === "unmoored") === (result === "burned") ? 1 : -1,
      );
    }
    expect(claimCards(g)).toEqual([]);
    for (const host of UR_CONTACTS)
      expect(contactOn(g, land(g, host.island).id)).toMatchObject({ greeting: host[result] });
    const later = save(g);
    later.tick = ticksIn(VOICES.missingDays);
    expect(passClaims(later)).toEqual(
      way === "burned" ? [] : [{ type: "claim-log", text: VOICES[way][0] }],
    );
    const unmoored = later.powers.find((p) => p.id === "unmoored");
    if (!unmoored) throw Error("unmoored");
    unmoored.terms.kind = "neutral";
    const view = unmoored.view;
    passTerms(later, 0.1);
    expect(unmoored.view).toBeCloseTo(view, 6);
    g.claims.rites = "offer";
    expect(() => save(g)).toThrow(/damaged/);
  },
);

it("holds a reply across a save before charging or handing over, and rejects a different answer", () => {
  const g = begun();
  const id = visit(g, "Zamug");
  g.coin = 40;
  const cmd = answersFor(g, ask(g, "Zamug"))[1]?.command;
  if (!cmd) throw Error("payment");
  obey(g, cmd);
  const copy = save(g);
  expect(copy.coin).toBe(40);
  expect(holdingOn(copy, id)).toBeNull();
  expect(obey(copy, { ...cmd, choice: 0 })).toMatchObject([{ type: "refused" }]);
  expect(step(copy, [])).toEqual([]);
  expect(copy.tick).toBe(g.tick);
  obey(copy, cmd);
  expect(save(copy).coin).toBe(0);
  expect(holdingOn(copy, id)).toBeTruthy();
  g.claims.reply = { island: id, choice: 9, step: 0 };
  expect(() => save(g)).toThrow(/damaged/);
});

it("gives every reply its own turn, including Pirrig's first words", () => {
  const g = begun();
  const island = visit(g, "Abna");
  const card = ask(g, "Abna");
  expect(card.card.choices[0].who?.name).toBe("Pirrig");
  const cmd = answersFor(g, card)[0]?.command;
  if (!cmd) throw Error("boarding");
  obey(g, cmd);
  expect(g.claims.reply).toEqual({ island, step: 0, choice: 0 });
  expect(g.claims.problems).toEqual([]);
});

it("rejects a false king, a second first fire, and an altar out at sea", () => {
  const g = begun();
  const first = land(g, "Gamesh").id,
    second = land(g, "Hursan").id;
  for (const change of [
    { conflicts: [{ island: second, result: "kept" }], rites: "travellers" },
    { burned: [first, second] },
    { burned: [], altar: first },
    { rites: "victims" },
    { reply: { island: first, step: "conflict", choice: 0 } },
  ]) {
    const copy = structuredClone(g);
    crossing(copy);
    Object.assign(copy.claims, change);
    expect(() => save(copy)).toThrow(/damaged/);
  }
});

it("lets a test game buy all eight without settling a problem or skipping the king", () => {
  const g = embarkInSea("tribute", land(embark("sea"), "Gamesh").region);
  visit(g, "Hursan");
  choose(g, "Hursan");
  for (const { island } of UR_CONTACTS.slice(1)) {
    const id = visit(g, island);
    g.coin = 0;
    expect(obey(g, { type: "claim", how: "agreement" })).toContainEqual({
      type: "claimed",
      how: "agreement",
      island: id,
    });
    expect(g.claims.problems).toContainEqual({ island: id, step: 0, since: g.tick, claimed: true });
  }
  const resumed = save(g);
  expect(ask(resumed, "Gamesh").step).toBe("conflict");
  expect(answersFor(resumed, ask(resumed, "Gamesh")).at(-1)?.command).toBeNull();
  choose(resumed, "Gamesh");
  choose(resumed, "Gamesh", 1);
  expect(save(resumed).claims.burned).toHaveLength(9);
});

it("hears the contact ashore before the trousers in the hold", () => {
  const g = begun();
  visit(g, "Hursan");
  choose(g, "Hursan");
  const abna = visit(g, "Abna");
  expect(claimCards(g).map((c) => c.island)).toEqual([abna, land(g, "Hursan").id]);
});

/** Holding all but the ruler's island, with a Gatherer alongside. */
function summoned() {
  const g = begun();
  const at = land(g, "Gamesh");
  for (const i of g.world.islands)
    if (i.region === at.region && i !== at) takeIsland(g, i.id, "agreement");
  visit(g, "Gamesh");
  const hunter = addBoat(g, "gatherer");
  delete hunter.flag;
  return { g, at };
}

it.each([0, 1])(
  "sends the Gatherers home with the king's answer, before any time passes (%i)",
  (end) => {
    const { g, at } = summoned();
    expect(() => save(g)).not.toThrow();
    choose(g, "Gamesh");
    choose(g, "Gamesh", end);
    if (end === 0) choose(g, "Gamesh");
    expect(holdingOn(g, at.id)).toBeTruthy();
    expect(g.boats.some((b) => b.kind === "gatherer")).toBe(false);
    expect(save(g).claims).toEqual(g.claims);
  },
);

it("keeps everybody aboard until the priests have been seen", () => {
  for (const [name, orders] of [
    ["Gamesh", ["bitumen"]],
    ["Qarit", ["tar", "sloop"]],
    ["Erubat", ["steam"]],
  ] as const) {
    const g = embark("shore");
    g.coin = 9999;
    g.ship.hold.bitumen = 9;
    visit(g, name);
    for (const what of orders) expect(obey(g, { type: "ur-buy", what })[0]?.type).toBe("refused");
    expect(obey(g, { type: "buy", good: "timber", amount: 1 })[0]?.type).toBe("refused");
    expect(obey(g, { type: "work", on: true })[0]?.type).toBe("refused");
    obey(g, { type: "anchor", down: true });
    expect(g.work).toBeNull();
    expect(g.coin).toBe(9999);
  }
});

it("puts Pirrig back with Sister Belet if the ship goes down", () => {
  const g = begun();
  const abna = visit(g, "Abna");
  choose(g, "Abna");
  loseShip(g, "sunk");
  g.region = 0;
  passClaims(g);
  expect(holdingOn(g, abna)).toBeNull();
  expect(g.claims.problems.find((p) => p.island === abna)).toMatchObject({ step: 0 });
});

it("lets nobody hand over an island that somebody with a pact holds", () => {
  const g = begun();
  const abna = visit(g, "Abna");
  const [domain] = g.domains;
  const power = g.powers.find((p) => p.id === domain?.by);
  if (!domain || !power) throw Error("nobody holds anything");
  const pact = () => {
    g.domains = [...g.domains.filter((d) => d.island !== abna), { ...domain, island: abna }];
    power.terms = { kind: "pact" } as typeof power.terms;
  };
  const terms = power.terms;
  pact();
  expect(answersFor(g, ask(g, "Abna"))[0]?.can).toBe(false);
  power.terms = terms;
  choose(g, "Abna");
  pact();
  crossing(g);
  passClaims(g);
  expect(holdingOn(g, abna)).toBeNull();
  power.terms = terms;
  passClaims(g);
  expect(holdingOn(g, abna)).toBeTruthy();
});

it("lets go of the shopping once its island is bought", () => {
  const g = begun();
  g.coin = 99999;
  visit(g, "Tell Ushmu");
  choose(g, "Tell Ushmu");
  visit(g, "Shikkar");
  const shopping = claimCards(g).find((c) => c.card.choices[0].give?.includes("pickles"));
  if (!shopping) throw Error("no pickles");
  obey(g, { type: "respond", island: shopping.island, step: shopping.step, choice: 0 });
  if (g.claims.reply)
    obey(g, { type: "respond", island: shopping.island, step: shopping.step, choice: 0 });
  expect(g.claims.things).toEqual(["pickles"]);
  visit(g, "Tell Ushmu");
  expect(obey(g, { type: "claim", how: "agreement" })[0]?.type).toBe("claimed");
  expect(g.claims.things).toEqual([]);
  expect(() => save(g)).not.toThrow();
});

it("has every errand's things to hand in a test game, and still tells each of their scenes once", () => {
  const g = begunTest();
  visit(g, "Tell Ushmu");
  choose(g, "Tell Ushmu");
  const ready = structuredClone(g);
  choose(ready, "Tell Ushmu");
  expect(holdingOn(ready, land(ready, "Tell Ushmu").id)).toBeTruthy();
  for (const name of ["Shikkar", "Qarit", "Erubat", "Dubbar"]) {
    visit(g, name);
    const errand = () => claimCards(g).find((c) => c.card.choices[0].give);
    const card = errand();
    if (!card) throw Error(name);
    obey(g, { type: "respond", island: card.island, step: card.step, choice: 0 });
    expect(errand()).toBeUndefined();
  }
  visit(g, "Tell Ushmu");
  choose(g, "Tell Ushmu");
  expect(g.claims.things).toEqual([]);
  expect(() => save(g)).not.toThrow();
});

it("keeps Gamesh off the market while the king waits", () => {
  const { g } = summoned();
  expect(ask(g, "Gamesh").step).toBe("conflict");
  g.coin = 99999;
  expectRefusal(g, { type: "claim", how: "agreement" }, "not-now");
});

it.each(["burned", "kept"] as const)("bounds every power's view after %s", (result) => {
  const { g } = summoned();
  choose(g, "Gamesh");
  for (const p of g.powers) p.view = Math.sign(SEA_PERKS[result].view[p.id]) * VIEW.most;
  choose(g, "Gamesh", result === "burned" ? 1 : 0);
  if (result === "kept") choose(g, "Gamesh");
  expect(g.claims.conflicts[0]?.result).toBe(result);
  for (const p of g.powers) expect(Math.abs(p.view)).toBeLessThanOrEqual(VIEW.most);
});

it.each(["altar", "reply"] as const)("stops the clock from the first tick of the %s", (held) => {
  const g = held === "altar" ? embark("altar") : begun();
  const island = visit(g, "Qarit");
  const { tick } = g;
  step(g, [{ type: "respond", island, step: ask(g, "Qarit").step, choice: 1 }]);
  expect(g.claims[held]).not.toBeNull();
  step(g, []);
  expect(g.tick).toBe(tick);
});

it("lets Pirrig leave without claiming a bought Abna twice", () => {
  const g = begun();
  const island = visit(g, "Abna");
  choose(g, "Abna");
  g.coin = 99999;
  expect(obey(g, { type: "claim", how: "agreement" })[0]?.type).toBe("claimed");
  g.ship.kind = "sloop";
  crossing(g);
  const events = step(g, []);
  expect(events).toContainEqual(expect.objectContaining({ type: "claim-log" }));
  expect(events.some((e) => e.type === "claimed")).toBe(false);
  expect(g.claims.problems).toMatchObject([{ island, step: null, claimed: true }]);
});

it.each(["Qarit", "Gamesh"])("cannot hand over a wary %s", (name) => {
  const g = name === "Gamesh" ? summoned().g : begun();
  const island = visit(g, name);
  if (name === "Gamesh") choose(g, name);
  g.wary.push({ island, until: g.tick + 1 });
  expectRefusal(g, { type: "respond", island, step: ask(g, name).step, choice: 1 }, "on-guard");
});

it("keeps the visitor last and moves the work with it when a pit opens", () => {
  const g = embark("visitor");
  const site = { ...siteBy(g), id: g.world.sites.length };
  g.world.sites.push(site);
  const visitor = addBeast(g, "visitor", site.x - g.ship.x, { site: site.id });
  obey(g, { type: "work", on: true });
  expect(g.work?.site).toBe(site.id);
  burnTemple(g, land(g, "Gamesh").id);
  expect(visitor.site).toBe(site.id + 1);
  expect(g.world.sites.at(-1)).toEqual({ ...site, id: visitor.site });
  expect(save(g).work?.site).toBe(visitor.site);
});

it.each(["held", "begun"])("rejects a save with Abna %s before the fire", (state) => {
  const g = embark("early");
  const island = land(g, "Abna").id;
  if (state === "held") takeIsland(g, island, "agreement");
  else g.claims.problems.push({ island, step: 1, since: g.tick, claimed: false });
  expect(() => save(g)).toThrow(/before the fire/);
});

it("rejects a holding without its claim record", () => {
  const g = begun();
  takeIsland(g, land(g, "Abna").id, "agreement");
  g.claims.problems = [];
  expect(() => save(g)).toThrow(/\(claim\)/);
});

it.each(["battle", "tale", "meeting"])("rejects a reply waiting during a %s", (held) => {
  const g = begun();
  const island = visit(g, "Abna");
  obey(g, { type: "respond", island, step: 0, choice: 0 });
  if (held === "tale") g.tale = { id: "bottle" };
  else if (held === "battle") joinBattle(g, addBoat(g, "trader"));
  else meet(g, addBoat(g, "trader"));
  expect(() => save(g)).toThrow(/reply/);
});

it("refuses both test shortcuts at the altar", () => {
  const g = embark("shortcuts", "sail", true);
  visit(g, "Gamesh");
  choose(g, "Gamesh", 1);
  const island = land(g, "Qarit").id;
  expectRefusal(g, { type: "test-level" }, "engaged");
  expectRefusal(g, { type: "test-island", island }, "engaged");
  // The order dispatcher also blocks these before they reach the shortcuts.
  const refused = [{ type: "refused", why: "engaged" }];
  expect(levelUp(g)).toEqual(refused);
  expect(testIsland(g, island)).toEqual(refused);
});

it.each([false, true])("holds the fire across a reload and records it once (altar %s)", (altar) => {
  const g = embark("embers");
  const island = visit(g, "Dubbar");
  if (altar) choose(g, "Dubbar", 1);
  const command = answersFor(g, ask(g, "Dubbar"))[0]?.command;
  if (!command) throw Error("no brazier");
  expect(obey(g, command)).toEqual([]);
  expect(g.claims.burned).toEqual([]);
  const session = new Session(save(g));
  expect(session.game.claims.reply).toMatchObject({ island, choice: 0 });
  session.order(command);
  expect(save(session.game).claims.burned).toEqual([island]);
  expect(session.heard.filter((n) => n.text === FIRE_LOG)).toHaveLength(1);
  expect(session.notices.some((n) => n.text === FIRE_LOG)).toBe(false);
  expect(obey(session.game, command)).toMatchObject([{ type: "refused" }]);
});
