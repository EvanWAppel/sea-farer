import { expect, it } from "vitest";
import { contactOn, faceForSpeaker } from "../../src/app/contact";
import { testSeas } from "../../src/app/testing";
import { pleasure, rules } from "../../src/content/seas/pleasure";
import { story } from "../../src/content/seas/pleasure-words";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { thePlanet } from "../../src/sim/frozen";
import { embarkInSea, type Game, obey } from "../../src/sim/game";
import { holdingOn, takeIsland, waysOnto } from "../../src/sim/holdings";
import { windIn } from "../../src/sim/relics";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { blankSea, perksOf } from "../../src/sim/sea-memory";
import { seaTools } from "../../src/sim/sea-tools";
import { pins } from "../../src/sim/seas/pleasure";
import { ticksIn } from "../../src/sim/state";
import { effectsOf } from "../../src/sim/trades";
import { salesOn } from "../../src/sim/ur-goods";
import { atLanding, atSea, conversation, type Scene } from "../../src/sim/ur-people";
import { addBoat, joinBattle } from "../helpers/fight";
import { anchorBy } from "../helpers/game";

function start(place = "Pleasure") {
  const sea = thePlanet().world.regions.find((r) => r.name === place);
  if (!sea) throw Error("Missing Pleasure");
  const g = embarkInSea("Towels", sea.id);
  g.memory.introduced = true;
  return g;
}
const copy = (g: Game) => parseSave(writeSave(g), true);
function land(g: Game, name = "Tender") {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  g.region = i.region;
  anchorBy(g, i);
  obey(g, { type: "anchor", down: true });
  return i.id;
}
function say(g: Game, scene: Scene | null, choice = 0) {
  if (!scene) throw Error("No conversation");
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const lines = [];
  while (g.memory.active) {
    const p = conversation(copy(g));
    if (!p) throw Error("missing turn");
    lines.push(p.text);
    expect(
      obey(g, { type: "conversation", scene: "next", ...(p.answers.length ? { choice } : {}) })[0]
        ?.type,
    ).not.toBe("refused");
  }
  return lines.join(" ");
}
function card(g: Game) {
  const c = claimCards(g).find((c) =>
    g.world.islands.some((i) => i.id === c.island && i.name === "Tender"),
  );
  if (!c) throw Error("No Tender card");
  return c;
}
function pick(g: Game, label: string) {
  const { island, step, card: c } = card(g);
  const choice = c.choices.findIndex((a) => a.says === label);
  if (choice < 0) throw Error(`${label} missing among ${c.choices.map((a) => a.says)}`);
  for (let turn = (g.memory.read?.turn ?? -1) + 1; turn < (c.turns?.length ?? 0); turn++)
    expect(obey(g, { type: "conversation", scene: "read", island, choice: turn })).toEqual([]);
  const cmd = { type: "respond", island, step, choice } as const;
  let e = obey(g, cmd);
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    e = obey(g, cmd);
  }
  expect(e[0]?.type).not.toBe("refused");
  return e;
}
const options = (g: Game) => card(g).card.choices.map((a) => a.says);
const read = (g: Game) => card(g).card.turns?.join(" ") ?? card(g).card.text;
function arrive(g: Game) {
  const id = land(g);
  expect(say(g, atSea(g), 1)).toContain("Is it a pie?");
  expect(say(g, atLanding(g))).toContain("We do run a class.");
  return id;
}
const rooms = [
  ["The sock room", "The barrels", "For the good water."],
  ["The bath", "The elbow", "For testing the water."],
  ["The long table", "The paper", "For the paper."],
] as const;
function solve(g: Game, order = [0, 1, 2]) {
  for (const n of order) {
    const row = rooms[n];
    if (!row) throw Error("room");
    const [room, look, thanks] = row;
    pick(g, room);
    pick(g, look);
    pick(g, "Thank you.");
    expect(read(g)).toBe("For *what?*");
    pick(g, thanks);
    expect(read(g)).toContain("The pleasure is");
    pick(g, "The front hall");
  }
}
it("starts in the deep with a frigate and only Tender", () => {
  const g = start();
  expect(g.ship.kind).toBe("frigate");
  expect(g.world.regions[g.region]?.ring).toBe("deep");
  expect(g.world.islands.filter((i) => i.region === g.region).map((i) => i.name)).toEqual([
    "Tender",
  ]);
  expect(testSeas()).toContainEqual(
    expect.objectContaining({ name: "Pleasure", id: g.region, distance: "The deep" }),
  );
});
it("shows the Order, the carpenter and the people in each room", () => {
  const g = start();
  const id = arrive(g);
  expect(contactOn(g, id)?.portrait).toBe("contacts/pleasure/agony.jpg");
  for (const [name, file] of [
    ["The Order", "order"],
    ["The carpenter", "carpenter"],
  ] as const)
    expect(faceForSpeaker(g, name)?.person.portrait).toBe(`contacts/pleasure/${file}.jpg`);
  for (const [room, file] of [
    ["The sock room", "chafe"],
    ["The bath", "tepid"],
    ["The back stairs", "twinge"],
    ["The long table", "table"],
  ] as const) {
    pick(g, room);
    const speaker = card(g).card.speaker;
    if (!speaker) throw Error(room);
    expect(speaker.portrait).toBe(`contacts/pleasure/${file}.jpg`);
    expect(speaker.description).toContain(speaker.name);
    pick(g, "The front hall");
  }
});
it.each([
  ["For the good water.", "coat", ["The sock room", "The barrels", "Thank you."]],
  ["For testing the water.", "bath", ["The bath", "The elbow", "Thank you."]],
  ["For the paper.", "table", ["The long table", "The paper", "Thank you."]],
  ["For moving up.", "table", ["The long table", "The table", "Thank you."]],
  ["Write to Clara", "letter", ["The back stairs", "About your arm"]],
  ["Thank Dame Agony", "quiet", []],
  ["Tell her", "call", []],
] as const)("shows the outcome of %s", (button, file, route) => {
  const g = start();
  const island = arrive(g);
  if (button === "Write to Clara") {
    takeIsland(g, island, "force");
    say(g, atSea(g));
  }
  if (!route.length) solve(g);
  for (const label of route) pick(g, label);
  const answer = card(g).card.choices.find((a) => a.says === button);
  const path = `outcomes/pleasure/${file}.jpg`;
  expect(answer?.picture).toEqual({ path, description: expect.any(String) });
  pick(g, button);
  if (route.length) {
    expect(card(copy(g)).card.speaker).toMatchObject({
      portrait: path,
      description: answer?.picture?.description,
    });
  } else expect(answer?.after).toBeTruthy();
});
it("keeps thank-yous behind observations, repeats the torment, and lets the bath drain", () => {
  const g = start();
  arrive(g);
  pick(g, "The sock room");
  pick(g, "Thank you.");
  expect(options(g)).not.toContain("For the good water.");
  pick(g, "For the sock.");
  expect(read(g)).toContain("Left foot");
  pick(g, "The front hall");
  pick(g, "The bath");
  expect(read(g)).not.toContain("FREE FRUNKLE");
  pick(g, "Pull the plug");
  expect(read(copy(g))).toContain("FREE FRUNKLE");
  expect(writeSave(g)).not.toContain("FREE FRUNKLE");
  pick(g, "The front hall");
  pick(g, "The back stairs");
  pick(g, "Thank you.");
  expect(read(g)).toContain("That's all right.");
  pick(g, "The front hall");
  expect(card(g).button).toBeUndefined();
});
it("doesn't offer thanks for an unseen elbow in the bath", () => {
  const g = start();
  arrive(g);
  pick(g, "The bath");
  pick(g, "Thank you.");
  expect(options(g)).not.toContain("For testing the water.");
});
it.each(rooms)(
  "returns the carpenter only when the long table stops, trying %s first",
  (room, look, thanks) => {
    const g = start();
    arrive(g);
    pick(g, room);
    pick(g, look);
    pick(g, "Thank you.");
    pick(g, thanks);
    expect(copy(g).seas.Pleasure?.facts.carpenter).toBe(room !== "The long table");
    if (room === "The long table") expect(read(copy(g))).toContain("Anybody having that soup?");
  },
);
it("leaves the carpenter aboard on departure without giving up the puzzle", () => {
  const g = start();
  arrive(g);
  expect(g.seas.Pleasure?.facts.carpenter).toBe(true);
  obey(g, { type: "anchor", down: false });
  passClaims(g);
  expect(copy(g).seas.Pleasure?.facts.carpenter).toBe(false);
});
it("keeps the carpenter aboard when the player returns to stop the long table", () => {
  const g = start();
  arrive(g);
  obey(g, { type: "anchor", down: false });
  expect(passClaims(g)).toContainEqual({
    type: "claim-log",
    text: "The carpenter is back aboard.",
  });
  land(g);
  pick(g, "The long table");
  expect(card(g).card.speaker?.portrait).toBe("contacts/pleasure/stump.jpg");
  const greeting = read(g);
  pick(g, "The paper");
  pick(g, "Thank you.");
  pick(g, "For the paper.");
  expect(read(copy(g))).not.toContain("Anybody having that soup?");
  expect(greeting).not.toContain("The carpenter");
});
it("opens a pre-fix save on Brother Stump's last turn after the carpenter left", () => {
  const g = start();
  const island = arrive(g);
  obey(g, { type: "anchor", down: false });
  passClaims(g);
  land(g);
  pick(g, "The long table");
  g.memory.read = { island, turn: 2 };
  const h = copy(g);
  expect(h.memory.read?.turn).toBe(1);
  expect(read(h)).not.toContain("The carpenter");
});
it("permits a conflict host to fall by force once and leaves its decision and save intact", () => {
  const g = start(),
    id = arrive(g);
  expect(waysOnto(g, id)).toEqual(["force"]);
  takeIsland(g, id, "force");
  expect(copy(g).claims.conflicts).toContainEqual({ island: id, result: null });
  expect(say(g, atSea(g))).toContain("east wing");
  expect(contactOn(g, id)).not.toHaveProperty("hurt");
  expect(faceForSpeaker(g, "Twinge")?.person.portrait).toBe("contacts/pleasure/twinge-sling.jpg");
  pick(g, "The back stairs");
  expect(card(g).card.speaker?.portrait).toBe("contacts/pleasure/twinge-sling.jpg");
  pick(g, "About your arm");
  pick(g, "Write to Clara");
  expect(copy(g).seas.Pleasure?.won).toEqual([id]);
  pick(g, "The front hall");
  solve(g, [2, 0, 1]);
  pick(g, "Tell her");
  expect(holdingOn(copy(g), id)?.how).toBe("force");
  expect(perksOf(g).map((p) => p.name)).toEqual(["Sincerely"]);
  expect(say(g, atSea(g))).toContain("sling");
  g.tick += ticksIn(4);
  expect(say(g, atSea(g))).toContain("Your bucket");
});
for (const stopped of [true, false])
  it(`settles just once, records why and mails Clara, stopped=${stopped}`, () => {
    const g = start(),
      id = arrive(g);
    solve(g, stopped ? [1, 2, 0] : [0, 1, 2]);
    expect(card(g).button?.says).toBe("SCRUM MEETING");
    const t = g.tick;
    pick(g, "SCRUM MEETING");
    expect(read(copy(g))).toContain("Geoffrey");
    pick(g, "The front hall");
    expect(g.tick - t).toBe(ticksIn(0.25));
    expect(card(g).button).toBeUndefined();
    expect(holdingOn(g, id)).toBeFalsy();
    pick(g, stopped ? "Thank Dame Agony" : "Tell her");
    expect(holdingOn(g, id)).toBeTruthy();
    expect(perksOf(g).map((p) => p.name)).toEqual([stopped ? "Many Thanks" : "Sincerely"]);
    expect(say(g, atSea(g), 2)).toContain(stopped ? "Mr. Chafe used" : "Six people");
    expect(copy(g).seas.Pleasure?.reason).toBe(2);
    const m = g.seas.Pleasure;
    if (!m) throw Error("Pleasure");
    m.left = true;
    for (const i of [0, 1, 2]) {
      const v = copy(g);
      const text = say(v, atSea(v), i);
      expect(text).toContain(
        i === 2
          ? "It was nice."
          : i === 0
            ? stopped
              ? "on her way"
              : "doesn't now"
            : stopped
              ? "coming home"
              : "good chair",
      );
      v.tick += ticksIn(20);
      expect(say(v, atSea(v))).toContain(
        ["four times", "a bit of a knee", "what I put"][i] as string,
      );
      expect(copy(v).seas.Pleasure?.replied).toBe(true);
    }
  });

