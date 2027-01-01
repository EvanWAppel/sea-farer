import { expect, it } from "vitest";
import { contactOn, faceForSpeaker } from "../../src/app/contact";
import { testSeas } from "../../src/app/testing";
import { speechTurns } from "../../src/content/claiming";
import { OPPOSITE as sea } from "../../src/content/names";
import { rules } from "../../src/content/seas/breathes-out";
import { asks, locals } from "../../src/content/seas/breathes-out-words";
import { TICKS_PER_SECOND as hz } from "../../src/content/tuning";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { pilotCourse } from "../../src/sim/course";
import { xpFor } from "../../src/sim/experience";
import { embarkInSea, type Game, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { handlingOf } from "../../src/sim/handling";
import { holdingOn, takeIsland } from "../../src/sim/holdings";
import { loseShip } from "../../src/sim/loss";
import { sail } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf, written } from "../../src/sim/sea-memory";
import { visitTalk } from "../../src/sim/sea-talk";
import { bite, handling, mouth, notice, patrol } from "../../src/sim/seas/breathes-out-water";
import { wall } from "../../src/sim/seas/inherent-vice";
import { landing as praise } from "../../src/sim/seas/pleasure";
import { atSea, conversation } from "../../src/sim/ur-people";
import { anchorBy } from "../helpers/game";
import { revolt } from "../helpers/holdings";

