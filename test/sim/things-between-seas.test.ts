import { expect, it } from "vitest";
import { A } from "../../src/content/seas/asylum";
import { rules as breath } from "../../src/content/seas/breathes-out";
import { rules as vice } from "../../src/content/seas/inherent-vice-words";
import { rules as united } from "../../src/content/seas/the-united-words";
import { DAYLIGHT, TICKS_PER_SECOND } from "../../src/content/tuning";
import { capacity, cargoWeight } from "../../src/sim/cargo";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { embark, type Game, obey } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { holdingOn, takeIsland } from "../../src/sim/holdings";
import { loseShip } from "../../src/sim/loss";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { remember } from "../../src/sim/sea-memory";
import { offset, water } from "../../src/sim/seas/inherent-vice-water";
import { hazards } from "../../src/sim/seas/join";
import { parade } from "../../src/sim/seas/the-united";
import { ticksIn } from "../../src/sim/state";
import { layUp } from "../helpers/fleet";
import { anchorBy } from "../helpers/game";

function start() {
  const g = embark("the long way");
  g.xp = xpFor(7);
  g.coin = 2000;
  g.memory.introduced = true;
  return g;
}
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  anchorBy(g, i);
  g.region = i.region;
  return i.id;
}
const save = (g: Game) => parseSave(writeSave(g));
const offers = (g: Game) =>
  claimCards(g).flatMap((c) =>
    c.card.choices.map((a, choice) => ({
      says: a.says,
      after: a.after,
      choice,
      step: c.step,
      island: c.island,
    })),
  );
const labels = (g: Game) => offers(g).map((a) => a.says);
function answer(g: Game, label: string) {
  const a = offers(g).find((a) => a.says === label);
  if (!a) throw Error([label, ...labels(g)].join(" / "));
  const { choice, step, island } = a;
  const cmd = { type: "respond", choice, step, island } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(save(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, cmd);
  }
  expect(events[0]?.type).not.toBe("refused");
  return { after: a.after, events };
}
const logged = expect.objectContaining({ type: "claim-log" });
it("keeps the spare and jar through a wreck but only offers amends at a forced Moan", () => {
  let g = start();
  land(g, "Lignite Mountain");
  answer(g, "Sign the apology");
  answer(g, "Take the spare apology");
  land(g, "Hush");
  expect(obey(g, { type: "sea-buy", item: "silence" })).toContainEqual(logged);
  loseShip(g, "sunk");
  g = save(g);
  const id = land(g, "Moan");
  takeIsland(g, id, "force");
  expect(labels(g)).not.toContain("Open the jar");
  const before = g.coin;
  expect(answer(g, "Use Herschel’s apology").after).toContain("different pen");
  expect(g.coin).toBe(before);
  expect(save(g).seas["The Place It Breathes Out"]?.won).toContain(id);
  expect(g.seas["The Small Hours"]).toBeUndefined();
  land(g, "Lignite Mountain");
  expect(labels(g)).not.toContain("Take the spare apology");
  land(g, "Row C");
  expect(labels(g)).toContain("Open the jar");
});

