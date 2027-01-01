import { expect, it } from "vitest";
import { contactOn, faceForSpeaker } from "../../src/app/contact";
import { newsOf } from "../../src/app/news";
import { testSeas } from "../../src/app/testing";
import { speechTurns } from "../../src/content/claiming";
import { greetingFor } from "../../src/content/reception";
import { united } from "../../src/content/seas";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { embark, embarkInSea, type Game, obey } from "../../src/sim/game";
import { holdingOn, takeIsland } from "../../src/sim/holdings";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf } from "../../src/sim/sea-memory";
import { visitTalk } from "../../src/sim/sea-talk";
import { banks, parade } from "../../src/sim/seas/the-united";
import { passHoldings } from "../../src/sim/stability";
import { ticksIn } from "../../src/sim/state";
import { atSea, conversation } from "../../src/sim/ur-people";
import { islandById } from "../../src/sim/world";
import { anchorBy } from "../helpers/game";
import { required, waitAtDatum } from "../helpers/the-united";

const name = "The United";
it("keeps one portrait per island and uses the postwoman's own line when she gets her name back", () => {
  const people = required(united.contacts);
  expect(new Set(people.map((c) => c.portrait)).size).toBe(10);
  for (const person of people) {
    expect(person.portrait).toMatch(/^contacts\/the-united\/[a-z-]+\.jpg$/);
    expect(person.description).toBeTruthy();
  }
  expect(greetingFor("Marisol", "warm")).toEqual({ line: "", tile: null });
});
it("shows the girl on the United quay and Nadia at the hatch", () => {
  const g = begin();
  expect(faceForSpeaker(g, "The quay")?.person.portrait).toBe("contacts/the-united/girl.jpg");
  expect(faceForSpeaker(g, "Nadia")?.person.portrait).toBe("contacts/the-united/nadia.jpg");
  expect(faceForSpeaker(embark("other quay"), "The quay")).toBeNull();
});
it("starts in the Bureau's inner sea with ten islands and Datum as its seat", () => {
  const game = embark("poster");
  const seat = game.powers.find((p) => p.id === "bureau")?.seat;
  if (seat == null) throw Error("missing Bureau");
  const datum = islandById(game.world, seat);
  const sea = game.world.regions[datum.region];
  const lands = game.world.islands.filter((i) => i.region === datum.region);
  expect(sea).toMatchObject({ name, ring: "inner" });
  expect(datum.name).toBe("Datum");
  expect(lands).toHaveLength(10);
  expect(testSeas().slice(11)).toContainEqual(expect.objectContaining({ name, id: datum.region }));
  expect(embarkInSea("poster", datum.region).region).toBe(datum.region);
});