it("turns the wind against the bow and fits the chair to the helm at level seven", () => {
  const g = start();
  for (const a of [0, 1, 2]) expect(Math.cos(windIn(g.world, g.ship, 0, a).to - a)).toBeCloseTo(-1);
  const id = arrive(g);
  const [chair] = salesOn(g, id);
  if (!chair) throw Error("chair");
  expect(chair.name).toContain("chair");
  expect(obey(g, chair.command)).toEqual([{ type: "refused", why: "level" }]);
  g.xp = xpFor(7);
  const sight = effectsOf(g).sight;
  obey(g, chair.command);
  expect(effectsOf(copy(g)).sight).toBeGreaterThan(sight);
  seaTools().loseShip(g, "battle");
  expect(effectsOf(copy(g)).sight).toBe(sight);
});
it("lets the nearest attacker drift, once per sea, without ending the fight", () => {
  const g = start();
  arrive(g);
  solve(g);
  pick(g, "Thank Dame Agony");
  say(g, atSea(g));
  g.ship.anchored = false;
  joinBattle(g, addBoat(g, "pirate"));
  expect(obey(g, { type: "thanks" })).toContainEqual(
    expect.objectContaining({
      type: "claim-log",
      text: "Thank you for waiting until we'd had our tea.",
    }),
  );
  expect(obey(g, { type: "thanks" })).toEqual([{ type: "refused", why: "not-now" }]);
  const enemy = g.battle?.fighters[1];
  if (!enemy) throw Error("enemy");
  const at = { ...enemy.at };
  obey(g, { type: "battle", act: { do: "end" } });
  expect(enemy.at).toEqual(at);
  expect(g.battle?.round).toBe(2);
});