it("takes a slab from Qarit straight to the bottom with Jory", () => {
  let g = start();
  land(g, "Zamug");
  answer(g, "Kick over a brazier");
  land(g, "Qarit");
  expect(obey(g, { type: "ur-buy", what: "bitumen" })[0]?.type).toBe("bought");
  g = save(g);
  const id = land(g, "Down");
  expect(answer(g, "Seal the bell with bitumen").after).toContain("pour my hat out");
  expect(g.ship.hold.bitumen).toBe(0);
  answer(g, "Fetch the boots");
  expect(holdingOn(save(g), id)).toBeTruthy();
});
it("takes Marguerite's bottle back to Dud, then gets another for Late", () => {
  let g = start();
  const dud = land(g, "Dud");
  const use = "Open Marguerite’s bottle";
  expect(labels(g)).not.toContain(use);
  answer(g, "Take a breath");
  expect(g.seas["Mai Tai Town"]).toBeUndefined();
  land(g, "Proof");
  answer(g, "Let Bernard taste it");
  const get = "Thank you for the rum";
  expect(answer(g, get).after).toContain("don't spit");
  expect(labels(g)).not.toContain(get);
  g = save(g);
  land(g, "Dud");
  const norman = answer(g, use);
  expect(norman.after).toContain("my fins");
  expect(norman.events).toContainEqual(logged);
  expect(holdingOn(g, dud)).toBeTruthy();
  const late = land(g, "Late");
  expect(labels(g)).not.toContain(use);
  land(g, "Proof");
  answer(g, get);
  g = save(g);
  land(g, "Late");
  expect(answer(g, use).after).toContain("Thirty-one people");
  expect(labels(g)).not.toContain(use);
  answer(g, "Let him say a few words");
  expect(holdingOn(save(g), late)).toBeTruthy();
});
it("discharges Ambrose and needs a fresh Pechat form for Ada", () => {
  let g = start();
  const get = "Take a blank form";
  land(g, "Pechat");
  answer(g, get);
  expect(labels(g)).not.toContain(get);
  g = save(g);
  const id = land(g, "Good Behaviour");
  expect(answer(g, "Use the stamped form").events).toContainEqual(logged);
  expect(holdingOn(g, id)).toBeTruthy();
  const ada = land(g, "Engaged");
  expect(labels(g)).not.toContain("Use the form");
  land(g, "Pechat");
  answer(g, get);
  g = save(g);
  land(g, "Engaged");
  expect(answer(g, "Use the form").after).toContain("taken a *note*.");
  expect(holdingOn(save(g), ada)).toBeTruthy();
  land(g, "Pechat");
  expect(labels(g)).toContain(get);
});
it("opens a Hush jar at Moan and another at Row C", () => {
  let g = start();
  for (const [island, line] of [
    ["Moan", "lever"],
    ["Row C", "fucking *coat*."],
  ] as const) {
    const id = land(g, island);
    expect(labels(g)).not.toContain("Open the jar");
    land(g, "Hush");
    const buy = { type: "sea-buy", item: "silence" } as const;
    expect(obey(g, buy)).toContainEqual(logged);
    expect(obey(g, buy)[0]?.type).toBe("refused");
    g = save(g);
    land(g, island);
    expect(answer(g, "Open the jar").after).toContain(line);
    expect(holdingOn(save(g), id)).toBeTruthy();
    expect(g.seas["The Bleeding Edge"]?.facts.silence).toBeUndefined();
  }
});
it("carries Bev's long box as cargo, loses it with the ship and brings another to Curfew", () => {
  let g = start();
  const buy = { type: "sea-buy", item: "box" } as const;
  land(g, "Stumpage");
  g.xp = xpFor(4);
  expect(obey(g, buy)).toEqual([{ type: "refused", why: "level" }]);
  g.xp = xpFor(5);
  const before = g.coin;
  g.ship.hold.fibre = capacity(g);
  expect(obey(g, buy)).toEqual([{ type: "refused", why: "hold-full" }]);
  g.ship.hold.fibre = 0;
  expect(obey(g, buy)).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("brass corners"),
  });
  expect(cargoWeight(g.ship)).toBe(2);
  expect(g.coin).toBe(before - 40);
  expect(obey(g, buy)[0]?.type).toBe("refused");
  loseShip(g, "sunk");
  land(g, "Curfew");
  const give = "Give Ottoline the box";
  expect(labels(g)).not.toContain(give);
  land(g, "Stumpage");
  obey(g, buy);
  g = save(g);
  land(g, "Curfew");
  passClaims(g);
  expect(hazards(g)?.bats).toBeDefined();
  expect(answer(g, give).events).toContainEqual(logged);
  expect(cargoWeight(g.ship)).toBe(0);
  expect(hazards(save(g))?.bats).toBeUndefined();
});
it("opens a previous voyage before long boxes, with a form still aboard", () => {
  const g = start();
  land(g, "Pechat");
  answer(g, "Take a blank form");
  const file = JSON.parse(writeSave(g));
  const early = JSON.stringify(file, (k, v) => (k === "longBox" ? undefined : v));
  expect(parseSave(early).ship.hold.longBox).toBe(0);
  file.version = SAVE_VERSION - 1;
  delete file.game.deep;
  delete file.game.inner;
  const older = JSON.stringify(file, (k, v) => (k === "longBox" ? undefined : v));
  const h = parseSave(older);
  expect(h.ship.hold.longBox).toBe(0);
  expect(h.seas.Kopekiya?.facts.blank).toBe(true);
  expect(save(h).stores.longBox).toBe(0);
});
it("hangs Peat's second sign for the night round, keeping the crew until dawn", () => {
  let g = start();
  land(g, "Soak");
  expect(answer(g, "Put up ENGAGED").events).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("handwriting"),
  });
  g = save(g);
  land(g, "Up");
  const hang = "Hang the ENGAGED sign";
  passClaims(g);
  expect(labels(g)).not.toContain(hang);
  g.tick = ticksIn(DAYLIGHT);
  passClaims(g);
  answer(g, hang);
  g = save(g);
  const hands = g.ship.hands;
  const events = [];
  for (let i = 0; i < 2 * A.roundSeconds * TICKS_PER_SECOND; i++) {
    g.tick++;
    events.push(...passClaims(g));
  }
  expect(events.filter((e) => e.type === "claim-log" && e.text.includes("biscuit"))).toHaveLength(
    1,
  );
  expect(save(g).ship.hands).toBe(hands);
  g.tick = ticksIn(1);
  passClaims(g);
  g.tick += ticksIn(DAYLIGHT);
  for (let i = 0; i < A.roundSeconds * TICKS_PER_SECOND; i++) {
    g.tick++;
    events.push(...passClaims(g));
  }
  expect(events.filter((e) => e.type === "claim-log" && e.text.includes("biscuit"))).toHaveLength(
    2,
  );
  expect(save(g).ship.hands).toBe(hands);
});
function horn(sea: string) {
  const g = start();
  land(g, "Moan");
  expect(obey(g, { type: "sea-buy", item: "foghorn" })).toEqual([]);
  const h = save(g);
  const r = h.world.regions.find((r) => r.name === sea);
  if (!r) throw Error(sea);
  h.region = r.id;
  h.ship.anchored = false;
  remember(h, { sea });
  return { g: h, r };
}
it("blows Hob's horn while caught at the Interchange, clearing the current once", () => {
  const { g, r } = horn("Inherent Vice");
  const c = vice.circle;
  Object.assign(g.ship, offset(r, c));
  water(g);
  expect(g.seas[r.name]?.facts.angle).toBeDefined();
  answer(g, "Blow the foghorn");
  const events = [...water(g), ...water(g)];
  expect(
    events.filter((e) => e.type === "claim-log" && e.text.includes("Six currents")),
  ).toHaveLength(1);
  expect(save(g).seas[r.name]?.facts.angle).toBeUndefined();
  // The first blast can expire at anchor between two turns of the current.
  g.ship.anchored = true;
  g.tick += breath.horn * TICKS_PER_SECOND;
  water(g);
  g.ship.anchored = false;
  answer(g, "Blow the foghorn");
  expect(water(g)).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("Six currents"),
  });
});
it("opens a gap through the Bureau parade with Hob's horn and nobody turns", () => {
  const { g, r } = horn("The United");
  Object.assign(g.ship, parade(g, r)[2]);
  answer(g, "Blow the foghorn");
  passClaims(g);
  expect(parade(g, r).every((p) => dist(p, g.ship) >= united.gap)).toBe(true);
  expect(save(g).seas[r.name]?.facts.turn).toBeUndefined();
});

