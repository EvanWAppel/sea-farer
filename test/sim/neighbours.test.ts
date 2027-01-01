import { expect, it, vi } from "vitest";
import { contactOn, moodOn, welcomeBeforeClaim } from "../../src/app/contact";
import { testSeas } from "../../src/app/testing";
import { SEA_CLAIMS } from "../../src/content/claiming";
import { PORTS } from "../../src/content/ports";
import { rules } from "../../src/content/seas/neighbours";
import { locals } from "../../src/content/seas/neighbours-words";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { levelOf, xpFor } from "../../src/sim/experience";
import { thePlanet } from "../../src/sim/frozen";
import { embarkInSea, type Game, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { holdingOn, takeIsland } from "../../src/sim/holdings";
import { termsFor } from "../../src/sim/market";
import { landOf } from "../../src/sim/regions";
import { parseSave, writeSave } from "../../src/sim/save";
import { perksOf } from "../../src/sim/sea-memory";
import { passHoldings } from "../../src/sim/stability";
import { ticksIn } from "../../src/sim/state";
import { effectsOf } from "../../src/sim/trades";
import { atLanding, atSea, conversation, optionsHere, type Scene } from "../../src/sim/ur-people";
import { anchorBy } from "../helpers/game";
import { visitIsland, winRide } from "../helpers/warlords";

const sea = "The Neighbours";
function start() {
  const { world } = thePlanet();
  const region = world.regions.filter((r) => r.ring === "rim").at(-4);
  if (!region) throw Error("missing rim");
  const g = embarkInSea("Mostly", region.id);
  return g;
}
it("starts four seas widdershins with nine islands", () => {
  const g = start();
  const islands = g.world.islands.filter((i) => i.region === g.region);
  expect(islands.length).toBe(9);
  expect(testSeas()).toContainEqual({
    id: g.region,
    name: sea,
    difficulty: 4,
    distance: "four seas widdershins",
  });
  expect(islands.map((i) => i.name)).toEqual(
    expect.arrayContaining([
      "Between",
      "Downstairs",
      "Tall Order",
      "Evermore",
      "Chop",
      "Hushabye",
      "Doily",
      "Prompt",
      "Sniff",
    ]),
  );
});

const copy = (g: Game) => parseSave(writeSave(g), true);
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  anchorBy(g, i);
  return i.id;
}
function talk(g: Game, scene: Scene | null, answer = 0) {
  if (!scene) throw Error("no scene");
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  return finish(g, answer);
}
function answer(g: Game, name: string, choice = 0) {
  const card = claimCards(g).find((c) => landOf(g, c.island).name === name);
  if (!card) throw Error(`No card for ${name}`);
  const cmd = { type: "respond", island: card.island, step: card.step, choice } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, cmd);
  }
  expect(events[0]?.type).not.toBe("refused");
  return events;
}
it("lets a human answer the official once on any first landing", () => {
  const g = start();
  const portraits: Record<string, string> = {
    Between: "magda",
    Downstairs: "orla",
    "Tall Order": "bodkin",
    Evermore: "saelind",
    Chop: "thistledown",
    Hushabye: "gorm",
    Doily: "uzgash",
    Prompt: "nib",
    Sniff: "pock",
  };
  for (const i of g.world.islands.filter((i) => i.region === g.region)) {
    const a = copy(g);
    land(a, i.name);
    expect(talk(a, atLanding(a), 1)).toContain("I don't know what that is");
    expect(atLanding(copy(a))).toBeNull();
    expect(contactOn(a, i.id)?.portrait).toBe(`contacts/neighbours/${portraits[i.name]}.jpg`);
  }
});
it("requires all four accounts even in a test game and takes them before the ask or after force", () => {
  const g = start();
  land(g, "Downstairs");
  talk(g, atLanding(g));
  for (const name of ["Downstairs", "Evermore", "Hushabye", "Prompt"]) {
    const id = land(g, name);
    if (name === "Hushabye") takeIsland(g, id, "force");
    expect(optionsHere(g)).toContain("visit");
    expect(talk(g, "visit")).toContain("We lent it");
    if (name === "Evermore") {
      answer(g, name);
      expect(claimCards(g).some((c) => c.island === id)).toBe(false);
    }
  }
  const id = land(g, "Evermore");
  answer(g, "Evermore");
  expect(holdingOn(copy(g), id)).toBeTruthy();
});
it.each([0, 1])(
  "delivers jam and hat, even after telling on them, and gets a public admission (%i)",
  (choice) => {
    const g = start();
    for (const [home, away] of [
      ["Downstairs", "Chop"],
      ["Tall Order", "Evermore"],
      ["Chop", "Doily"],
    ] as const) {
      const id = land(g, home);
      answer(g, home);
      expect(holdingOn(g, id)).toBeNull();
      land(g, away);
      answer(g, home, home === "Chop" ? 0 : choice);
      if (home !== "Downstairs") {
        land(g, home);
        answer(g, home, home === "Tall Order" ? choice : 0);
      }
      expect(holdingOn(copy(g), id)).toBeTruthy();
    }
  },
);
it("retries a collision and a slip at the fair, unites the bench and tests Pock", () => {
  const g = start();
  const play = (name: string, choices: number[]) => {
    const id = land(g, name);
    for (const choice of choices) {
      expect(holdingOn(g, id)).toBeNull();
      answer(g, name, choice);
    }
    expect(holdingOn(copy(g), id)).toBeTruthy();
  };
  play("Hushabye", [0, 0, 0, 0, 1, 0, 2, 3]);
  play("Doily", [0, 1, 0, 0, 1]);
  play("Prompt", [0, 0]);
  play("Sniff", [0, 0, 0, 0]);
});
function open() {
  const g = start();
  g.memory.introduced = true;
  land(g, "Between");
  talk(g, atLanding(g));
  for (const i of g.world.islands.filter((i) => i.region === g.region && i.name !== "Between")) {
    expect(g.claims.conflicts).toHaveLength(0);
    takeIsland(g, i.id, i.name === "Chop" ? "force" : "agreement");
  }
  expect(copy(g).claims.conflicts[0]?.result).toBeNull();
  return g;
}
it("defers the choice, remembers a brawl once per contact and then takes the job", () => {
  const g = open();
  expect(claimCards(g)[0]?.button?.says).toBe("YOU'RE ALL THE SAME");
  answer(g, "Between", 2);
  expect(claimCards(copy(g))[0]?.card.choices).toHaveLength(2);
  expect(perksOf(g)).toEqual([]);
  expect(talk(g, atLanding(g))).toContain("curtains");
  expect(atLanding(g)).toBeNull();
  answer(g, "Between");
  expect(perksOf(copy(g)).map((p) => p.name)).toEqual(["Common Enemy"]);
  expect(g.seas[sea]?.facts.blessing).toBe(true);
  expect(contactOn(g, land(g, "Between"))?.line).toContain("bath");
  expect(g.holdings).toHaveLength(9);
  const h = g.holdings[0];
  if (!h) throw Error("missing holding");
  Object.assign(h, { stability: 0, stage: "unrest", visited: 0, since: 0 });
  g.tick += ticksIn(365);
  passHoldings(g, 1);
  expect(g.holdings).toContain(h);
  expect(passClaims(g).some((e) => e.type === "claim-log" && e.text.includes("bunting"))).toBe(
    true,
  );
  const port = g.world.ports.find((p) => landOf(g, p.island).region !== g.region);
  if (!port) throw Error("missing port");
  expect(termsFor(g, port).cut).toBeGreaterThan(0);
  expect(moodOn(g, port.island)).toBe("wary");
});
it("keeps both fourth seas' islands, buttons, blessings and market terms in one save", () => {
  const g = open();
  const lid = land(g, "Lid");
  const region = landOf(g, lid).region;
  const port = g.world.ports.find((p) => landOf(g, p.island).region === region);
  if (!port) throw Error("missing Afterglow market");
  expect(landOf(g, lid).name).toBe("Lid");
  const between = land(g, "Between");
  expect(landOf(g, between).name).toBe("Between");
  answer(g, "Between", 2);
  answer(g, "Between");
  expect(welcomeBeforeClaim(g)).toBe(false);
  expect(talk(g, atLanding(g))).toContain("curtains");
  land(g, "Lid");
  expect(welcomeBeforeClaim(g)).toBe(true);
  expect(talk(g, atLanding(g))).toContain("casserole");
  for (const i of g.world.islands)
    if (i.region === region && i.name !== "Well Away") takeIsland(g, i.id, "agreement");
  answer(g, "Well Away", 2);
  answer(g, "Well Away", 1);
  const back = copy(g);
  expect(back.holdings).toHaveLength(18);
  expect(
    perksOf(back)
      .map((p) => p.name)
      .sort(),
  ).toEqual(["Common Enemy", "Second Wind"]);
  const terms = termsFor(back, port);
  expect(terms.makes).toContain("glow");
  expect(terms.cut).toBe(PORTS.cut + rules.markup);
});
it("offers Uzgash's lace at level five, and carries it home", () => {
  const g = start();
  land(g, "Doily");
  talk(g, atLanding(g));
  const rail = effectsOf(g).rail;
  g.xp = xpFor(5);
  talk(g, "visit", 1);
  land(g, "Arcadia");
  expect(effectsOf(copy(g)).rail).toBeGreaterThan(rail);
});
it("starts a saved fight instead of giving the blessing for saying share", () => {
  const g = open();
  answer(g, "Between", 1);
  expect(copy(g).battle?.stage).toBe("fight");
  expect(perksOf(g)).toEqual([]);
  expect(g.boats.some((b) => b.name.includes("Magda"))).toBe(true);
});

