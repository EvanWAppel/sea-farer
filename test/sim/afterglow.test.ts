import { expect, it, vi } from "vitest";
import { contactOn, faceForSpeaker, moodOn, welcomeBeforeClaim } from "../../src/app/contact";
import { boatLog } from "../../src/app/flotilla";
import { SEA_CLAIMS } from "../../src/content/claiming";
import { DAYLIGHT, REGIONS, TICKS_PER_SECOND } from "../../src/content/tuning";
import { newName } from "../../src/sim/boats";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { watersOf } from "../../src/sim/depths";
import { embark, embarkInSea, type Game, handlingOf, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { takeIsland, waysOnto } from "../../src/sim/holdings";
import { marketHere, priceOf } from "../../src/sim/market";
import { freshName, mourn } from "../../src/sim/people";
import { landOf } from "../../src/sim/regions";
import { seedRng } from "../../src/sim/rng";
import { syncRoster } from "../../src/sim/roster";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf } from "../../src/sim/sea-memory";
import { talkFor } from "../../src/sim/sea-talk";
import { pursuit, shines } from "../../src/sim/seas/afterglow";
import { ticksIn } from "../../src/sim/state";
import { salesOn } from "../../src/sim/ur-goods";
import { atLanding, conversation } from "../../src/sim/ur-people";
import { anchorBy } from "../helpers/game";
import { contrast } from "../helpers/sight";
import { invite, pourOut, respondAt, visitIsland } from "../helpers/warlords";

const sea = "The Afterglow";
const rim = embark("four");
const region = landOf(rim, rim.home).region + 4;
const islands = [
  "Well Away",
  "The Pile",
  "Peer Review",
  "Elbow",
  "Late",
  "Lid",
  "Scuttle",
  "Tick",
  "Dud",
];
it("starts four seas turnwise with nine illustrated visits, ruins and Plongar", () => {
  const g = embarkInSea("casserole", region);
  expect(faceForSpeaker(g, "The welcoming committee")?.person.portrait).toBe(
    "contacts/afterglow/committee.jpg",
  );
  const here = g.world.islands.filter((i) => i.region === region);
  expect(here).toHaveLength(9);
  expect(g.world.regions[g.region]).toMatchObject({ name: sea, difficulty: 4 });
  expect(here.map((i) => i.name).sort()).toEqual([...islands].sort());
  for (const land of here)
    expect(contactOn(g, land.id)?.portrait).toMatch(/^contacts\/afterglow\/[a-z-]+\.jpg$/);
  expect(g.world.sites.some((s) => s.region === region && s.kind === "glow")).toBe(true);
});