it("uses only the right sea's outcome for each piece of news, including when an inner ruler has the same ending", () => {
  const g = start();
  const fake = g.world.islands.find((i) => g.world.regions[i.region]?.ring === "inner");
  if (!fake) throw Error("inner");
  g.claims.forced.push(fake.id);
  g.claims.conflicts.push({ island: fake.id, result: "kept" });
  const id = land(g);
  const news = () => pleasure.landing?.(g, id)?.lines.at(-1);
  expect(news()).toBe(story.praise.none);
  for (const [name, key] of [
    ["Mai Tai Town", "poured"],
    ["The Bleeding Edge", "ride"],
    ["Kopekiya", "organized"],
    ["The Small Hours", "goat"],
    ["Ur-Gamesh", "kept"],
  ] as const) {
    const host = g.world.islands.find((i) => g.world.regions[i.region]?.name === name);
    if (!host) throw Error(name);
    if (key === "kept") {
      g.claims.forced.push(host.id);
      expect(news()).toBe(story.praise.force);
    }
    g.claims.conflicts.push({ island: host.id, result: key });
    expect(news()).toBe(story.praise[key]);
  }
});
it("adds Frunkle's second line only after the release, and allows moving up instead of thanking for paper", () => {
  const g = start();
  arrive(g);
  g.seas["Mai Tai Town"] = { ...blankSea(), facts: { free: true } };
  pick(g, "The bath");
  pick(g, "Pull the plug");
  expect(read(g)).toContain("ABOUT FUCKING TIME");
  pick(g, "The front hall");
  pick(g, "The long table");
  pick(g, "The table");
  pick(g, "Thank you.");
  expect(options(g)).not.toContain("For the paper.");
  pick(g, "For moving up.");
  expect(read(g)).toContain("Anybody having that soup?");
});
it("spends the button on leaving the last turn and keeps the two ordinary choices", () => {
  const g = start();
  arrive(g);
  solve(g);
  const { island } = card(g);
  obey(g, { type: "conversation", scene: "read", island });
  obey(g, { type: "conversation", scene: "close" });
  expect(card(copy(g)).button).toBeUndefined();
  expect(obey(g, { type: "conversation", scene: "read", island })).toEqual([]);
  expect(card(g).button).toBeUndefined();
  expect(options(g)).toContain("Thank Dame Agony");
  expect(options(g)).toContain("Tell her");
});
it("resumes a meeting on the same turn and won't leave the meeting early", () => {
  const g = start();
  arrive(g);
  solve(g);
  pick(g, "SCRUM MEETING");
  expect(g.memory.read?.island).toBe(card(g).island);
  expect(obey(g, { type: "conversation", scene: "close" })).toEqual([
    { type: "refused", why: "engaged" },
  ]);
  obey(g, { type: "conversation", scene: "read", choice: 1 });
  expect(copy(g).memory.read?.turn).toBe(1);
});
it("keeps the speakers straight through the ending on the stairs", () => {
  const g = start();
  arrive(g);
  solve(g);
  pick(g, "Tell her");
  obey(g, { type: "conversation", scene: "message" });
  const speakers = new Map<string, string>();
  while (g.memory.active) {
    const p = conversation(copy(g));
    if (!p) throw Error("speech");
    speakers.set(p.text, p.speaker);
    obey(g, { type: "conversation", scene: "next", ...(p.answers.length ? { choice: 0 } : {}) });
  }
  expect(speakers.get(story.told[1] as string)).toBe("Dame Agony");
  expect(speakers.get("She can have one of mine. I've done eleven.")).toBe("The carpenter");
});
it("damages once on contact, tires only in earshot, and keeps clear of the anchorage", () => {
  const g = start(),
    sea = g.world.regions[g.region];
  if (!sea) throw Error("sea");
  g.seas.Pleasure = blankSea();
  const pin = pins(sea)[0];
  Object.assign(g.ship, pin);
  const before = g.ship.hull;
  pleasure.onSail?.(g);
  pleasure.onSail?.(g);
  expect(g.ship.hull).toBe(before - rules.pinDamage);
  Object.assign(g.ship, { x: sea.x + rules.buoy.x, y: sea.y + rules.buoy.y });
  g.tick = ticksIn(0.95);
  pleasure.onSail?.(g);
  expect(effectsOf(g).needs).toBeGreaterThan(1);
  land(g);
  pleasure.onSail?.(g);
  expect(effectsOf(g).needs).toBe(1);
});
it("keeps a prior claim on an older chart without pre-settling Tender", () => {
  const g = start(),
    id = land(g);
  const island = g.world.islands.find((i) => i.id === id),
    sea = g.world.regions[g.region];
  if (!island || !sea) throw Error("missing Tender");
  sea.name = "Waters Previously Mentioned";
  island.name = "Prior";
  delete g.seas.Pleasure;
  takeIsland(g, id, "agreement");
  const resumed = copy(copy(g));
  expect(resumed.world.islands.find((i) => i.id === id)?.name).toBe("Tender");
  expect(holdingOn(resumed, id)).toBeTruthy();
  expect(resumed.claims.conflicts).toContainEqual({ island: id, result: null });
});
it("apologizes only to someone who knows and gets help once away", () => {
  const g = start();
  arrive(g);
  solve(g);
  pick(g, "Tell her");
  say(g, atSea(g));
  const id = land(g, "Hushabye");
  takeIsland(g, id, "force");
  const known = g.seas["The Neighbours"];
  if (!known) throw Error("neighbours");
  const offer = () => claimCards(g).find((c) => c.island === id);
  expect(offer()?.card.choices.some((a) => a.says.includes("Apologize"))).toBeFalsy();
  known.heard.push(id);
  const c = offer();
  if (!c) throw Error("no offer");
  const cmd = {
    type: "respond",
    island: id,
    step: c.step,
    choice: c.card.choices.findIndex((a) => a.says.includes("Apologize")),
  } as const;
  const t = g.tick;
  obey(g, cmd);
  expect(copy(g).claims.reply).not.toBeNull();
  obey(g, cmd);
  expect(g.tick - t).toBe(ticksIn(1));
  expect(copy(g).seas["The Neighbours"]?.won).toContain(id);
  expect(offer()?.card.choices.some((a) => a.says.includes("Apologize"))).toBeFalsy();
  const m = g.seas.Pleasure;
  if (!m) throw Error("Pleasure");
  m.left = true;
  g.ship.anchored = false;
  g.ship.hull = 50;
  pleasure.onTick?.(g, seaTools());
  pleasure.onTick?.(g, seaTools());
  expect(g.ship.hull).toBe(50 + rules.patch);
});

