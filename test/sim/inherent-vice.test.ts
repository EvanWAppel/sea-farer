import { expect, it } from "vitest";
import { contactOn, faceForSpeaker } from "../../src/app/contact";
import { testSeas } from "../../src/app/testing";
import { GOODS } from "../../src/content/goods";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { embarkInSea, type Game, obey } from "../../src/sim/game";
import { holdingOn, takeIsland, waysOnto } from "../../src/sim/holdings";
import { termsFor } from "../../src/sim/market";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf } from "../../src/sim/sea-memory";
import { finishTalk, talkFor } from "../../src/sim/sea-talk";
import { wall } from "../../src/sim/seas/inherent-vice";
import { ticksIn } from "../../src/sim/state";
import { atSea, conversation } from "../../src/sim/ur-people";
import { anchorBy } from "../helpers/game";
import { revolt } from "../helpers/holdings";

const sea = "Inherent Vice";
function start() {
  const place = testSeas().find((r) => r.name === sea);
  if (!place) throw Error("missing deep start");
  return embarkInSea("Dock", place.id);
}
const copy = (g: Game) => parseSave(writeSave(g), g.testing);
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  anchorBy(g, i);
  g.region = i.region;
  return i.id;
}
function card(g: Game, name: string) {
  const id = g.world.islands.find((i) => i.name === name)?.id;
  const c = claimCards(g).find((c) => c.island === id);
  if (!c) throw Error(name);
  return c;
}
function answer(g: Game, name: string, label: string) {
  const c = card(g, name);
  const choice = c.card.choices.findIndex((a) => a.says === label);
  expect(choice, label).toBeGreaterThanOrEqual(0);
  const cmd = { type: "respond", island: c.island, step: c.step, choice } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, cmd);
  }
  expect(events).not.toContainEqual(expect.objectContaining({ type: "refused" }));
  return events;
}
it("offers a deep start with a frigate and two shores, even on an older chart", () => {
  const g = start();
  const region = g.world.regions.find((r) => r.id === g.region);
  if (!region) throw Error("missing sea");
  expect(region.ring).toBe("deep");
  expect(g.ship.kind).toBe("frigate");
  const names = (g: Game) =>
    g.world.islands
      .filter((i) => i.region === g.region)
      .map((i) => i.name)
      .sort();
  expect(names(g)).toEqual(["Alibi", "Motive"]);
  region.name = "Gulf of Second Opinions";
  g.world.islands.reverse();
  for (const i of g.world.islands) if (i.region === region.id) i.name = `Old ${i.id}`;
  expect(names(copy(g))).toEqual(["Alibi", "Motive"]);
});
it("keeps the office open but won't call the meeting after Motive revolts", () => {
  const g = start();
  const id = land(g, "Motive");
  takeIsland(g, id, "agreement");
  land(g, "Alibi");
  const choices = (g: Game) => card(g, "Alibi").card.choices.map((a) => a.says);
  expect(choices(g)).toContain("Call everyone in");
  revolt(g, id);
  const h = copy(g);
  expect(choices(h)).not.toContain("Call everyone in");
  takeIsland(h, id, "agreement");
  expect(choices(h)).toContain("Call everyone in");
});
it("keeps clues optional, lets wrong answers repeat, and saves mid-case", () => {
  let g = start();
  const host = land(g, "Alibi");
  const ask = (s: string) => answer(g, "Alibi", s);
  expect(card(g, "Alibi").card.choices.map((a) => a.says)).not.toContain("Call everyone in");
  ask("The wall");
  expect(card(g, "Alibi").card.text).toContain("FREE FRUNKLE");
  expect(card(g, "Alibi").card.text).not.toContain("COAT FOUND");
  ask("Back");
  const id = land(g, "Motive");
  answer(g, "Motive", "Watch the street");
  answer(g, "Motive", "The last door on the left");
  expect(card(g, "Motive").card.turns?.length).toBeGreaterThan(1);
  obey(g, { type: "conversation", scene: "read", island: id, choice: 1 });
  g = copy(g);
  expect(g.memory.read?.turn).toBe(1);
  answer(g, "Motive", "Build a room");
  expect(holdingOn(g, id)).toBeDefined();
  expect(g.claims.conflicts).toEqual([{ island: host, result: null }]);
  land(g, "Alibi");
  ask("Call everyone in");
  expect(card(g, "Alibi").card.speaker?.portrait).toBe("contacts/inherent-vice/room.jpg");
  const wrong = card(g, "Alibi").card.choices.filter((c) => c.after?.includes("Who's next?"));
  expect(wrong).toHaveLength(7);
  for (const a of wrong) {
    expect(a.who?.portrait).toMatch(/^contacts\/inherent-vice\/[a-z-]+\.jpg$/);
    expect(a.after).toContain("Lucky\tI knew it.");
    ask(a.says);
    ask(a.says);
    expect(holdingOn(g, host)).toBeFalsy();
  }
  expect(copy(g).seas[sea]?.seen).toBe(true);
});
it("shows Walt's room and both endings of the case on their replies", () => {
  const g = start();
  function picture(g: Game, island: string, says: string, file: string) {
    const c = card(g, island);
    const choice = c.card.choices.findIndex((a) => a.says === says);
    const cmd = { type: "respond", island: c.island, step: c.step, choice } as const;
    expect(obey(g, cmd), says).toEqual([]);
    expect(g.claims.reply).toMatchObject({ choice });
    expect.soft(card(copy(g), island).card.choices[choice], says).toMatchObject({
      after: expect.any(String),
      picture: {
        path: `outcomes/inherent-vice/${file}.jpg`,
        description: expect.stringMatching(/\S/),
      },
    });
  }
  land(g, "Motive");
  answer(g, "Motive", "Watch the street");
  answer(g, "Motive", "The last door on the left");
  picture(g, "Motive", "Build a room", "walt");
  answer(g, "Motive", "Build a room");
  land(g, "Alibi");
  answer(g, "Alibi", "Call everyone in");
  answer(g, "Alibi", "Dot · By the coffee");
  picture(copy(g), "Alibi", "Tell him", "partners");
  picture(g, "Alibi", "Keep her secret", "coat");
});
for (const end of ["Tell him", "Keep her secret"])
  it(`saves the choice and awards just one perk: ${end}`, () => {
    const g = start();
    takeIsland(g, land(g, "Motive"), "agreement");
    const id = land(g, "Alibi");
    answer(g, "Alibi", "Call everyone in");
    answer(g, "Alibi", "Dot · By the coffee");
    answer(g, "Alibi", "Later");
    const loaded = copy(g);
    answer(loaded, "Alibi", "On the landing");
    answer(loaded, "Alibi", end);
    expect(holdingOn(loaded, id)).toBeTruthy();
    expect(perksOf(copy(loaded)).map((p) => p.name)).toEqual([
      end === "Tell him" ? "Case Closed" : "Open Question",
    ]);
  });