function finish(g: Game, choice = 0) {
  const lines = [];
  while (g.memory.active) {
    const p = conversation(copy(g));
    if (!p) throw Error("missing speech");
    lines.push(p.text);
    const events = obey(g, {
      type: "conversation",
      scene: "next",
      ...(p.answers.length ? { choice } : {}),
    });
    expect(events[0]?.type).not.toBe("refused");
  }
  return lines.join(" ");
}
it("meets the official on dropping anchor and hears the crew at the third port", () => {
  const g = start();
  for (const name of ["Sniff", "Doily", "Chop"]) {
    const id = land(g, name);
    obey(g, { type: "test-island", island: id });
    obey(g, { type: "anchor", down: true });
    if (name === "Sniff") expect(talk(g, atSea(g))).toContain("Dwarf, elf");
  }
  expect(talk(g, atSea(g))).toContain("I've started");
});
function winBattle() {
  const g = open();
  answer(g, "Between", 1);
  expect(obey(g, { type: "battle", act: { do: "end" } })[0]?.type).toBe("refused");
  const lines = finish(g);
  expect(lines).toContain("humming");
  expect(lines).toContain("bought");
  expect(lines).toContain("by force");
  const [a, b] = g.battle?.fighters ?? [];
  const boat = g.boats.find((ship) => ship.id === b?.boat);
  if (!a || !b || !boat) throw Error("no fight");
  b.at = { q: a.at.q + 1, r: a.at.r };
  boat.ship.hands = 1;
  const victory = obey(g, { type: "battle", act: { do: "board", at: 1 } });
  expect(victory).toContainEqual(expect.objectContaining({ type: "battle-over", how: "won" }));
  expect(victory).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("Good Neighbour."),
  });
  expect(atSea(g)).toBeNull();
  obey(g, { type: "spoils", choose: "release", take: {} });
  return g;
}
function win() {
  const g = winBattle();
  expect(talk(g, atSea(g))).toContain("floated");
  expect(perksOf(copy(g)).map((p) => p.name)).toEqual(["Good Neighbour"]);
  return g;
}
it("shows the bell for either job, the brawl at once and the shared kitchen only after victory", () => {
  const g = open();
  const choices = claimCards(g)[0]?.card.choices;
  const bell = { path: "outcomes/neighbours/bell.jpg" };
  expect(choices?.[0]).toMatchObject({ says: "Take Magda's job", picture: bell });
  expect(choices?.[2]).toMatchObject({
    says: "YOU'RE ALL THE SAME",
    picture: { path: "outcomes/neighbours/brawl.jpg" },
  });
  winRide(g, 0);
  visitIsland(g, "Between");
  answer(g, "Between");
  expect(claimCards(g)[0]?.card.choices[0]).toMatchObject({
    says: "Sign for the job",
    picture: bell,
  });

  expect(choices?.[1]?.says).toBe("Make them share");
  expect(choices?.[1]?.picture).toBeUndefined();
  const won = winBattle();
  expect(obey(won, { type: "conversation", scene: "message" })).toEqual([]);
  expect(conversation(won)).toMatchObject({
    text: expect.stringContaining("floated"),
    face: { portrait: "outcomes/neighbours/kitchen.jpg", description: expect.any(String) },
  });
});
it("gives only the winner mixed recruits and letters, including a deferred reply", () => {
  const g = win();
  land(g, "Arcadia");
  const g1 = g.ship.hands;
  for (let i = 0; i < 2; i++) expect(obey(g, { type: "hire" })).toEqual([]);
  expect(g.ship.hands).toBe(g1 + 2);
  expect(effectsOf(g).gather).toBeGreaterThan(1);
  g.tick += ticksIn(rules.letterDays);
  expect(talk(g, atSea(g), 2)).toContain("bins");
  const id = land(g, "Downstairs");
  expect(moodOn(copy(g), id)).toBe("wary");
  g.tick += ticksIn(rules.reminderDays);
  expect(talk(g, atSea(g))).toContain("bins");
  expect(moodOn(g, id)).not.toBe("wary");
  for (const phrase of ["grudge", "towel", "ladder", "HUMMING"]) {
    g.tick += ticksIn(rules.letterDays);
    expect(talk(g, atSea(g), 1)).toContain(phrase);
  }
});
it("leaves both choices after losing the challenge", () => {
  const g = open();
  answer(g, "Between", 1);
  finish(g);
  const mine = g.battle?.fighters[0];
  if (!mine) throw Error("no fight");
  mine.out = "struck";
  obey(g, { type: "battle", act: { do: "brace" } });
  expect(talk(g, atSea(g))).toContain("treaty");
  expect(claimCards(copy(g))[0]?.card.choices).toHaveLength(2);
  answer(g, "Between");
  expect(perksOf(g)[0]?.name).toBe("Common Enemy");
});
it.each([0, 1, 2])("stops for a foreign hand until the sea is settled (%i)", (choice) => {
  const g = start();
  const hand = g.ship.logbook?.crew[0];
  const i = g.world.islands.find((i) => i.name === "Prompt");
  if (!hand || !i) throw Error("missing hand");
  hand.origin = i.id;
  step(g, []);
  expect(talk(g, atSea(g), choice)).toContain("patrol");
  expect(!!copy(g).battle).toBe(choice === 2);
});
it("keeps rocks in clear water even after settlement", () => {
  const g = open();
  answer(g, "Between");
  talk(g, atSea(g));
  const region = g.world.regions[g.region];
  if (!region) throw Error("no region");
  for (const [x, y] of rules.rocks) {
    const rock = { x: region.x + Number(x), y: region.y + Number(y) };
    expect(g.world.islands.every((i) => dist(i, rock) > i.reach + rules.rockRadius)).toBe(true);
    Object.assign(g.ship, rock, { anchored: false });
    g.tick += ticksIn(1);
    const before = g.ship.hull;
    expect(step(g, [])).toContainEqual(
      expect.objectContaining({
        type: "claim-log",
        text: expect.stringContaining("We've hit rocks"),
      }),
    );
    expect(g.ship.hull).toBeLessThan(before);
  }
});
it("keeps the lace for level five, and refuses a forged blessing", () => {
  const g = start();
  land(g, "Doily");
  talk(g, atLanding(g));
  expect(levelOf(g)).toBeLessThan(5);
  expect(talk(g, "visit", 1)).toContain("Needs level 5");
  const m = g.seas[sea];
  if (!m) throw Error("no memory");
  expect(m.facts.lace).toBeUndefined();
  m.facts.blessing = true;
  expect(() => copy(g)).toThrow(/seas/);
});
it("waits to lend the ladder and never gives the other ending too", () => {
  const g = open();
  expect(talk(g, "visit")).not.toContain("lamp");
  answer(g, "Between");
  expect(talk(g, "visit")).toContain("lamp");
  const m = copy(g).seas[sea];
  expect(m?.facts.ladder).toBe(true);
  expect(claimCards(g)).toHaveLength(0);
});
it("gives each person a single brawl line before the ordinary verdict", () => {
  const g = open();
  answer(g, "Between", 2);
  answer(g, "Between");
  for (const c of locals) {
    const id = land(g, c.island);
    expect(talk(g, atLanding(g))).toBe(c.brawl);
    expect(contactOn(g, id)?.line).toBe(c.job);
    expect(copy(g).seas[sea]?.facts[`brawl${id}`]).toBe(true);
  }
});
it.each([
  { lace: "yes" },
  { doors: 16 },
  { index: 10 },
  { elf: 2 },
  { post: -2 },
  { sulk: -1 },
  { ladder: true },
  { foe: 0 },
  { holiday: "today" },
])("refuses bad sea facts %j", (bad) => {
  const g = open();
  const m = g.seas[sea];
  if (!m) throw Error("missing sea");
  Object.assign(m.facts, bad);
  expect(() => copy(g)).toThrow(/seas/);
});
it("keeps familiar markets and Arcadia out of the towel rumour", () => {
  const g = open();
  const market = g.world.ports.find((p) => landOf(g, p.island).region !== g.region);
  if (!market) throw Error("missing market");
  g.visitedMarkets.push(market.island);
  const before = termsFor(g, market);
  answer(g, "Between");
  expect(termsFor(g, market).cut).toBe(before.cut);
  expect(moodOn(g, g.home)).toBe("warm");
});
it("keeps Magda's battle out of Arcadia while her offer waits", () => {
  const g = open();
  const island = land(g, "Arcadia");
  g.region = landOf(g, island).region;
  const choice = claimCards(g)[0];
  if (!choice) throw Error("missing choice");
  expect(
    obey(g, { type: "respond", island: choice.island, step: "conflict", choice: 1 }),
  ).toMatchObject([{ type: "refused" }]);
  expect(g.claims.reply).toBeNull();
  expect(g.battle).toBeNull();
});
it("retains a deferred temptation across the last turn but lets it go on closing", () => {
  const g = open();
  const read = (choice: number) => obey(g, { type: "conversation", scene: "read", choice });
  read(0);
  expect(g.seas[sea]?.seen).toBe(false);
  read(1);
  expect(claimCards(copy(g))[0]?.button).toBeTruthy();
  obey(g, { type: "conversation", scene: "close" });
  expect(claimCards(copy(g))[0]?.card.choices).toHaveLength(2);
  expect(g.seas[sea]?.pressed).toBe(false);
});
it("keeps the mixed crew after a clean win and shows the share greeting on every island", () => {
  const g = win();
  for (const c of locals) expect(contactOn(g, land(g, c.island))?.line).toBe(c.share);
});
it("keeps the verdict after making amends and the grudge until then", () => {
  const g = open();
  const id = land(g, "Chop");
  expect(talk(g, atLanding(g))).toContain("force");
  answer(g, "Between");
  expect(contactOn(g, id)?.line).toContain("force");
  expect(optionsHere(g)).toContain("amends");
  talk(g, "amends");
  expect(contactOn(copy(g), id)?.line).toBe(locals[4].job);
  expect(moodOn(g, id)).toBe("neutral");
});
it("has each people blame one of the others for Magda's wall", () => {
  const g = start();
  land(g, "Between");
  talk(g, atLanding(g));
  for (const c of locals.slice(1)) {
    land(g, c.island);
    expect(talk(g, "visit")).toContain("FREE FRUNKLE");
  }
});
it.each(["close", "press"])(
  "doesn't restore a spent button on reopening a long offer after %s",
  (how) => {
    const g = open();
    const read = (choice: number) =>
      expect(obey(g, { type: "conversation", scene: "read", choice })).toEqual([]);
    read(0);
    read(1);
    if (how === "close") obey(g, { type: "conversation", scene: "close" });
    else answer(g, "Between", 2);
    read(0);
    read(1);
    expect(claimCards(copy(g))[0]?.button).toBeUndefined();
  },
);