function begin() {
  const sea = testSeas().find((s) => s.name === name);
  if (!sea) throw Error(name);
  const g = embarkInSea("usual", sea.id);
  g.memory.introduced = true;
  return g;
}
function land(g: Game, n: string) {
  const i = g.world.islands.find((i) => i.name === n);
  if (!i) throw Error(n);
  return i;
}
function at(g: Game, n: string) {
  const i = land(g, n);
  anchorBy(g, i);
  g.region = i.region;
  return i.id;
}
const copy = (g: Game) => parseSave(writeSave(g), true);
function answer(g: Game, label?: string) {
  const c = claimCards(g)[0];
  if (!c) throw Error("missing offer");
  const choice = label ? c.card.choices.findIndex((a) => a.says === label) : 0;
  const command = { type: "respond", island: c.island, step: c.step, choice } as const;
  let events = obey(g, command);
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, command);
  }
  expect(events[0]?.type).not.toBe("refused");
  return events;
}
const names = [
  "Overtime",
  "Perspective",
  "Engaged",
  "Personal Best",
  "Bonifaz",
  "Ovation",
  "Row C",
  "Pillbox",
];
it.each([0, 1])("saves and finishes or skips applause once, choice %i", (choice) => {
  let g = begin();
  at(g, "Datum");
  expect(atSea(g)).toBe("ashore");
  obey(g, { type: "conversation", scene: "ashore" });
  expect(conversation(g)?.text).toContain("clapping");
  obey(g, { type: "conversation", scene: "next", choice });
  g = copy(g);
  expect(!!conversation(g)).toBe(!choice);
  let lines = "";
  while (conversation(g)) {
    lines += conversation(g)?.text;
    obey(g, { type: "conversation", scene: "next" });
  }
  if (!choice) expect(lines).toContain("bollard");
  at(g, "Overtime");
  expect(atSea(g)).toBeNull();
});
it("plays every errand, the endless chairs and the vote once", () => {
  const g = begin();
  at(g, "Vacancies");
  expect(claimCards(g)).toHaveLength(0);
  for (const n of names) {
    const id = at(g, n);
    const before = contactOn(g, id);
    for (let round = 0; round < 8 && !holdingOn(g, id); round++) answer(g);
    expect(holdingOn(g, id), n).toBeTruthy();
    expect(contactOn(g, id)?.line).not.toBe(before?.line);
    if (n === "Bonifaz")
      expect(contactOn(g, id)).toMatchObject({
        name: "Marisol",
        portrait: "contacts/the-united/marisol.jpg",
      });
  }
  const id = at(g, "Vacancies");
  expect(g.claims.conflicts).toHaveLength(0);
  answer(g, "THERE'S ONLY ONE CHAIR");
  expect(holdingOn(g, id)).toBeNull();
  expect(claimCards(copy(g))[0]?.button).toBeUndefined();
  expect(claimCards(g)[0]?.card.choices[0]?.after).toContain("FRUNKLE");
  answer(g);
  expect(visitTalk(g)?.speech.lines.join(" ")).toContain("going round");
  expect(copy(g).claims.conflicts).toEqual([{ island: land(g, "Datum").id, result: null }]);
});
it("consumes the stamped form and the jar once, retaining ordinary routes", () => {
  const g = begin();
  for (const [n, sea, key, label] of [
    ["Engaged", "Kopekiya", "blank", "Use the form"],
    ["Row C", "The Bleeding Edge", "silence", "Open the jar"],
  ] as const) {
    const id = at(g, n);
    expect(claimCards(g)[0]?.card.choices.map((a) => a.says)).not.toContain(label);
    const m = blankSea();
    g.seas[sea] = m;
    m.facts[key] = true;
    expect(answer(g, label)).toContainEqual(expect.objectContaining({ type: "claim-log" }));
    expect(m.facts[key]).toBeUndefined();
    expect(holdingOn(copy(g), id)).toBeTruthy();
  }
});
it("keeps Smudge until tomorrow and restarts a spotted whisper", () => {
  const g = begin();
  const id = at(g, "Perspective");
  answer(g, "Praise him");
  expect(holdingOn(g, id)).toBeNull();
  expect(claimCards(g)).toHaveLength(0);
  g.tick += ticksIn(1);
  expect(claimCards(g)[0]?.island).toBe(id);
  at(g, "Row C");
  answer(g);
  answer(g, "Pass it while he looks");
  expect(claimCards(g)[0]?.step).toBe(0);
});
function nine() {
  const g = begin();
  for (const n of ["Vacancies", ...names])
    takeIsland(g, land(g, n).id, n === "Overtime" ? "force" : "agreement");
  at(g, "Vacancies");
  expect(visitTalk(g)?.speech.lines.join(" ")).toContain("FRUNKLE");
  return g;
}
it.each([
  ["Plain Soundings", "plain-soundings"],
  ["Never Better", "never-better"],
])("shows the picture for %s on the reply at Datum", (label, file) => {
  const game = nine();
  waitAtDatum(game, at(game, "Datum"));
  const g = copy(game);
  const { island, step, card } = required(claimCards(g)[0]);
  const choice = card.choices.findIndex((a) => a.says === label);
  obey(g, { type: "respond", island, step, choice });
  expect(g.claims.reply).toEqual({ island, step, choice });
  expect(claimCards(g)[0]?.card.choices[choice]?.picture).toMatchObject({
    path: `outcomes/the-united/${file}.jpg`,
    description: expect.stringMatching(/\S/),
  });
});
it.each(["Plain Soundings", "Never Better"])(
  "takes Datum before deciding on %s and saves both stages",
  (ending) => {
    let g = nine();
    answer(g, "Not yet");
    expect(g.claims.conflicts[0]?.result).toBeNull();
    answer(g, "Show the flag");
    const s = required(g.world.regions[g.region]);
    Object.assign(g.ship, { anchored: false, x: s.x + 400, y: s.y + 400 });
    passClaims(g);
    expect(g.seas[name]?.facts.grounded).toBe(1);
    g.tick += ticksIn(1);
    expect(
      passClaims(g).some((e) => e.type === "claim-log" && e.text.includes("Minister for Fish")),
    ).toBe(true);
    g = copy(g);
    answer(g, "Show the flag");
    Object.assign(g.ship, { x: s.x + 1200, y: s.y - 800 });
    passClaims(g);
    expect(g.seas[name]?.facts.grounded).toBe(2);
    const id = at(g, "Datum");
    answer(g, "Go to the office");
    expect(holdingOn(g, id)).toBeTruthy();
    expect(g.powers.find((p) => p.id === "bureau")?.seat).toBeNull();
    expect(perksOf(g)).toHaveLength(0);
    g = copy(g);
    expect(contactOn(g, id)).toMatchObject({
      name: "Serafina",
      portrait: "contacts/the-united/serafina.jpg",
    });
    Object.assign(required(g.holdings[0]), { stage: "grumbling", stability: 15 });
    answer(g, ending);
    g = copy(g);
    if (ending === "Never Better") expect(g.holdings.every((h) => h.stage === "calm")).toBe(true);
    expect(perksOf(g).map((p) => p.name)).toEqual([ending]);
    expect(claimCards(g)).toHaveLength(0);
    const other = required(
      g.world.islands.find(
        (i) =>
          i.region !== g.region && i.id !== g.home && g.world.regions[i.region]?.ring === "rim",
      ),
    );
    takeIsland(g, other.id, "agreement");
    const h = required(holdingOn(g, other.id));
    h.stability = 1;
    passHoldings(g, 1);
    const news = newsOf(g, [{ type: "holding-hungry", island: other.id }]);
    if (ending === "Never Better") {
      expect(h.stage).toBe("calm");
      expect(news.text).toContain("Official");
      expect(news.text).toContain("Everybody is slimmer.");
      at(g, other.name);
      expect(newsOf(g, [{ type: "holding-hungry", island: other.id }]).text).not.toContain(
        "Official",
      );
    } else expect(news.text).not.toContain("Official");
  },
);