const copy = (g: Game) => parseSave(writeSave(g), g.testing);
const begin = () => embarkInSea("welcome", region);
function find(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  return i;
}
function visit(g: Game, name: string) {
  const i = find(g, name);
  anchorBy(g, i);
  return i.id;
}
function speak(g: Game, choice = 0) {
  expect(atLanding(g)).toBe("ashore");
  obey(g, { type: "conversation", scene: "ashore" });
  let text = "";
  while (g.memory.active) {
    const line = conversation(g);
    if (!line) throw Error("No line");
    text += line.text;
    expect(
      obey(g, { type: "conversation", scene: "next", ...(line.answers.length ? { choice } : {}) }),
    ).toEqual([]);
  }
  return text;
}
function answer(g: Game, choice = 0) {
  const card = claimCards(g)[0];
  if (!card) throw Error("no problem");
  const cmd = { type: "respond" as const, step: card.step, island: card.island, choice };
  const spoken = card.card.choices[choice]?.after;
  expect(obey(g, cmd)[0]?.type).not.toBe("refused");
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    expect(obey(g, cmd)[0]?.type).not.toBe("refused");
  }
  return spoken;
}
function all(how: "force" | "agreement" = "agreement") {
  const g = begin();
  visit(g, "Dud");
  speak(g);
  for (const n of islands.slice(1)) takeIsland(g, find(g, n).id, how);
  return g;
}
it("adds Lid without moving a shelf or obstructing a channel, and gives the pamphlet a legible plate", () => {
  const { world } = begin(),
    lid = find(rim, "Lid");
  const others = world.islands.filter((i) => i.id !== lid.id);
  expect(watersOf(world).shelves[region]).toEqual(
    watersOf({ ...world, islands: others }).shelves[region],
  );
  for (const i of others)
    expect(dist(i, lid) - i.reach - lid.reach).toBeGreaterThanOrEqual(REGIONS.minChannel);
  const c = SEA_CLAIMS.find((s) => s.sea === sea)?.colours;
  if (!c) throw Error("no plate");
  expect(contrast(c.words, c.plate)).toBeGreaterThanOrEqual(4.5);
});
it.each(islands)("welcomes at %s, waits an afternoon, feeds the crew once", (name) => {
  const g = begin();
  visit(g, name);
  const before = g.tick,
    food = g.ship.hold.provisions;
  expect(speak(g)).toContain("casserole");
  expect(g.tick).toBeGreaterThan(before);
  expect(g.ship.hold.provisions).toBeGreaterThan(food);
  expect(atLanding(copy(g))).toBeNull();
});
it("keeps the local speaker and Claim priority when the committee follows, checking once per lookup", () => {
  const g = begin();
  visit(g, "Lid");
  speak(g, 1);
  visit(g, "Tick");
  const entry = SEA_CLAIMS.find((s) => s.sea === sea);
  if (!entry?.landing) throw Error("missing landing");
  const landing = vi.spyOn(entry, "landing");
  try {
    expect(talkFor(g, "ashore")?.speaker).toBe("Ida");
    expect(landing).toHaveBeenCalledTimes(1);
    expect(welcomeBeforeClaim(g)).toBe(true);
    speak(g);
    landing.mockClear();
    expect(talkFor(g, "ashore")).toBeUndefined();
    expect(landing).toHaveBeenCalledTimes(1);
  } finally {
    landing.mockRestore();
  }
});
it.each(["Well Away", "Late"])(
  "the horde follows to %s after running, even across a save",
  (name) => {
    let g = begin();
    visit(g, "Lid");
    const tick = g.tick;
    expect(speak(g, 1)).toContain("walk into the sea");
    expect(g.tick).toBe(tick);
    expect(atLanding(g)).toBeNull();
    visit(g, "Tick");
    expect(speak(g, 1)).toContain("dripped");
    visit(g, name);
    obey(g, { type: "conversation", scene: "ashore" });
    g = copy(g);
    expect(conversation(g)).toBeTruthy();
    const food = g.ship.hold.provisions;
    while (g.memory.active) {
      const c = conversation(g);
      expect(
        obey(g, {
          type: "conversation",
          scene: "next",
          ...(c?.answers.length ? { choice: 0 } : {}),
        }),
      ).toEqual([]);
    }
    expect(g.ship.hold.provisions).toBeGreaterThan(food);
    expect(atLanding(copy(g))).toBeNull();
  },
);
it("takes every problem to the switch, with retries, shanty, deferral and a single harmless explosion", () => {
  let g = begin();
  const host = visit(g, "Well Away");
  speak(g);
  expect(waysOnto(g, host)).toEqual([]);
  const routes: Record<string, number[]> = {
    "The Pile": [0],
    "Peer Review": [0, 1, 2],
    Elbow: [0, 0],
    Late: [0, 0],
    Lid: [0, 1, 2],
    Scuttle: [2, 0],
    Tick: [1],
    Dud: [0, 0, 1, 1, 0, 1],
  };
  for (const [name, route] of Object.entries(routes)) {
    const id = visit(g, name);
    for (const choice of route) {
      expect(g.claims.conflicts).toEqual([]);
      expect(g.holdings.some((h) => h.island === id)).toBe(false);
      if (name === "Lid" && choice === 2)
        expect(claimCards(g)[0]?.card.choices[2]?.says).toBe(
          "The barmaid's face isn't as rosy as her ass",
        );
      const said = answer(g, choice);
      if (name === "Lid" && choice === 2)
        expect(said).toContain("This was always my favorite drinking song as a kid!");
      g = copy(g);
    }
    expect(
      g.holdings.some((h) => h.island === id),
      name,
    ).toBe(true);
  }
  expect(g.claims.conflicts).toEqual([{ island: host, result: null }]);
  const card = claimCards(g)[0];
  expect(card?.button?.says).toBe("YOU CAN DO IT, NORMAN");
  expect(card?.card.turns?.join(" ")).toContain("No hum, no cores");
  for (const [choice] of (card?.card.turns ?? []).entries()) {
    expect(obey(g, { type: "conversation", scene: "read", island: host, choice })).toEqual([]);
    g = copy(g);
  }
  answer(g, 2);
  g = copy(g);
  expect(g.seas[sea]?.pressed).toBe(true);
  expect(claimCards(g)[0]?.button).toBeUndefined();
  expect(g.claims.conflicts[0]?.result).toBeNull();
  expect(g.losses).toBe(0);
  expect(contactOn(g, find(g, "Dud").id)?.opening).toContain("FREE FRUNKLE");
  expect(contactOn(g, host)?.opening).toContain("eyebrows");
  for (const name of islands) {
    const face = contactOn(g, find(g, name).id);
    expect(face?.portrait.endsWith("-bare.jpg")).toBe(!["Scuttle", "Dud"].includes(name));
  }
  expect(claimCards(g)[0]?.card.speaker?.portrait).toBe(
    "contacts/afterglow/wibble-and-plongar-bare.jpg",
  );
  expect(claimCards(g)[0]?.card.choices[1]?.who?.portrait).toBe(
    "contacts/afterglow/plongar-bare.jpg",
  );
  answer(g, 1);
  expect(perksOf(copy(g)).map((p) => p.name)).toEqual(["Second Wind"]);
  for (const n of islands) expect(contactOn(g, find(g, n).id)?.line).toBeTruthy();
});
it.each([0, 1, 2])("Reg accepts ruling %i only with the dash", (n) => {
  const g = begin();
  const id = visit(g, "Scuttle");
  answer(g, n);
  expect(g.holdings).toHaveLength(0);
  answer(g);
  expect(copy(g).seas[sea]?.answers[id]).toBe(n);
});
it("shows what happened at Lid and the switch, keeping eyebrows gone after Norman", () => {
  function picture(g: Game, says: string, file: string) {
    const card = claimCards(g)[0];
    if (!card) throw Error(says);
    const choice = card.card.choices.findIndex((a) => a.says === says);
    const cmd = { type: "respond" as const, island: card.island, step: card.step, choice };
    expect(obey(g, cmd), says).toEqual([]);
    expect(g.claims.reply, says).toMatchObject({ choice });
    expect(claimCards(copy(g))[0]?.card.choices[choice], says).toMatchObject({
      after: expect.any(String),
      picture: { path: `outcomes/afterglow/${file}.jpg`, description: expect.stringMatching(/\S/) },
    });
    expect(obey(g, cmd)[0]?.type).not.toBe("refused");
  }
  const lid = begin();
  visit(lid, "Lid");
  picture(lid, "Try a hymn", "shut");
  picture(lid, "Try a march", "shut");
  picture(lid, "The barmaid's face isn't as rosy as her ass", "all-clear");

  const g = all();
  picture(copy(g), "Leave it on", "on");
  picture(copy(g), "Switch it off", "off");
  picture(g, "YOU CAN DO IT, NORMAN", "norman");
  const chase = copy(g);
  picture(chase, "Switch it off", "off-bare");
  for (let n = 0; n < 45 * TICKS_PER_SECOND; n++) {
    chase.tick++;
    passClaims(chase);
  }
  picture(chase, "Chase Plongar", "off-bare");

  pourOut(g);
  visitIsland(g, "Well Away");
  expect(claimCards(g)[0]?.card.choices[1]?.says).toBe("Sign the promise to leave it on");
  expect(answer(g, 1)).toBeUndefined();
  picture(g, "Sign it again", "on-bare");
});
it("a second wind follows each individual through a save and into another sea", () => {
  let g = all("force");
  answer(g, 1);
  anchorBy(g, landOf(g, g.home));
  const was = g.ship.hands;
  g.ship.hands--;
  expect(mourn(g, was)).toContainEqual(expect.objectContaining({ type: "claim-log" }));
  expect(g.ship.hands).toBe(was);
  g = copy(g);
  g.ship.hands--;
  mourn(g, was);
  expect(g.ship.hands).toBe(was - 1);
  g.ship.hands--;
  mourn(g, was - 1);
  expect(g.ship.hands).toBe(was - 1);
});
it("fits nuclear without level or yard for coin and glow, closes the shop immediately, keeps the core", () => {
  const g = { ...all(), testing: false };
  const id = visit(g, "The Pile");
  g.xp = 0;
  const cmd = { type: "sea-buy", drive: "nuclear" } as const;
  expect(obey(g, cmd)).toMatchObject([{ type: "refused", why: "short" }]);
  g.ship.hold.glow = 10;
  const before = g.coin;
  expect(obey(g, cmd)).toContainEqual(expect.objectContaining({ type: "refitted" }));
  expect(g.ship.hold.glow).toBeLessThan(10);
  expect(g.coin).toBeLessThan(before);
  answer(g, 0);
  expect(salesOn(g, id)).toEqual([]);
  expect(copy(g).ship.drive).toBe("nuclear");
});
it("glow cargo is safe, a nuclear crew gets sick anywhere, rests, relapses, then buys a permanent lining", () => {
  let g = begin();
  const tick = visit(g, "Tick");
  const lining = { type: "sea-buy", item: "lining" } as const;
  expect(obey(g, lining)).toMatchObject([{ type: "refused", why: "level" }]);
  const home = landOf(g, g.home);
  anchorBy(g, home);
  g.ship.anchored = false;
  g.ship.hold.glow = 1;
  const pass = () => {
    for (let n = 0; n < 12 * TICKS_PER_SECOND; n++) step(g, []);
  };
  pass();
  expect(g.seas[sea]?.facts.sick).toBeUndefined();
  g.ship.drive = "nuclear";
  pass();
  g = copy(g);
  expect(g.seas[sea]?.facts.sick).toBe(g.called);
  const slow = handlingOf(g).thrust;
  anchorBy(g, home);
  step(g, []);
  expect(g.seas[sea]?.facts.sick).toBeUndefined();
  expect(handlingOf(g).thrust).toBeGreaterThan(slow);
  g.ship.anchored = false;
  pass();
  expect(g.seas[sea]?.facts.sick).toBe(g.called);
  g.xp = 1000;
  anchorBy(g, landOf(g, tick));
  expect(obey(g, lining)[0]?.type).not.toBe("refused");
  expect(obey(g, lining)).toMatchObject([{ type: "refused", why: "fitted" }]);
  g = copy(g);
  g.ship.anchored = false;
  pass();
  expect(g.seas[sea]?.facts.sick).toBeUndefined();
  anchorBy(g, landOf(g, g.home));
  g.ship.anchored = false;
  pass();
  expect(g.region).toBe(home.region);
  expect(copy(g).seas[sea]?.facts.sick).toBeUndefined();
});
it("a lost chase leaves the switch off, a retry at sea gives All Clear, gardens and no glow for sale", () => {
  let g = all("force");
  const port = g.world.ports.find((p) => landOf(g, p.island).region === region);
  if (!port) throw Error("missing market");
  anchorBy(g, landOf(g, port.island));
  const cheap = priceOf(marketHere(g) ?? port, "glow").buy;
  expect(cheap).toBeLessThan(priceOf(port, "glow").buy);
  const ruins = g.world.sites
    .filter((s) => s.kind === "glow" && s.region === region)
    .map((s) => s.id);
  answer(g, 0);
  g = copy(g);
  expect(claimCards(g)).toHaveLength(0);
  for (let n = 0; n < 45 * TICKS_PER_SECOND; n++) {
    g.tick++;
    passClaims(g);
  }
  expect(g.claims.conflicts[0]?.result).toBeNull();
  const away = copy(g);
  visitIsland(away, "Arcadia");
  expect(claimCards(away).some((c) => c.island === find(g, "Well Away").id)).toBe(false);
  expect(claimCards(copy(g))[0]?.card.choices.map((a) => a.says)).toEqual(["Chase Plongar"]);
  expect(answer(g)).toContain("I'm not running!");
  const { x, y } = g.seas[sea]?.facts ?? {};
  expect(typeof x).toBe("number");
  Object.assign(g.ship, { x, y, anchored: false });
  g.tick++;
  passClaims(g);
  expect(perksOf(copy(g)).map((p) => p.name)).toEqual(["All Clear"]);
  expect(g.holdings.some((h) => h.island === find(g, "Well Away").id)).toBe(true);
  expect(ruins.every((id) => g.world.sites[id]?.kind === "garden")).toBe(true);
  anchorBy(g, landOf(g, port.island));
  expect(obey(g, { type: "buy", good: "glow", amount: 1 })[0]?.type).toBe("refused");
  for (const n of islands) expect(contactOn(g, find(g, n).id)?.line).toBeTruthy();
});
it("Devout must sign twice, but may reconsider before signing", () => {
  const g = all();
  const gamesh = find(g, "Gamesh");
  g.claims.conflicts.push({ island: gamesh.id, result: "kept" });
  expect(claimCards(g)[0]?.card.choices[1]?.says).toContain("Sign");
  const give = () =>
    obey(g, { type: "respond", island: find(g, "Well Away").id, step: "conflict", choice: 1 });
  give();
  expect(g.claims.conflicts[0]?.result).toBeNull();
  expect(claimCards(g)[0]?.card.choices[1]?.says).toContain("again");
  give();
  if (g.claims.reply) give();
  expect(g.claims.conflicts[0]?.result).toBe("on");
});
it("warns of glowing water before a prolonged stay makes the crew ill, even before landing", () => {
  const g = begin();
  const site = g.world.sites.find((s) => s.region === region && s.kind === "glow");
  if (!site) throw Error("missing ruins");
  Object.assign(g.ship, { x: site.x, y: site.y });
  expect(step(g, [])).toContainEqual(
    expect.objectContaining({ type: "claim-log", text: expect.stringContaining("Glowing water") }),
  );
  expect(g.seas[sea]?.facts.sick).toBeUndefined();
  for (let n = 0; n < 12 * TICKS_PER_SECOND; n++) passClaims(g);
  expect(g.seas[sea]?.facts.sick).toBe(g.called);
});