it("guards the perk and observation flags when loading a save", () => {
  const g = start();
  arrive(g);
  const m = g.seas.Pleasure;
  if (!m) throw Error("Pleasure");
  for (const bad of [
    { room: "meeting" },
    { chair: "yes" },
    { sock: true },
    { reply: "Unwritten speech" },
    { drifting: 20 },
    { tired: 3 },
  ]) {
    const changed = copy(g);
    const local = changed.seas.Pleasure;
    if (!local) throw Error("no record");
    Object.assign(local.facts, bad);
    expect(() => copy(changed)).toThrow(/seas/);
  }
});
it("keeps Josette's round trip optional, with the conversation in Arcadia and the visit on Tender", () => {
  const g = start();
  arrive(g);
  solve(g);
  pick(g, "Thank Dame Agony");
  say(g, atSea(g));
  expect(pleasure.business?.(g, "Tender")?.choices.some((a) => a.says === "Mr. Chafe")).toBeFalsy();
  for (const i of g.world.islands)
    if (g.world.regions[i.region]?.name === "The Reasonable Sea" && i.id !== g.home)
      takeIsland(g, i.id, "agreement");
  const monument = g.world.islands.find((i) => i.name === "Monument Island");
  if (!monument) throw Error("monument");
  land(g, monument.name);
  const cmd = { type: "respond", island: monument.id, step: "conflict", choice: 0 } as const;
  obey(g, cmd);
  if (g.claims.reply) obey(g, cmd);
  g.tick += ticksIn(2);
  const id = land(g);
  expect(contactOn(g, id)?.portrait).toBe("contacts/pleasure/hobday.jpg");
  expect(options(g)).toContain("Mr. Chafe");
  pick(g, "Mr. Chafe");
  expect(read(g)).toContain("same coat");
  land(g, "Arcadia");
  expect(card(g).card.speaker?.portrait).toBe("contacts/pleasure/josette.jpg");
  expect(read(g)).toContain("Mother");
  pick(g, "Take Josette to Tender");
  expect(copy(g).seas.Pleasure?.facts.trip).toBe("out");
  land(g);
  obey(g, { type: "anchor", down: false });
  expect(say(g, atSea(g))).toContain("knee");
  land(g, "Arcadia");
  expect(copy(g).seas.Pleasure?.facts.trip).toBe("home");
});
it("withholds Many Thanks in an assault on a faction seat", () => {
  const g = start();
  arrive(g);
  solve(g);
  pick(g, "Thank Dame Agony");
  say(g, atSea(g));
  const seat = g.powers.find((p) => p.seat !== null)?.seat;
  if (seat == null) throw Error("seat");
  joinBattle(g, addBoat(g, "pirate"));
  g.stake = { what: "assault", island: seat };
  expect(obey(g, { type: "thanks" })).toEqual([{ type: "refused", why: "not-now" }]);
});