it("spends the flash and the night once and leaves the room open", () => {
  const g = start();
  takeIsland(g, land(g, "Motive"), "force");
  land(g, "Alibi");
  const ask = (s: string) => answer(g, "Alibi", s);
  ask("Call everyone in");
  expect(card(g, "Alibi").card.speaker?.portrait).toBe("contacts/inherent-vice/room-hurt.jpg");
  const before = g.tick;
  ask("I DID IT");
  expect(g.tick).toBeGreaterThan(before);
  expect(copy(g).seas[sea]?.pressed).toBe(true);
  expect(g.claims.conflicts[0]?.result).toBeNull();
  expect(card(g, "Alibi").button).toBeUndefined();
  expect(card(g, "Alibi").card.text).toContain("beach");
  ask("Back to the office");
  expect(card(g, "Alibi").card.text).toContain("weather");
  ask("Go on");
  expect(card(g, "Alibi").card.text).toContain("kind of you");
  ask("Go on");
  expect(card(g, "Alibi").button).toBeUndefined();
  expect(card(g, "Alibi").card.choices).toHaveLength(9);
  land(g, "Motive");
  expect(card(g, "Motive").card.text).toContain("jail");
  answer(g, "Motive", "Go on");
  expect(card(g, "Motive").card.text).toContain("black eye");
  expect(card(g, "Motive").card.speaker?.portrait).toBe("contacts/inherent-vice/magnus-hurt.jpg");
  expect(contactOn(g, land(g, "Motive"))).toMatchObject({
    hurt: "contacts/inherent-vice/magnus-hurt.jpg",
  });
});
it("keeps the office exchange optional and lets the player read the case in any order", () => {
  const g = start();
  land(g, "Alibi");
  expect(card(g, "Alibi").card.speaker?.portrait).toBe("contacts/inherent-vice/office.jpg");
  for (const [place, portrait] of [
    ["In the street", "street"],
    ["The next desk", "dot"],
  ] as const) {
    answer(g, "Alibi", place);
    expect(card(g, "Alibi").card.speaker?.portrait).toBe(`contacts/inherent-vice/${portrait}.jpg`);
    answer(g, "Alibi", "Back");
  }
  for (const s of ["The letter", "The description", "Petty cash", "The case file", "Insurance"]) {
    answer(g, "Alibi", s);
    expect(card(g, "Alibi").card.choices[0]?.says).toBe("Back");
    answer(g, "Alibi", "Back");
  }
  for (const s of [
    "Describe her",
    "What does that mean?",
    "What?",
    "I'm still not getting it.",
    "What is that?",
    "Did you tell her that?",
  ])
    answer(g, "Alibi", s);
  expect(card(copy(g), "Alibi").card.turns?.at(-1)).toBe("Who said that?");
});
it("honours a host already held before the case was written without giving a second ship", () => {
  const g = start();
  const region = g.world.regions[g.region];
  if (!region) throw Error("missing deep sea");
  region.name = "Gulf of Second Opinions";
  for (const i of g.world.islands.filter((i) => i.region === g.region)) {
    i.name = `Old ${i.id}`;
    takeIsland(g, i.id, "force");
  }
  const saved = copy(copy(g));
  expect(saved.holdings).toHaveLength(2);
  land(saved, "Alibi");
  answer(saved, "Alibi", "Call everyone in");
  answer(saved, "Alibi", "Dot · By the coffee");
  answer(saved, "Alibi", "Tell him");
  expect(copy(saved).holdings).toHaveLength(2);
});