it("saves a specialist's work and name the first time and mourns them the second", () => {
  let g = all();
  answer(g, 1);
  g.ship.hands = 1;
  g.people = [{ name: "Jo", role: "cook", trait: "brave", owed: 0 }];
  syncRoster(g);
  g.ship.hands = 0;
  mourn(g, 1);
  expect(g.people[0]?.name).toBe("Jo");
  expect(boatLog(g).crew[0]?.name).toContain("glow");
  g = copy(g);
  g.ship.hands = 0;
  expect(mourn(g, 1)[0]?.type).toBe("person-lost");
});
it("warm rain allows time to leave and sick hands show after dark, as does a lined nuclear ship", () => {
  const g = begin();
  const rain = {
    kind: "storm" as const,
    x: g.ship.x,
    y: g.ship.y,
    since: 0,
    until: g.tick + ticksIn(1),
    reach: 400,
    strength: 1,
    told: false,
    ridden: 0,
    id: 1,
  };
  g.sky.systems = [rain];
  expect(passClaims(g)[0]).toMatchObject({ text: expect.stringContaining("Warm rain") });
  g.sky.systems = [];
  passClaims(g);
  expect(g.seas[sea]?.facts.exposure).toBeUndefined();
  g.sky.systems = [rain];
  for (let i = 0; i < 12 * TICKS_PER_SECOND; i++) passClaims(g);
  expect(shines(g)).toBe(false);
  g.tick = ticksIn(DAYLIGHT) + 1;
  expect(shines(g)).toBe(true);
  visit(g, "Tick");
  g.xp = 1000;
  obey(g, { type: "sea-buy", item: "lining" });
  expect(shines(g)).toBe(false);
  g.ship.drive = "nuclear";
  expect(shines(g)).toBe(true);
});