it("keeps four seas' claims and perks on the same chart through a reload", () => {
  const g = open();
  const { islands, landmarks } = g.world;
  expect(new Set(islands.map((i) => i.id)).size).toBe(islands.length);
  expect(new Set(landmarks.map((l) => l.id)).size).toBe(landmarks.length);
  expect(landmarks.find((l) => l.id === "orchard")?.island).toBe(land(g, "Slice"));
  answer(g, "Between");
  for (const host of ["Blankograd", "Twisted Pines Inn", "Well Away"]) {
    const id = land(g, host);
    const region = landOf(g, id).region;
    const shores = islands.filter((i) => i.region === region && i.id !== id);
    expect(shores).toHaveLength(8);
    for (const shore of shores) takeIsland(g, shore.id, "agreement");
    if (host === "Blankograd") {
      answer(g, host, 1);
      for (const stop of ["Nul", "Kopirka", "Pechat"]) {
        land(g, stop);
        answer(g, host);
      }
    } else answer(g, host, host === "Well Away" ? 1 : 0);
  }
  const back = copy(g);
  expect(back.holdings).toHaveLength(36);
  expect(
    perksOf(back)
      .map((p) => p.name)
      .sort(),
  ).toEqual(["Common Enemy", "Firebrand", "Second Wind", "Skeptic"]);
});