function start() {
  const s = testSeas().find((r) => r.name === sea);
  if (!s) throw Error("missing test sea");
  expect(s.difficulty).toBe(6);
  const g = embarkInSea("coat", s.id);
  g.memory.introduced = true;
  return g;
}
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  g.region = i.region;
  anchorBy(g, i);
  return i.id;
}
const copy = (g: Game) => parseSave(writeSave(g), true);
function card(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  return claimCards(g).find((c) => c.island === i?.id);
}
function answer(g: Game, name: string, choice = 0) {
  const c = card(g, name);
  if (!c) throw Error(`missing ${name}`);
  const cmd = { type: "respond", step: c.step, island: c.island, choice } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, cmd);
  }
  expect(events[0]?.type).not.toBe("refused");
  return events;
}
function open() {
  const g = start();
  const id = land(g, "Bated");
  obey(g, { type: "anchor", down: true });
  const m = g.seas[sea];
  if (!m) throw Error(sea);
  m.arrived = true;
  for (const i of g.world.islands.filter((i) => i.region === g.region && i.id !== id)) {
    expect(card(g, "Bated")).toBeUndefined();
    takeIsland(g, i.id, "force");
  }
  return g;
}
it("has nine contacts opposite home, even with the chart reversed", () => {
  const g = start();
  g.world.islands.reverse();
  const islands = g.world.islands.filter((i) => i.region === g.region);
  expect(islands).toHaveLength(9);
  expect(islands.map((i) => i.name).sort()).toEqual(
    [
      "Bated",
      "The Light",
      "Moan",
      "Tideline",
      "Creak",
      "Tally",
      "Indoors",
      "Down",
      "Three Knocks",
    ].sort(),
  );
  expect(written(g.world, g.region)?.contacts).toHaveLength(9);
  for (const i of islands)
    expect(contactOn(g, i.id)?.portrait).toMatch(/^contacts\/breathes-out\/[a-z-]+\.jpg$/);
  expect(copy(g).region).toBe(g.region);
});
it("plays the first approach and coat in order, once, even at a quick landing", () => {
  const g = start();
  land(g, "Tally");
  expect(atSea(g)).toBe("ashore");
  obey(g, { type: "conversation", scene: "ashore" });
  const lines = [];
  while (g.memory.active) {
    lines.push(conversation(copy(g))?.text);
    obey(g, { type: "conversation", scene: "next" });
  }
  expect(lines.join(" ")).toMatch(
    /Nobody says anything.*singing.*warm.*waving.*your coat.*Captain/,
  );
  expect(atSea(copy(g))).toBeNull();
});
it("hears the early ghost, checks the slate, solves all eight, and logs the third clue once", () => {
  const g = start();
  const actions: Record<string, number[]> = {
    "The Light": [0, 0],
    Tally: [0, 0],
    "Three Knocks": [0, 0],
    Creak: [0, 0, 1, 1, 1],
    Moan: [0, 0],
    Indoors: [0, 0],
    Down: [0, 0, 0],
    Tideline: [0, 0],
  };
  for (const [name, choices] of Object.entries(actions)) {
    const id = land(g, name);
    for (const [i, choice] of choices.entries()) {
      if (name === "Tideline" && i === 1) {
        expect(card(g, name)).toBeUndefined();
        g.ship.anchored = false;
      }
      if (name === "The Light" && i === 1)
        expect(card(g, name)?.card.turns?.join(" ")).toContain("early");
      const log = answer(g, name, choice)
        .filter((e) => e.type === "claim-log")
        .map((e) => e.text);
      expect(log.filter((s) => s.includes("start of something"))).toHaveLength(
        name === "Three Knocks" && i === 1 ? 1 : 0,
      );
    }
    expect(holdingOn(copy(g), id), name).toBeTruthy();
  }
  expect(g.seas[sea]?.facts.goose).toBe(true);
  land(g, "Bated");
  expect(card(g, "Bated")?.button?.says).toBe("BOO");
});
it("withdraws Agnes's eight-island offer after a revolt until the island is retaken", () => {
  const g = open();
  const c = card(g, "Bated");
  if (!c) throw Error("missing offer");
  expect(c.card.turns?.join(" ")).toContain("You hold eight islands");
  const [held] = g.holdings;
  if (!held) throw Error("missing island");
  revolt(g, held.island);
  const h = copy(g);
  expect(h.holdings).toHaveLength(7);
  expect(card(h, "Bated")).toBeUndefined();
  expect(obey(h, { type: "respond", island: c.island, step: c.step, choice: 0 })).toEqual([
    { type: "refused", why: "not-now" },
  ]);
  takeIsland(h, held.island, "agreement");
  expect(card(h, "Bated")?.card.turns?.join(" ")).toContain("You hold eight islands");
});
it("reopens an older save made while reading an offer after a revolt", () => {
  const g = open();
  const [held] = g.holdings;
  if (!held) throw Error("missing island");
  const island = land(g, "Bated");
  revolt(g, held.island);
  g.memory.read = { island, turn: 0 };
  const saved = copy(g);
  expect(saved.memory.read).toBeNull();
  expect(card(saved, "Bated")).toBeUndefined();
  g.memory.read = null;
  g.claims.reply = { island, step: "conflict", choice: 0 };
  expect(copy(g).claims.reply).toBeNull();
  expect(g.seas[sea]?.facts.deal).toBeUndefined();
});
it("shows the fight, the sunken Light and the same greeting for either speaker on the replies", () => {
  function check(g: Game, label: string, picture: string) {
    const c = card(g, "Bated");
    if (!c) throw Error("no offer");
    const choice = c.card.choices.findIndex((a) => a.says === label);
    obey(g, { type: "respond", step: c.step, island: c.island, choice });
    expect(g.claims.reply?.choice).toBe(choice);
    expect(card(g, "Bated")?.card.choices[choice]).toMatchObject({
      after: expect.stringMatching(/\S/),
      picture: {
        path: `outcomes/breathes-out/${picture}.jpg`,
        description: expect.stringMatching(/\S/),
      },
    });
  }
  const g = open();
  check(g, "Refuse and fight", "fight");
  answer(g, "Bated", 1);
  const foe = g.battle?.fighters[1];
  if (!foe) throw Error("no opponent");
  foe.out = "struck";
  obey(g, { type: "battle", act: { do: "aim", target: "hold" } });
  obey(g, { type: "spoils", choose: "release", take: {} });
  check(copy(g), "Hello", "hello");
  check(g, "Have Agnes answer", "hello");

  const tow = open();
  answer(tow, "Bated");
  land(tow, "The Light");
  answer(tow, "Bated");
  Object.assign(tow.ship, mouth(tow), { anchored: false });
  check(tow, "Let go", "cork");
});