it("can run Plongar down under the test brig's own power from the Pile", () => {
  const g = begin();
  for (const n of islands.slice(1)) takeIsland(g, find(g, n).id, "agreement");
  obey(g, { type: "test-island", island: find(g, "The Pile").id });
  obey(g, { type: "anchor", down: true });
  answer(g);
  expect(pursuit(g)).toBeDefined();
  obey(g, { type: "sail", set: 2 });
  for (let n = 0; n < 45 * TICKS_PER_SECOND; n++) {
    const chase = pursuit(g);
    if (!chase) break;
    g.ship.heading = Math.atan2(chase.y - g.ship.y, chase.x - g.ship.x);
    step(g, []);
  }
  expect(g.claims.conflicts[0]?.result).toBe("off");
  expect(copy(g).seas[sea]?.facts.blessing).toBe(true);
});

it("greets a player using Claim first and returns queue events after the afternoon", () => {
  const g = begin();
  visit(g, "Dud");
  expect(welcomeBeforeClaim(g)).toBe(true);
  g.jobs.push({ hull: "skiff", called: "Volunteer", ticks: 1 });
  obey(g, { type: "conversation", scene: "ashore" });
  const events = [];
  while (g.memory.active) {
    const line = conversation(g);
    if (!line) throw Error("missing horde");
    events.push(
      ...obey(g, {
        type: "conversation",
        scene: "next",
        ...(line.answers.length ? { choice: 0 } : {}),
      }),
    );
  }
  expect(events).toContainEqual(expect.objectContaining({ type: "launched", called: "Volunteer" }));
  expect(welcomeBeforeClaim(g)).toBe(false);
});
it("a foreign port is wary while a returned hand is on board", () => {
  const g = all();
  answer(g, 1);
  const port = g.world.ports.find(
    (p) => p.island !== g.home && landOf(g, p.island).region !== region,
  );
  if (!port) throw Error("no port");
  port.goodwill = 0;
  expect(moodOn(g, port.island)).toBe("neutral");
  const n = g.ship.hands--;
  mourn(g, n);
  expect(moodOn(g, port.island)).toBe("wary");
  g.ship.hands--;
  mourn(g, n);
  expect(moodOn(g, port.island)).toBe("neutral");
});
it("rejects an incomplete chase and a false switch in a save", () => {
  const g = all();
  answer(g);
  const m = g.seas[sea];
  if (!m) throw Error("missing sea");
  m.facts.off = "on";
  expect(() => copy(g)).toThrow(/damaged/);
  m.facts.off = true;
  delete m.facts.x;
  expect(() => copy(g)).toThrow(/damaged/);
});
it("keeps Plongar, the mourners and the crew distinct", () => {
  const g = all();
  const c = claimCards(g)[0]?.card;
  expect(c?.turns?.at(-1)).toMatch(/^Plongar/);
  expect(c?.choices[2]?.unseen).toBe(true);
  const h = begin();
  visit(h, "Late");
  answer(h);
  expect(claimCards(h)[0]?.card.speaker?.name).toContain("mourn");
});