it("records Pechat and Magda's foreign visit once on the same anchoring", () => {
  const g = open();
  answer(g, "Between");
  const id = land(g, "Pechat");
  g.region = landOf(g, id).region;
  const entry = SEA_CLAIMS.find((s) => s.sea === "Kopekiya");
  if (!entry?.onAnchor) throw Error("missing anchor hook");
  const anchor = vi.spyOn(entry, "onAnchor");
  try {
    const events = obey(g, { type: "anchor", down: true });
    expect(anchor).toHaveBeenCalledTimes(1);
    expect(
      events.filter((e) => e.type === "claim-log" && e.text.includes("APPROVED")),
    ).toHaveLength(1);
    const back = copy(g);
    expect(back.seas[sea]?.facts[`met${id}`]).toBe(1);
    expect(back.seas.Kopekiya?.facts[`visit${id}`]).toBe(true);
    expect(atLanding(back)).toBe("ashore");
    expect(atSea(back)).not.toBe("ashore");
  } finally {
    anchor.mockRestore();
  }
});

it("withholds Lady Saelind's answer until the goblins have spoken too", () => {
  const g = start();
  const id = land(g, "Evermore");
  talk(g, atLanding(g));
  answer(g, "Evermore");
  for (const name of ["Downstairs", "Evermore", "Hushabye"]) {
    land(g, name);
    talk(g, "visit");
  }
  land(g, "Evermore");
  expect(claimCards(copy(g)).some((c) => c.island === id)).toBe(false);
});