it("keeps the choice open after BOO, then tows from the Light and corks it only at the Mouth", () => {
  const g = open();
  const c = card(g, "Bated");
  if (!c) throw Error("no offer");
  expect(c.button?.says).toBe("BOO");
  answer(g, "Bated", c.card.choices.length - 1);
  expect(card(copy(g), "Bated")?.button).toBeUndefined();
  g.tick += hz * 9;
  expect(passClaims(g)).toContainEqual({ type: "claim-log", text: "*Hic.*" });
  expect(perksOf(g)).toEqual([]);
  answer(g, "Bated");
  land(g, "The Light");
  answer(g, "Bated");
  expect(copy(g).seas[sea]?.facts.tow).toBe(true);
  expect(card(g, "Bated")?.card.choices.some((a) => a.as === "cork")).toBe(false);
  const centre = mouth(g);
  Object.assign(g.ship, { x: centre.x, y: centre.y, anchored: false });
  step(g, []);
  answer(g, "Bated");
  expect(perksOf(copy(g)).map((p) => p.name)).toEqual(["Not a Word"]);
  expect(wall(copy(g)).join(" ")).toContain("LIGHTHOUSE MISSING");
  expect(contactOn(g, land(g, "The Light"))?.portrait).toBe("contacts/breathes-out/submerged.jpg");
  expect(faceForSpeaker(g, "You")?.person.portrait).toBe("contacts/breathes-out/submerged.jpg");
  expect(g.seas[sea]?.facts.blessing).toBe(true);
  expect(g.seas[sea]?.facts.goose).toBeUndefined();
});
it("keeps an older frozen chart's holdings and adds Bated exactly once", () => {
  const g = start();
  const shore = g.world.islands.filter((i) => i.region === g.region);
  g.world.islands = g.world.islands.filter((i) => i.name !== "Bated");
  for (const i of shore) if (i.name !== "Bated") i.name = `Older ${i.id}`;
  const id = shore.find((i) => i.name !== "Bated")?.id;
  if (id === undefined) throw Error("missing island");
  takeIsland(g, id, "agreement");
  const opened = copy(copy(g));
  expect(opened.world.islands.filter((i) => i.name === "Bated")).toHaveLength(1);
  expect(opened.seas[sea]?.bought).toContain(id);
});
it("adds deaths in any waters, even after ruling, and only adds a noodle witness to company", () => {
  const g = start();
  land(g, "The Light");
  answer(g, "The Light");
  answer(g, "The Light");
  for (const cause of [
    "lost-over-rim",
    "lost-over-rim",
    "sunk",
    "battle",
    "Mai Tai Town",
    "Greenwood",
  ] as const)
    loseShip(g, cause);
  land(g, "The Light");
  const text = visitTalk(copy(g))?.speech.lines.join(" ");
  expect(text).toMatch(/There it is.*Edge.*breathing.*Cannon.*Rock.*drink.*bed/s);
  expect(text).not.toContain("Noodles");
  g.seas["The Bleeding Edge"] = { ...blankSea(), facts: { freed: false } };
  expect(visitTalk(g)?.speech.lines.join(" ")).toContain("Noodles");
});
it("offers the jar, bitumen and necklace only when available", () => {
  const g = start();
  land(g, "Down");
  expect(card(g, "Down")?.card.choices).toHaveLength(1);
  g.ship.hold.bitumen = 1;
  answer(g, "Down", 1);
  expect(card(g, "Down")?.card.text).toContain("rail");
  land(g, "Moan");
  expect(card(g, "Moan")?.card.choices).toHaveLength(1);
  g.seas["The Bleeding Edge"] = { ...blankSea(), facts: { silence: true } };
  answer(g, "Moan", 1);
  expect(copy(g).seas["The Bleeding Edge"]?.facts.silence).toBeUndefined();
  land(g, "Tideline");
  expect(card(g, "Tideline")?.card.choices).toHaveLength(1);
  land(g, "Widow's Kettle");
  answer(g, "Widow's Kettle");
  land(g, "Tideline");
  g.ship.anchored = false;
  answer(g, "Widow's Kettle");
  g.ship.anchored = true;
  answer(g, "Tideline", 1);
  expect(copy(g).claims.things).toContain("gold necklace");
});
it("keeps the promised counter after a refit and waits for a reply before giving the blessing", () => {
  const g = open();
  const file = visitTalk(g)?.speech.lines.join(" ");
  expect(file).toContain("netting");
  g.ship.gear = ["strakes"];
  answer(g, "Bated", 1);
  const [a, b] = g.battle?.fighters ?? [];
  const boat = g.boats.find((s) => s.id === b?.boat);
  if (!a || !b || !boat) throw Error("missing fight");
  expect(boat.ship.gear).toContain("netting");
  expect(copy(g).battle?.stage).toBe("fight");
  b.at = { q: a.at.q + 1, r: a.at.r };
  boat.ship.hands = 1;
  g.ship.gear.push("muskets");
  const events = obey(g, { type: "battle", act: { do: "board", at: 1 } });
  expect(events).toContainEqual(expect.objectContaining({ type: "battle-over", how: "won" }));
  obey(g, { type: "spoils", choose: "release", take: {} });
  answer(g, "Bated", 2);
  expect(perksOf(copy(g))).toEqual([]);
  answer(g, "Bated", 1);
  expect(perksOf(copy(g)).map((p) => p.name)).toEqual(["On Speaking Terms"]);
  expect(card(g, "Bated")).toBeUndefined();
  expect(card(g, "Down")?.card.choices[0]?.says).toContain("shove");
  const base = handlingOf(g).thrust;
  answer(g, "Down");
  expect(handlingOf(copy(g)).thrust).toBeGreaterThan(base);
  expect(card(g, "Down")).toBeUndefined();
  land(g, "Arcadia");
  passClaims(g);
  expect(card(g, "Down")).toBeTruthy();
  expect(atSea(g)).toBe("aboard");
  obey(g, { type: "conversation", scene: "aboard" });
  expect(conversation(g)?.text).toContain("Something in the water said hello");
  while (g.memory.active) obey(g, { type: "conversation", scene: "next" });
  land(g, "Bated");
  passClaims(g);
  land(g, "Arcadia");
  expect(atSea(copy(g))).toBeNull();
  expect(wall(copy(g)).join(" ")).toContain("SEA SAYS HELLO");
});
it("fits Hob's horn on a level seven ship and loses the fitting with her", () => {
  const g = start();
  land(g, "Moan");
  const buy = { type: "sea-buy", item: "foghorn" } as const;
  expect(obey(g, buy)).toEqual([{ type: "refused", why: "level" }]);
  g.xp = xpFor(7);
  expect(obey(g, buy)).toEqual([]);
  expect(copy(g).ship.gear).toContain("foghorn");
  g.ship.anchored = false;
  answer(g, "Moan");
  expect(g.seas[sea]?.facts.horn).toBeGreaterThan(g.tick);
  loseShip(g, "sunk");
  expect(g.ship.gear).not.toContain("foghorn");
});
it("honours the extra guard named in the file even against a lone ship", () => {
  const g = open();
  const host = g.world.islands.find((i) => i.name === "Last Call");
  if (!host) throw Error("missing host");
  for (const i of g.world.islands)
    if (i.region === host.region && i !== host) takeIsland(g, i.id, "agreement");
  const conflict = g.claims.conflicts.find((c) => c.island === host.id);
  if (!conflict) throw Error("missing decision");
  conflict.result = "poured";
  takeIsland(g, host.id, "agreement");
  const m = g.seas["Mai Tai Town"];
  if (!m) throw Error("missing resort");
  m.settled = g.tick;
  m.left = true;
  m.facts.mixed = true;
  m.facts.ending = "poured";
  expect(visitTalk(g)?.speech.lines.join(" ")).toContain("Another ship");
  answer(g, "Bated", 1);
  expect(g.battle?.fighters.filter((f) => f.side === "them")).toHaveLength(2);
  expect(copy(g).battle?.fighters).toHaveLength(3);
});
it("leaves the centre open and makes a turning light different from the rocks", () => {
  const g = start();
  const centre = mouth(g);
  for (const i of g.world.islands.filter((i) => i.region === g.region)) {
    expect(Math.hypot(i.x - centre.x, i.y - centre.y) - i.reach).toBeGreaterThan(145);
  }
  Object.assign(g.ship, centre);
  const y = g.ship.y;
  step(g, []);
  expect(g.ship.y).toBeGreaterThan(y);
  const region = g.world.regions[g.region];
  if (!region) throw Error(sea);
  Object.assign(g.ship, { x: region.x - 2500, y: region.y + 200 });
  const hull = g.ship.hull;
  step(g, []);
  expect(g.ship.hull).toBeLessThan(hull);
});
it("spends BOO only on leaving the last turn, even across a saved page", () => {
  const g = open();
  const offer = card(g, "Bated");
  if (!offer) throw Error("no offer");
  for (const [choice, line] of (offer.card.turns ?? []).entries()) {
    expect(obey(g, { type: "conversation", scene: "read", island: offer.island, choice })).toEqual(
      [],
    );
    expect(copy(g).memory.read?.turn).toBe(choice);
    expect(line.split(/\s+/).length).toBeLessThanOrEqual(62);
  }
  obey(g, { type: "conversation", scene: "close" });
  expect(card(copy(g), "Bated")?.button).toBeUndefined();
  expect(g.seas[sea]?.pressed).toBe(false);
});
it("rocks the boats back without drift, parts a hard tow and leaves the fight open until the drop", () => {
  const g = open();
  const before = { x: g.ship.x, y: g.ship.y };
  answer(g, "Bated", 3);
  expect(g.ship.x).not.toBe(before.x);
  g.tick += hz;
  passClaims(g);
  expect(g.ship.x).toBeCloseTo(before.x);
  expect(g.ship.y).toBeCloseTo(before.y);
  answer(g, "Bated");
  land(g, "The Light");
  answer(g, "Bated");
  g.ship.anchored = false;
  g.ship.sail = 2;
  g.rng.s = 7;
  g.tick += hz * 12;
  passClaims(g);
  expect(card(copy(g), "Bated")?.card.choices[0]?.says).toBe("Pick up the line");
  answer(g, "Bated");
  Object.assign(g.ship, mouth(g));
  expect(card(g, "Bated")?.card.choices.map((a) => a.says)).toContain("Refuse and fight");
});
it("can still be sunk on a false light and meet the new ghost", () => {
  const g = start();
  const region = g.world.regions[g.region];
  if (!region) throw Error("missing sea");
  Object.assign(g.ship, { x: region.x - 2500, y: region.y + 200, hull: 1 });
  expect(step(g, [])).toContainEqual({ type: "sunk" });
  expect(copy(g).seas[sea]?.facts.rock).toBe(1);
});
it("keeps everybody's lines and the long speeches in short turns", () => {
  const g = open();
  const m = g.seas[sea];
  if (!m) throw Error("missing sea");
  for (const i of g.world.islands.filter((i) => i.region === g.region)) {
    const person = locals.find((c) => c.island === i.name);
    if (!person) throw Error("missing person");
    for (const ending of ["boo", "word", "cork"] as const) {
      m.pressed = true;
      if (ending === "boo") delete m.facts.end;
      else m.facts.end = ending;
      expect(contactOn(g, i.id)?.line).toBe(person[ending]);
    }
  }
  for (const turn of speechTurns(Object.values(asks)))
    expect(turn.split(/\s+/).length).toBeLessThanOrEqual(62);
});
it("groups the overflow and leaves a ruling after a dozen", () => {
  const g = start();
  for (let i = 0; i < 21; i++) loseShip(g, "lost-over-rim");
  land(g, "The Light");
  answer(g, "The Light");
  const c = card(g, "The Light");
  expect(c?.card.turns).toContain("And nine more Edges.");
  expect(c?.card.choices.at(-1)?.says).toContain("nine more Edges");
  answer(g, "The Light", 12);
  expect(visitTalk(copy(g))?.speech.lines.at(-1)).toContain("smug");
});
it("keeps a live tow local, locks the choice on victory, and refuses a damaged record", () => {
  const g = open();
  answer(g, "Bated");
  land(g, "The Light");
  answer(g, "Bated");
  const m = g.seas[sea];
  if (!m) throw Error(sea);
  const center = mouth(g);
  Object.assign(g.ship, center, { anchored: false });
  const water = handlingOf(g);
  expect(water.rimward).toBeGreaterThan(0);
  m.facts.beaten = true;
  expect(() => copy(g)).toThrow(/seas/);
  delete m.facts.beaten;
  answer(g, "Bated");
  expect(handlingOf(g).rimward).toBeUndefined();
  expect(handlingOf(g).thrust).toBeGreaterThan(water.thrust);
  expect(visitTalk(g)).toBeUndefined();
  const light = land(g, "The Light");
  expect(contactOn(g, light)?.opening).toContain("FREE FRUNKLE");
  expect(visitTalk(g)?.speech.lines.join(" ")).toContain("early");
  expect(notice(g, 1000)).toBeLessThan(1000);
  land(g, "Arcadia");
  expect(notice(g, 1000)).toBe(1000);
  expect(atSea(g)).toBeNull();
  m.facts.clara = true;
  expect(() => copy(g)).toThrow(/seas/);
});
it("limits the blast to audible range, and the goose can bite either side and survive a loss", () => {
  const g = start();
  land(g, "Indoors");
  answer(g, "Indoors");
  answer(g, "Indoors");
  const m = g.seas[sea];
  if (!m) throw Error(sea);
  m.facts.horn = g.tick + 1;
  expect(notice(g, 1000)).toBe(3600);
  g.tick++;
  expect(notice(g, 1000)).toBe(1000);
  loseShip(g, "sunk");
  expect(copy(g).seas[sea]?.facts.goose).toBe(true);
  const bites = Array.from({ length: 100 }, () => bite(g, g.ship, []));
  expect(Math.min(...bites)).toBeLessThan(0);
  expect(Math.max(...bites)).toBeGreaterThan(0);
});
it("keeps a house visit distinct from a new opening and a paid ghost civil", () => {
  const g = start();
  const house = land(g, "Creak");
  obey(g, { type: "anchor", down: true });
  const first = contactOn(g, house)?.opening;
  expect(contactOn(g, house)?.opening).toBe(first);
  obey(g, { type: "anchor", down: false });
  obey(g, { type: "anchor", down: true });
  expect(contactOn(copy(g), house)?.opening).toContain("window");
  expect(contactOn(copy(g), house)?.portrait).toBe("contacts/breathes-out/house-window.jpg");
  takeIsland(g, house, "force");
  expect(contactOn(g, house)?.opening).toContain("sling");
  expect(contactOn(g, house)).toMatchObject({ hurt: "contacts/breathes-out/house-boarded.jpg" });
  const id = land(g, "The Light");
  takeIsland(g, id, "agreement");
  expect(contactOn(g, id)?.opening).toContain("paid ourselves");
});
it("can sail the slow tow all the way from the Light with the test brig", () => {
  const g = open();
  answer(g, "Bated");
  land(g, "The Light");
  answer(g, "Bated");
  const to = mouth(g);
  expect(obey(g, { type: "course", id: null, to, speed: 1 })).toEqual([]);
  // Isolate navigation from chance encounters and let the helm plot its own course.
  for (
    let i = 0;
    i < 300 * hz && g.course && !g.course.arrived && dist(g.ship, to) > rules.mouth;
    i++
  ) {
    pilotCourse(g, g.ship, g.course);
    sail(g.ship, g.world, g.tick / hz, handlingOf(g));
    g.tick++;
  }
  expect(dist(g.ship, to)).toBeLessThanOrEqual(rules.mouth);
  expect(card(g, "Bated")?.card.choices[0]?.as).toBe("cork");
});
it("keeps other ships clear of the breath and spares home even while the flagship is away", () => {
  const g = start();
  const home = g.world.islands.find((i) => i.id === g.home);
  if (!home) throw Error("missing home");
  const other = { ...g.ship, x: home.x, y: home.y };
  const how = { speed: 1, thrust: 1, current: 1, turn: 1, noSail: 0 };
  handling(g, other, other, how, true);
  expect(how).not.toHaveProperty("rimward");
  g.seas[sea] = { ...blankSea(), facts: { end: "cork" } };
  handling(g, other, other, how, true);
  expect(how.thrust).toBe(1);
});