it("grounds only one ship while the chase stays on the same bank", () => {
  const g = nine();
  answer(g, "Show the flag");
  const s = required(g.world.regions[g.region]);
  Object.assign(g.ship, { anchored: false, x: s.x + 400, y: s.y + 400 });
  for (let t = 0; t < 4; t++) {
    g.tick++;
    passClaims(g);
    expect(g.seas[name]?.facts.grounded).toBe(1);
  }
  expect(copy(g).seas[name]?.facts.grounded).toBe(1);
});
it("warns before the six foot bank, then runs aground and gets clear", () => {
  const g = begin(),
    sea = required(g.world.regions[g.region]);
  const bank = required(banks(sea).find((b) => b.feet === 6));
  Object.assign(g.ship, { x: bank.x, y: bank.y + 300 });
  expect(passClaims(g)).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("6 ft") }),
  );
  expect(g.ship.hull).toBe(100);
  g.ship.y = bank.y + 100;
  passClaims(g);
  expect(g.ship.hull).toBeLessThan(100);
  const hull = g.ship.hull;
  passClaims(g);
  expect(g.ship.hull).toBe(hull);
});
it("waves a Bureaucrat past and spends most of a day turning after anybody else", () => {
  const g = begin(),
    sea = required(g.world.regions[g.region]);
  const lead = required(parade(g, sea)[0]);
  Object.assign(g.ship, lead);
  g.claims.conflicts.push({ island: land(g, "Blankograd").id, result: "organized" });
  expect(passClaims(g)).toContainEqual({
    type: "claim-log",
    text: "The Bureau's parade waves you through.",
  });
  expect(g.seas[name]?.facts.turn).toBeUndefined();
  g.claims.conflicts = [];
  passClaims(g);
  expect(g.seas[name]?.facts.turn).toBeGreaterThan(g.tick + ticksIn(0.5));
  g.tick = Number(g.seas[name]?.facts.turn);
  g.ship.x += 500;
  passClaims(g);
  expect(g.ship.hull).toBe(100);
  expect(g.seas[name]?.facts.pursuit).toBe(true);
});
it("rejects an impossible grounding", () => {
  const g = nine();
  required(g.seas[name]).facts.grounded = 7;
  expect(() => copy(g)).toThrow(/seas/);
});
it("rejects a held Datum with no record of its conflict", () => {
  const g = begin();
  takeIsland(g, land(g, "Datum").id, "agreement");
  const state = required(g.seas[name]).facts;
  for (const b of banks(required(g.world.regions[g.region])).filter((b) => b.feet === 11))
    state[b.stuck] = true;
  Object.assign(state, { grounded: 2, won: true, office: true });
  expect(() => copy(g)).toThrow(/claim/);
});
it("keeps both home ports while their answers wait, then grants each perk once", () => {
  let g = nine();
  answer(g, "Show the flag");
  for (const b of banks(required(g.world.regions[g.region])).filter((b) => b.feet === 11)) {
    Object.assign(g.ship, { x: b.x, y: b.y, anchored: false });
    passClaims(g);
  }
  const bureau = required(g.powers.find((p) => p.id === "bureau"));
  bureau.terms.kind = "war";
  const datum = at(g, "Datum");
  answer(g, "Go to the office");
  expect(bureau.terms.kind).toBe("neutral");

  const observation = at(g, "Observation");
  g.seas["The Asylum"] = { ...blankSea(), arrived: true, facts: { clear: true } };
  for (const i of g.world.islands)
    if (i.region === g.region && i.id !== observation) takeIsland(g, i.id, "agreement");
  const staff = required(g.powers.find((p) => p.id === "attendants"));
  staff.terms.kind = "war";
  answer(g, "Read the handbook");
  expect(staff.terms.kind).toBe("war");
  g = copy(g);
  expect([bureau.seat, staff.seat]).toEqual([null, null]);
  expect(perksOf(g)).toEqual([]);
  expect(holdingOn(g, datum)).toBeTruthy();
  expect(holdingOn(g, observation)).toBeTruthy();
  const earned = g.xp;
  answer(g, "Open House");
  at(g, "Datum");
  answer(g, "Plain Soundings");
  expect(
    perksOf(copy(g))
      .map((p) => p.name)
      .sort(),
  ).toEqual(["Open House", "Plain Soundings"]);
  expect(g.xp).toBe(earned);
});
it("starts later conquests calm under Never Better", () => {
  const g = begin();
  g.seas[name] = { ...blankSea(), facts: { end: "better" } };
  const id = at(g, "Overtime");
  takeIsland(g, id, "force");
  expect(holdingOn(g, id)?.stage).toBe("calm");
});
it("keeps each reply within a turn and puts the ninth ballot in the count", () => {
  for (const p of united.problems)
    for (const step of p.steps) {
      if ("aboard" in step) continue;
      for (const answer of step.choices)
        if (answer.after) {
          expect(speechTurns([answer.after]), p.island).toHaveLength(1);
          if (p.island === "Vacancies") expect(answer.after).toContain("FREE FRUNKLE");
        }
    }
});
it("keeps a chase saveable when a claim is lost", () => {
  const g = nine();
  answer(g, "Show the flag");
  const sea = required(g.world.regions[g.region]);
  g.holdings = g.holdings.filter((h) => h.island !== land(g, "Overtime").id);
  passClaims(g);
  expect(g.seas[name]?.facts.chase).toBeUndefined();
  expect(claimCards(g).some((c) => c.step === "conflict")).toBe(false);
  expect(copy(g).seas[name]?.facts.chase).toBeUndefined();
  takeIsland(g, land(g, "Overtime").id, "agreement");
  expect(claimCards(g)[0]?.step).toBe("conflict");
  expect(g.region).toBe(sea.id);
});
it("marks both passes on Nadia’s word, saves the conversation and keeps a stocked record", () => {
  let g = begin();
  const id = at(g, "Ovation");
  g.seas[name] = { ...blankSea(), arrived: true, facts: { record: true } };
  expect(claimCards(g)[0]?.card.choices[0]?.says).toContain("laughing");
  expect(obey(g, { type: "conversation", scene: "visit" })).toEqual([]);
  expect(conversation(g)?.speaker).toBe("Nadia");
  obey(g, { type: "conversation", scene: "next" });
  g = copy(g);
  expect(conversation(g)?.text).toContain("Psst.");
  obey(g, { type: "conversation", scene: "next", choice: 2 });
  g = copy(g);
  obey(g, { type: "conversation", scene: "next" });
  for (const b of banks(required(g.world.regions[g.region])))
    expect(g.seas[name]?.facts[b.seen]).toBe(true);
  answer(g);
  answer(g);
  expect(holdingOn(g, id)).toBeTruthy();
  expect(g.seas[name]?.facts.record).toBeUndefined();
});
it("presents the actual gauge and girl's question once, even for a player who waits", () => {
  let g = nine();
  answer(g, "Show the flag");
  const sea = required(g.world.regions[g.region]);
  for (const b of banks(sea).filter((b) => b.feet === 11)) {
    Object.assign(g.ship, { x: b.x, y: b.y, anchored: false });
    passClaims(g);
  }
  at(g, "Datum");
  answer(g, "Go to the office");
  expect(claimCards(g)[0]?.card.turns?.at(-1)).toContain("counted the rungs");
  obey(g, { type: "conversation", scene: "read" });
  for (let i = 1; i <= 4; i++)
    expect(obey(g, { type: "conversation", scene: "read", choice: i })).toEqual([]);
  g = copy(g);
  expect(g.memory.read?.turn).toBe(4);
  obey(g, { type: "conversation", scene: "close" });
  expect(visitTalk(g)?.speech.lines.join(" ")).toContain("stairs");
  expect(claimCards(g)[0]?.card.turns).toEqual([expect.stringContaining("counted the rungs")]);
});