it("stops new patrols after taking Magda's job even with foreign hands aboard", () => {
  const g = open();
  answer(g, "Between");
  talk(g, atSea(g));
  const hand = g.ship.logbook?.crew[0];
  if (!hand) throw Error("no hand");
  hand.origin = land(g, "Prompt");
  g.ship.anchored = false;
  for (let n = 0; n < 4; n++) {
    g.tick += ticksIn(rules.patrolDays);
    step(g, []);
    expect(g.seas[sea]?.facts.patrol).toBeUndefined();
  }
});

it("requires Magda's job in writing after Handrail", () => {
  const g = open();
  winRide(g, 0);
  visitIsland(g, "Between");
  answer(g, "Between");
  const saved = copy(g);
  expect(saved.seas[sea]?.settled).toBeNull();
  expect(claimCards(saved)[0]?.card.choices[0].says).toContain("Sign");
  answer(saved, "Between");
  expect(copy(saved).seas[sea]?.facts.end).toBe("job");
});

it("gives Magda tougher armour after Handrail", () => {
  const g = open();
  winRide(g, 0);
  visitIsland(g, "Between");
  answer(g, "Between", 1);
  const saved = copy(g);
  const foe = saved.boats.find((b) => b.id === saved.seas[sea]?.facts.foe);
  expect(foe?.ship.gear).toContain("strakes");
});