function settle(end: string) {
  const g = start();
  const host = land(g, "Alibi");
  expect(waysOnto(g, host)).toEqual([]);
  takeIsland(g, land(g, "Motive"), "agreement");
  land(g, "Alibi");
  answer(g, "Alibi", "Call everyone in");
  answer(g, "Alibi", "Dot · By the coffee");
  answer(g, "Alibi", end);
  return copy(g);
}
it("finds one lead in a sea, bills it once after a delay and keeps the next sea available", () => {
  for (const label of ["Find a buyer", "Find a part", "Ask about the contact"]) {
    const g = settle("Tell him");
    land(g, "Sapog");
    const lead = card(g, "Alibi").card.choices.find((a) => a.says === label);
    expect(lead?.after).toContain("atmosphere");
    answer(g, "Alibi", label);
    expect(
      claimCards(copy(g)).some(
        (c) => c.island === g.world.islands.find((i) => i.name === "Alibi")?.id,
      ),
    ).toBe(false);
    land(g, "Tinder");
    expect(card(g, "Alibi").card.choices.map((a) => a.says)).toContain(label);
    const coin = g.coin;
    g.tick += ticksIn(3);
    expect(passClaims(g)).toContainEqual(
      expect.objectContaining({ text: expect.stringContaining("nine coins") }),
    );
    passClaims(g);
    expect(g.coin).toBe(coin - 9);
  }
});
it("collects the unpaid part of Lucky's nine coins after a save", () => {
  let g = settle("Tell him");
  land(g, "Sapog");
  answer(g, "Alibi", "Find a buyer");
  g.coin = 4;
  g.tick += ticksIn(3);
  passClaims(g);
  expect(g.coin).toBe(0);
  g = copy(g);
  g.coin += 8;
  passClaims(g);
  expect(g.coin).toBe(3);
  passClaims(g);
  expect(g.coin).toBe(3);
});
it("carries the extra hand abroad without a berth and remembers visits, terms and pay", () => {
  const g = settle("Keep her secret");
  const n = g.people.length;
  const port = g.world.ports.find((port) =>
    g.world.islands.some((i) => i.id === port.island && i.name === "Slukh"),
  );
  if (!port) throw Error("need port");
  const at = g.world.islands.find((i) => i.id === port.island);
  if (!at) throw Error("need shore");
  land(g, at.name);
  const events = obey(g, { type: "anchor", down: true });
  expect(events).toContainEqual(
    expect.objectContaining({ type: "claim-log", text: expect.stringContaining("Dot") }),
  );
  expect(termsFor(g, port).cut).toBeDefined();
  const coin = g.coin;
  g.tick += ticksIn(1);
  passClaims(g);
  expect(g.coin).toBe(coin - 3);
  obey(g, { type: "anchor", down: false });
  expect(talkFor(g, "aboard")?.speech.lines.join(" ")).toContain("Nice barrel.");
  const before = g.tick,
    food = g.ship.hold.provisions;
  finishTalk(g, "aboard", null);
  expect(g.tick).toBeGreaterThan(before);
  expect(g.ship.hold.provisions).toBe(food - 1);
  expect(talkFor(copy(g), "aboard")).toBeUndefined();
  expect(g.people.length).toBe(n);
});
it("fits a level-gated canvas on Motive", () => {
  const g = start();
  land(g, "Motive");
  const cmd = { type: "sea-buy", item: "false-front" } as const;
  expect(obey(g, cmd)).toEqual([{ type: "refused", why: "level" }]);
  g.xp = xpFor(7);
  expect(obey(g, cmd)[0]?.type).toBe("claim-log");
  expect(obey(copy(g), cmd)).toEqual([{ type: "refused", why: "fitted" }]);
});