it("keeps a ship's lining and a hand's second wind from passing to a namesake", () => {
  const g = all();
  answer(g, 1);
  const f = g.seas[sea]?.facts;
  if (!f) throw Error("missing blessing");
  const draw = () => newName(g, seedRng("hull"));
  const ship = draw();
  f[`lead:${ship}`] = true;
  expect(draw()).not.toBe(ship);
  const next = copy(g);
  const name = freshName(next);
  f[`returned:${name}`] = true;
  expect(freshName(g)).not.toBe(name);
  const muster = copy(g);
  const add = (a: Game) => {
    a.ship.hands++;
    syncRoster(a);
    return a.ship.logbook?.crew.at(-1)?.name;
  };
  const hand = add(muster);
  f[`returned:${hand}`] = true;
  expect(add(g)).not.toBe(hand);
});
it("shows the level on Ida's price and lets the crew describe Norman", () => {
  const g = begin();
  expect(salesOn(g, visit(g, "Tick"))[0]?.about).toContain("Needs level 5");
  visit(g, "Dud");
  answer(g);
  expect(claimCards(g)[0]?.card.speaker?.name).toBe("The crew");
  expect(claimCards(g)[0]?.card.speaker?.portrait).toBe("contacts/afterglow/crew.jpg");
});

it("keeps the stranger greeting ahead of Dud’s local introduction", () => {
  const g = begin();
  g.player = "Nell";
  g.seas["The Reasonable Sea"] = { ...blankSea(), facts: { inscription: "mine" } };
  const welcome = contactOn(g, visit(g, "Dud"))?.opening;
  expect(welcome).toMatch(/^Hello, Nell!\n/);
  expect(welcome).toContain("FREE FRUNKLE");
});