it.each(["at once", "They're waiting"])("can give Norman the bottle (%s)", (first) => {
  const g = start();
  land(g, "Proof");
  answer(g, "Let Bernard taste it");
  answer(g, "Thank you for the rum");
  const id = land(g, "Dud");
  if (first !== "at once") answer(g, first);
  expect(answer(g, "Open Marguerite’s bottle").after).toContain("my fins");
  expect(holdingOn(save(g), id)).toBeTruthy();
});

it("can fetch silence after asking Hob to miss one night", () => {
  const g = start();
  const id = land(g, "Moan");
  answer(g, "Ask him to miss one night");
  expect(labels(g)).toContain("Listen with Hob");
  expect(labels(g)).not.toContain("Open the jar");
  land(g, "Hush");
  expect(obey(g, { type: "sea-buy", item: "silence" })).toContainEqual(logged);
  const h = save(g);
  land(h, "Moan");
  expect(answer(h, "Open the jar").after).toContain("lever");
  expect(holdingOn(save(h), id)).toBeTruthy();
  expect(h.seas["The Bleeding Edge"]?.facts.silence).toBeUndefined();
});

it.each(["laid up", "ashore"])("cannot buy a second box while the first is %s", (place) => {
  const g = start();
  land(g, "Stumpage");
  const buy = { type: "sea-buy", item: "box" } as const;
  expect(obey(g, buy)).toContainEqual(logged);
  const store = place === "ashore" ? g.stores : layUp(g, "cutter").ship.hold;
  store.longBox = g.ship.hold.longBox;
  g.ship.hold.longBox = 0;
  expect(obey(save(g), buy)[0]?.type).toBe("refused");
});

it("a sign left on deck does not stop the night round", () => {
  const g = start();
  land(g, "Soak");
  answer(g, "Put up ENGAGED");
  land(g, "Up");
  g.tick = ticksIn(DAYLIGHT);
  const hands = g.ship.hands;
  for (let i = 0; i < A.roundSeconds * TICKS_PER_SECOND; i++) {
    g.tick++;
    passClaims(g);
  }
  expect(g.ship.hands).toBe(hands - 1);
});

it("the Interchange catches the ship on the exact tick the blast ends", () => {
  const { g, r } = horn("Inherent Vice");
  Object.assign(g.ship, offset(r, vice.circle), { sail: 0 });
  answer(g, "Blow the foghorn");
  g.tick += breath.horn * TICKS_PER_SECOND - 1;
  water(g);
  expect(g.seas[r.name]?.facts.angle).toBeUndefined();
  g.tick++;
  water(g);
  expect(g.seas[r.name]?.facts.angle).toBeDefined();
});