it("pins only events that happened, with no extra pin for a victory by force", () => {
  const g = start();
  function event(name: string, result: string) {
    const region = g.world.regions.find((r) => r.name === name);
    const island = g.world.islands.find((i) => i.region === region?.id);
    if (!island) throw Error(name);
    g.claims.conflicts.push({ island: island.id, result });
  }
  expect(wall(g)).toHaveLength(1);
  event("Ur-Gamesh", "kept");
  event("Greenwood", "beaten");
  event("The Afterglow", "on");
  event("The Bleeding Edge", "rail");
  event("Kopekiya", "forged");
  g.seas["Mai Tai Town"] = { ...blankSea(), facts: { mixed: true } };
  expect(wall(g).map((c) => c.split(" · ")[0])).toEqual([
    "FREE FRUNKLE",
    "TRAVELLERS STILL MISSING",
    "SHOES DEFINED",
    "BARTENDER LAST SEEN WEEPING",
    "EDGE: A STATEMENT",
  ]);
  g.claims.conflicts = [];
  event("Ur-Gamesh", "burned");
  event("Greenwood", "skelly");
  event("The Afterglow", "off");
  expect(wall(g).map((c) => c.split(" · ")[0])).toEqual([
    "FREE FRUNKLE",
    "NINE TEMPLES GONE",
    "BARTENDER LAST SEEN WEEPING",
    "AGENT DIES IN BED",
    "COAT FOUND",
  ]);
});