it("keeps the switch and the retry on the Afterglow shelf", () => {
  const g = all();
  const island = find(g, "Well Away").id;
  visit(g, "Arcadia");
  const switchOff = { type: "respond", step: "conflict", island, choice: 0 } as const;
  expect(claimCards(copy(g)).some((c) => c.island === island)).toBe(false);
  expect(obey(g, switchOff)[0]?.type).toBe("refused");
  expect(copy(g).seas[sea]?.facts.off).toBeUndefined();
  visit(g, "The Pile");
  answer(g);
  expect(pursuit(copy(g))).toBeDefined();
});

it("requires both signatures and gives Plongar a longer start for a Bureaucrat", () => {
  const g = all();
  invite(g, "Blankograd");
  respondAt(g, "Blankograd");
  for (const name of ["Slukh", "Nakhod", "Ochered"]) {
    respondAt(g, "Blankograd", 0, name);
  }
  respondAt(g, "Blankograd");
  visitIsland(g, "Well Away");
  const chase = copy(g);
  answer(g, 1);
  expect(copy(g).seas[sea]?.settled).toBeNull();
  answer(g, 1);
  expect(copy(g).seas[sea]?.facts.blessing).toBe(true);
  const plain = all();
  visit(plain, "Well Away");
  for (const game of [plain, chase]) answer(game, 0);
  const lead = (game: Game) => {
    const target = pursuit(game);
    if (!target) throw Error("no chase");
    return dist(game.ship, target);
  };
  expect(lead(chase)).toBeGreaterThan(lead(plain));
});

it.each(["read", "reply"])(
  "opens an old remote switch %s without deciding for the player",
  (mode) => {
    const g = all();
    const island = find(g, "Well Away").id;
    if (mode === "read") g.memory.read = { island, turn: 1 };
    else g.claims.reply = { island, step: "conflict", choice: 0 };
    visitIsland(g, "Arcadia");
    const back = copy(g);
    expect(back.memory.read).toBeNull();
    expect(back.claims.reply).toBeNull();
    visitIsland(back, "Well Away");
    expect(claimCards(back)[0]?.card.choices).toHaveLength(3);
    expect(back.seas[sea]?.facts.off).toBeUndefined();
  },
);