it("reopens an old unsigned job reply on Magda's new terms", () => {
  const g = open();
  winRide(g, 0);
  const island = visitIsland(g, "Between").id;
  g.claims.reply = { island, step: "conflict", choice: 0 };
  const back = copy(g);
  expect(back.claims.reply).toBeNull();
  expect(back.seas[sea]?.settled).toBeNull();
  g.claims.reply.choice = 99;
  expect(() => copy(g)).toThrow(/reply/);
});

it("skips Saelind's letter after the Callers take her", () => {
  const g = win();
  const curfew = land(g, "Curfew");
  g.region = landOf(g, curfew).region;
  takeIsland(g, curfew, "agreement");
  talk(g, "visit", 1);
  land(g, "Glare");
  for (const label of [
    "Sit down",
    "Lady Saelind",
    "Finish the list",
    "Give them the list",
    "Send the list",
  ]) {
    const card = claimCards(g).find((c) => c.step === "conflict");
    if (!card) throw Error("missing list");
    answer(
      g,
      "Glare",
      card.card.choices.findIndex((a) => a.says === label),
    );
  }
  g.region = landOf(g, land(g, "Arcadia")).region;
  for (const phrase of ["bins", "towel", "ladder"]) {
    g.tick += ticksIn(rules.letterDays);
    expect(talk(g, atSea(g))).toContain(phrase);
  }
});