it("hears the whole word and the answer from the rim even after BOO and a lost fight", () => {
  const g = open();
  answer(g, "Bated", 3);
  answer(g, "Bated", 1);
  const ours = g.battle?.fighters[0];
  if (!ours) throw Error("no battle");
  ours.out = "struck";
  obey(g, { type: "battle", act: { do: "aim", target: "hold" } });
  expect(copy(g).battle).toBeNull();
  land(g, "Bated");
  expect(card(g, "Bated")?.card.turns?.[0]).toContain("better than the file");
  answer(g, "Bated", 1);
  const foe = g.battle?.fighters[1];
  if (!foe) throw Error("no opponent");
  foe.out = "struck";
  obey(g, { type: "battle", act: { do: "aim", target: "hold" } });
  obey(g, { type: "spoils", choose: "release", take: {} });
  expect(card(copy(g), "Bated")?.card.turns?.slice(-2)).toEqual([
    "Hel... *hic*... lo?",
    "In every sea along the rim, people look up from what they're doing. '...ello?'",
  ]);
  answer(g, "Bated");
  expect(copy(g).seas[sea]?.facts.end).toBe("word");
  const h = copy(g);
  land(h, "Alibi");
  expect(wall(h)).toContain(
    "SEA SAYS HELLO · Hello. That's five letters, Dock. Now count the fingers on your hand. Go on.",
  );
});