it("keeps Josette's answers in Arcadia after a forced claim and closes her visit", () => {
  const g = start();
  takeIsland(g, arrive(g), "force");
  say(g, atSea(g));
  solve(g);
  pick(g, "Thank Dame Agony");
  say(g, atSea(g));
  land(g, "Arcadia");
  expect(card(g).card.speaker?.portrait).toBe("contacts/pleasure/josette-sling.jpg");
  pick(g, "About your arm");
  pick(g, "No");
  expect(read(copy(g))).toContain("horrible");
  pick(g, "About your arm");
  pick(g, "Write to Clara");
  expect(read(copy(g))).toContain(story.written);
  pick(g, "Go on");
  expect(
    claimCards(g).some((c) => c.island === g.world.islands.find((i) => i.name === "Tender")?.id),
  ).toBe(false);
});

it("brings the jar in the onions in the deep, waits, then takes the ship to Tender", () => {
  const g = start("Inherent Vice");
  land(g, "Motive");
  obey(g, { type: "anchor", down: false });
  passClaims(g);
  expect(atSea(g)).toBeNull();
  g.tick += ticksIn(3);
  const h = copy(g);
  expect(say(h, atSea(h), 1)).toContain("I'd leave that jar alone.");
  expect(h.world.regions[h.region]?.name).toBe("Inherent Vice");
  expect(atSea(h)).toBeNull();
  land(h, "Highwater");
  expect(claimCards(h).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(
    "Open the jar",
  );
  land(h, "Motive");
  obey(h, { type: "anchor", down: false });
  const v = copy(h);
  pick(v, "Open the jar");
  expect(v.world.regions[v.region]?.name).toBe("Pleasure");
  expect(v.ship.anchored).toBe(true);
  expect(v.seas.Pleasure?.facts.carpenter).toBe(true);
  expect(say(v, atLanding(v))).toContain("Welcome to Tender");
});
it("starts the jar clock only for a pilot, including in a former save", () => {
  const g = start("Inherent Vice");
  land(g, "Motive");
  const file = JSON.parse(writeSave(g));
  file.version = SAVE_VERSION - 1;
  delete file.game.deep;
  const h = parseSave(JSON.stringify(file), true);
  obey(h, { type: "anchor", down: false });
  passClaims(h);
  h.tick += ticksIn(5);
  passClaims(h);
  expect(atSea(h)).toBeNull();
  expect(h.seas.Pleasure).toBeUndefined();
  h.deep.order = g.deep.order;
  h.deep.sent = true;
  passClaims(h);
  h.tick += ticksIn(3);
  expect(say(h, atSea(h))).toContain("in with the onions");
  expect(copy(h).world.regions[h.region]?.name).toBe("Pleasure");
});

it("hears from a patient only after finishing The Asylum since Tender", () => {
  const g = start();
  arrive(g);
  solve(g);
  pick(g, "Tell her");
  say(g, atSea(g));
  const h = copy(g);
  const id = land(h, "Observation");
  h.seas["The Asylum"] = { ...blankSea(), arrived: true, facts: { clear: true } };
  for (const i of h.world.islands)
    if (i.region === h.region && i.id !== id) takeIsland(h, i.id, "agreement");
  for (const label of ["Read the handbook", "Open House"]) {
    const c = claimCards(h).find((c) => c.island === id);
    if (!c) throw Error(label);
    const cmd = {
      type: "respond",
      island: id,
      step: c.step,
      choice: c.card.choices.findIndex((a) => a.says === label),
    } as const;
    expect(obey(h, cmd)[0]?.type).not.toBe("refused");
    if (h.claims.reply) obey(h, cmd);
  }
  const v = copy(h);
  land(v);
  pick(v, "Dame Agony");
  expect(read(copy(v))).toContain("pay for the air");
});

it("does not send the jar offshore once Tender has been found", () => {
  const g = start("Inherent Vice");
  land(g, "Motive");
  obey(g, { type: "anchor", down: false });
  passClaims(g);
  const tender = g.world.islands.find((i) => i.name === "Tender");
  if (!tender) throw Error("missing Tender");
  tender.seen = true;
  g.tick += ticksIn(3);
  expect(atSea(copy(g))).toBeNull();
});