it("brings the first passer-by back from a save and spends an unanswered flash", () => {
  const g = start();
  land(g, "Alibi");
  expect(atSea(g)).toBe("ashore");
  obey(g, { type: "conversation", scene: "ashore" });
  expect(conversation(g)?.text).toContain("Keep her straight.");
  obey(g, { type: "conversation", scene: "next" });
  obey(g, { type: "conversation", scene: "next", choice: 0 });
  const after = copy(g);
  expect(conversation(after)?.text).toBe("Sure it isn't, Dock.");
  expect(faceForSpeaker(after, "A passer-by")?.person.portrait).toBe(
    "contacts/inherent-vice/passer.jpg",
  );
  obey(after, { type: "conversation", scene: "next" });
  const motive = land(after, "Motive");
  obey(after, { type: "claim", how: "agreement" });
  expect(holdingOn(after, motive)).toBeTruthy();
  const host = land(after, "Alibi");
  answer(after, "Alibi", "Call everyone in");
  expect(card(after, "Alibi").button?.says).toBe("I DID IT");
  obey(after, { type: "conversation", scene: "read", island: host });
  obey(after, { type: "conversation", scene: "close" });
  expect(card(copy(after), "Alibi").button).toBeUndefined();
  expect(contactOn(after, host)?.portrait).toBe("contacts/inherent-vice/lucky.jpg");
});
it("rejects impossible saved pages and perk combinations", () => {
  const g = settle("Tell him");
  const f = g.seas[sea]?.facts;
  if (!f) throw Error(sea);
  f.page = "unknown";
  expect(() => copy(g)).toThrow(/seas/);
  f.page = "office";
  f.end = "open";
  expect(() => copy(g)).toThrow(/seas/);
});

it("pins a discovery at The Pile before the chase", () => {
  const g = start();
  const pile = land(g, "The Pile");
  g.seas["The Afterglow"] = { ...blankSea(), answers: { [pile]: 0 } };
  expect(wall(g).join(" ")).toContain("COAT FOUND");
});

it("fits the scene, greeting and each turn on Motive and charges real timber", () => {
  const g = { ...start(), testing: false };
  // An ordinary voyage already in the deep keeps access without the test game's gifts.
  Object.assign(g.deep, { order: [], sent: false, legacy: true });
  const id = land(g, "Motive");
  const c = card(g, "Motive");
  const first = [
    c.card.scene,
    c.card.speaker ? undefined : contactOn(g, id)?.line,
    c.card.turns?.[0] ?? c.card.text,
  ]
    .filter(Boolean)
    .join(" ");
  expect(first.split(/\s+/).length).toBeLessThanOrEqual(62);
  answer(g, "Motive", "Watch the street");
  answer(g, "Motive", "The last door on the left");
  const { card: meeting } = card(g, "Motive");
  for (const [i, turn] of (meeting.turns ?? []).entries()) {
    const text = i === 0 && meeting.scene ? `${meeting.scene} ${turn}` : turn;
    expect(text.split(/\s+/).length).toBeLessThanOrEqual(62);
  }

  g.ship.hold.timber = 0;
  const build = { type: "respond", island: id, step: 2, choice: 0 } as const;
  expect(obey(g, build)).toEqual([{ type: "refused", why: "short" }]);
  g.ship.hold.timber = 8;
  obey(g, build);
  expect(holdingOn(g, id)).toBeFalsy();
  obey(g, build);
  expect(g.ship.hold.timber).toBe(0);
  expect(holdingOn(g, id)).toBeTruthy();
});

it("finds a buyer for cargo aboard, and names the current errand", () => {
  const g = settle("Tell him");
  land(g, "Sapog");
  const wanted = g.world.ports.find((port) => port.lacks.some((good) => good !== "provisions"));
  const good = wanted?.lacks.find((good) => good !== "provisions");
  if (!good) throw Error("missing buyer");
  g.ship.hold.provisions = 0;
  g.ship.hold.oil = 0;
  g.ship.hold[good] = 1;
  const offers = card(g, "Alibi").card.choices;
  expect(offers.find((a) => a.says === "Find a buyer")?.after).toContain(GOODS[good].name);
  const job = card(g, "Sapog").card.choices[0].says;
  expect(offers.find((a) => a.says === "Ask about the contact")?.after).toContain(job);
});

it("leaves the pilot at the pier after the warning on the way in", () => {
  const g = start();
  land(g, "Alibi");
  expect(talkFor(g, "ashore")?.speech.lines[0]).toContain("Keep her straight.");
  finishTalk(g, "ashore", null);
  const h = copy(g);
  answer(h, "Alibi", "The pier");
  expect(card(h, "Alibi").card.turns?.join(" ")).toContain("Hod");
});