it("doesn't leave a second patrolling brig on the chart after a loss", () => {
  const g = open();
  const region = g.world.regions[g.region];
  if (!region) throw Error(sea);
  const p = patrol(g, region);
  if (!p) throw Error("missing patrol");
  Object.assign(g.ship, { x: p.x, y: p.y, anchored: false });
  passClaims(g);
  const us = g.battle?.fighters[0],
    id = g.battle?.fighters[1]?.boat;
  if (!us || id == null) throw Error("no patrol");
  expect(copy(g).battle?.fighters[1]?.boat).toBe(id);
  us.out = "struck";
  obey(g, { type: "battle", act: { do: "aim", target: "hold" } });
  expect(copy(g).boats.some((b) => b.id === id)).toBe(false);
  expect(g.seas[sea]?.facts.loss).toBeUndefined();
});

it("puts corking the breath on the wall and in Dame Agony's welcome", () => {
  const g = start();
  const id = land(g, "Bated");
  obey(g, { type: "anchor", down: true });
  for (const i of g.world.islands)
    if (i.region === g.region && i.id !== id) takeIsland(g, i.id, "agreement");
  answer(g, "Bated");
  land(g, "The Light");
  answer(g, "Bated");
  Object.assign(g.ship, mouth(g), { anchored: false });
  answer(g, "Bated");
  const h = copy(g);
  land(h, "Alibi");
  expect(wall(h)).toContain(
    "LIGHTHOUSE MISSING · You can't steal a lighthouse, Dock. Where would you put it? So it left by itself. So who was it going to *meet?*",
  );
  land(h, "Tender");
  expect(praise(h)?.lines.join(" ")).toContain("you put a lighthouse in its mouth");
});
