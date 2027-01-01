import { expect, it } from "vitest";
import { contactOn, faceForSpeaker } from "../../src/app/contact";
import { testSeas } from "../../src/app/testing";
import { DAYLIGHT, HULL, TICKS_PER_SECOND } from "../../src/content/tuning";
import { UR_CONTACTS } from "../../src/content/ur-gamesh";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { thePlanet } from "../../src/sim/frozen";
import { embarkInSea, type Game, obey, step } from "../../src/sim/game";
import { holdingOn, takeIsland, waysOnto } from "../../src/sim/holdings";
import { loseShip } from "../../src/sim/loss";
import { link, tradeBoat } from "../../src/sim/network";
import { passQueues } from "../../src/sim/queue";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf, tradePaused, written } from "../../src/sim/sea-memory";
import { talkFor } from "../../src/sim/sea-talk";
import { layout } from "../../src/sim/seas/finders-keepers";
import { leak } from "../../src/sim/seas/fixing-to-water";
import { ticksIn } from "../../src/sim/state";
import { burnTemple } from "../../src/sim/temples";
import { effectsOf } from "../../src/sim/trades";
import { salesOn } from "../../src/sim/ur-goods";
import { conversation, type Scene } from "../../src/sim/ur-people";
import { anchorBy } from "../helpers/game";

const sea = "Fixing To";
function start() {
  const region = testSeas()
    .slice(11)
    .find((r) => r.name === sea);
  if (!region) throw Error("Fixing To missing from the deep");
  return embarkInSea("Emmett", region.id);
}
it("offers a frigate and both porches after the rim", () => {
  const { world } = thePlanet();
  expect(world.regions.filter((r) => r.ring === "deep").map((r) => r.name)).toContain(sea);
  const g = start();
  expect(g.ship.kind).toBe("frigate");
  expect(
    g.world.islands
      .filter((i) => i.region === g.region)
      .map((i) => i.name)
      .sort(),
  ).toEqual(["Ours", "Theirs"]);
});

const copy = (g: Game) => parseSave(writeSave(g), true);
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  return i;
}
function dock(g: Game, name: string) {
  const i = land(g, name);
  g.work = null;
  anchorBy(g, i);
  g.region = i.region;
  g.ship.anchored = false;
  obey(g, { type: "anchor", down: true });
  return i.id;
}
function card(g: Game, name: string) {
  const c = claimCards(g).find((c) => c.island === land(g, name).id);
  if (!c) throw Error(`Missing card ${name}`);
  return c;
}
function answer(g: Game, name: string, says: string) {
  const c = card(g, name);
  const labels = c.card.choices.map((a) => a.says);
  expect(labels).toContain(says);
  const cmd = {
    type: "respond" as const,
    island: c.island,
    step: c.step,
    choice: labels.indexOf(says),
  };
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, cmd);
  }
  expect(events.some((e) => e.type === "refused")).toBe(false);
  return events;
}
function talk(g: Game, scene: Scene, n = 0) {
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const lines = [];
  while (g.memory.active) {
    const page = conversation(g);
    if (!page) throw Error(scene);
    lines.push(page.text);
    expect(
      obey(g, {
        type: "conversation",
        scene: "next",
        ...(page.answers.length ? { choice: n } : {}),
      }).some((e) => e.type === "refused"),
    ).toBe(false);
  }
  return lines.join(" ");
}
const ours = (g: Game, s: string) => answer(g, "Ours", s);
const theirs = (g: Game, s: string) => answer(g, "Theirs", s);
it("opens a previous chart, keeps ownership and locks Ours until the choice", () => {
  const g = start();
  const id = dock(g, "Ours");
  expect(waysOnto(g, id)).toEqual([]);
  const region = g.world.regions[g.region];
  if (!region) throw Error();
  region.name = "The Leaning Sea";
  delete g.seas[sea];
  land(g, "Ours").name = "Somebody's Orchard";
  land(g, "Theirs").name = "Warm Spoon";
  takeIsland(g, land(g, "Warm Spoon").id, "agreement");
  const loaded = copy(g);
  expect(land(loaded, "Ours").id).toBe(id);
  expect(loaded.claims.conflicts).toContainEqual({ island: id, result: null });
});
it("shows each President in their room and keeps Dwight's picture on other quays", () => {
  const g = start();
  const id = dock(g, "Ours");
  expect(contactOn(g, id)?.portrait).toBe("contacts/fixing-to/harlan.jpg");
  for (const [room, file] of [
    ["Flag room", "odalee"],
    ["The pit", "tiny"],
    ["Front steps", "dwight"],
    ["Seat of Government", "harlan"],
  ] as const) {
    ours(g, room);
    const speaker = card(g, "Ours").card.speaker;
    if (!speaker) throw Error(room);
    expect(speaker.portrait).toBe(`contacts/fixing-to/${file}.jpg`);
    expect(speaker.description).toContain(speaker.name);
    expect(faceForSpeaker(g, speaker.name)?.person.portrait).toBe(speaker.portrait);
  }
});
it("lets the porch get wet but never disappear and keeps every attempt in Purl's book", () => {
  const g = start();
  dock(g, "Ours");
  ours(g, "Ask how the last one went");
  expect(card(g, "Ours").card.text).toContain("4");
  for (const s of ["Agree", "It won't work", "Agree", "Agree"]) ours(g, s);
  expect(card(g, "Ours").card.text).toContain("1");
  const id = dock(g, "Theirs");
  for (const s of ["Oil it", "Sand it down", "Build her a new one", "Oil it"]) {
    theirs(g, s);
    expect(holdingOn(g, id)).toBeNull();
    dock(g, "Theirs");
    expect(card(g, "Theirs").card.text).toContain("salt in with a spoon");
  }
  theirs(g, "Sit down");
  expect(holdingOn(g, id)).toBeTruthy();
  expect(card(g, "Theirs").card.text).toContain("Emmett");
  expect(card(g, "Theirs").card.speaker?.portrait).toBe("contacts/fixing-to/purl.jpg");
  const ledger = talkFor(g, "inspect")?.speech.lines.join(" ");
  expect(ledger).toContain("Might be we're on the wrong side of it");
  expect(ledger).toContain(g.player);
  expect(ledger).toContain("Sand it down");
});
it("takes Theirs without a fight and a squeaky board costs speed only once", () => {
  const g = start(),
    id = dock(g, "Theirs");
  const speed = effectsOf(g).speed;
  obey(g, { type: "assault" });
  expect(g.battle).toBeNull();
  expect(holdingOn(g, id)?.how).toBe("force");
  expect(contactOn(g, id)).toMatchObject({
    portrait: "contacts/fixing-to/purl-hurt.jpg",
    description: expect.stringContaining("bandaged hand"),
  });
  expect(talk(g, "ashore")).toContain("Took it");
  expect(contactOn(g, id)?.line).toBe("I'd offer you a seat.");
  expect(talk(g, "amends")).toContain("next room");
  expect(effectsOf(copy(g)).speed).toBeLessThan(speed);
  expect(talkFor(g, "amends")).toBeUndefined();
});
function meeting(g: Game) {
  g.memory.introduced = true;
  const id = dock(g, "Theirs");
  takeIsland(g, id, "agreement");
  expect(talk(g, "ashore")).toContain("chair");
  dock(g, "Ours");
  ours(g, "Read Harlan his page");
  ours(g, "You've always got the solution. How often was it the best one?");
}
it("spends HOLD MY DRINK once, logs all three wrong answers and sends Dwight abroad", () => {
  const g = start();
  meeting(g);
  expect(ours(g, "HOLD MY DRINK")).toContainEqual({
    type: "claim-log",
    text: "Drilled a second hole, to let the water out. It was very well received.",
  });
  for (const choice of [
    "Nail a board over it.",
    "Pump it out.",
    "Throw everything heavy overboard.",
  ]) {
    expect(card(g, "Ours").button).toBeUndefined();
    ours(g, choice);
    expect(talkFor(g, "inspect")?.speech.lines.join(" ")).toContain(choice);
  }
  expect(g.seas[sea]?.settled).toBeNull();
  dock(g, "Between");
  talk(g, "ashore");
  expect(talk(g, "aboard", 1)).toContain("I didn't drink any.");
  dock(g, "Between");
  expect(talkFor(g, "aboard")).toBeUndefined();
  dock(g, "Tinder");
  expect(talk(g, "aboard")).toContain("I had a *bit*.");
  dock(g, "Suun");
  expect(talkFor(g, "aboard")).toBeUndefined();
});
function circle(g: Game) {
  const i = land(g, "Ours");
  g.ship.anchored = false;
  g.ship.speed = 45;
  for (let j = 0; j <= 72; j++) {
    const a = (j * Math.PI) / 36;
    Object.assign(g.ship, {
      x: i.x + (i.reach + 100) * Math.cos(a),
      y: i.y + (i.reach + 100) * Math.sin(a),
    });
    written(g.world, i.region)?.onSail?.(g);
  }
  dock(g, "Ours");
}
function raiseSteps(g: Game, drink = false) {
  meeting(g);
  if (drink) ours(g, "HOLD MY DRINK");
  ours(g, "I don't know.");
  for (const who of ["Tiny", "Odalee", "Harlan"]) {
    ours(g, `Ask ${who}`);
    ours(g, "Go on");
  }
  expect(card(g, "Ours").card.choices.map((c) => c.says)).not.toContain("Take the rope");
  dock(g, "Theirs");
  theirs(g, "Ask Purl");
  theirs(g, "Go on");
  dock(g, "Ours");
  ours(g, "Take the rope");
  expect(claimCards(g).some((c) => c.island === land(g, "Ours").id)).toBe(false);
  g.ship.anchored = false;
  g.ship.speed = 190;
  expect(written(g.world, g.region)?.onSail?.(g)).toEqual([
    expect.objectContaining({ text: expect.stringContaining("snag") }),
  ]);
  dock(g, "Ours");
  ours(g, "Take the rope");
  circle(g);
  expect(card(g, "Ours").card.turns?.join(" ")).toContain("FREE FRUNKLE");
  expect(salesOn(g, land(g, "Ours").id).map((w) => w.command)).toEqual([
    { type: "sea-buy", item: "quilt" },
    { type: "sea-buy", item: "laughter" },
  ]);
}
function settle(g: Game, ending: string, drink = false) {
  raiseSteps(g, drink);
  ours(g, ending);
  expect(holdingOn(g, land(g, "Ours").id)).toBeTruthy();
}
it.each([
  ["Mine.", "mine"],
  ["Nobody's.", "nobody"],
])("shows the result of %s with Odalee's reply", (says, file) => {
  const g = start();
  raiseSteps(g);
  const { island, step, card: offer } = card(g, "Ours");
  const choice = offer.choices.findIndex((a) => a.says === says);
  obey(g, { type: "respond", island, step, choice });
  expect(g.claims.reply).toEqual({ island, step, choice });
  expect(card(g, "Ours").card.choices[choice]?.picture?.path).toBe(
    `outcomes/fixing-to/${file}.jpg`,
  );
});

it.each([
  ["Nobody's.", "I Stand Corrected"],
  ["Mine.", "Never in Doubt"],
])("settles once for %s with exactly one reward", (choice, perk) => {
  const g = start();
  settle(g, choice);
  expect(perksOf(copy(g)).map((p) => p.name)).toEqual([perk]);
  expect(g.claims.conflicts).toHaveLength(1);
  expect(talkFor(g, "aboard")?.speaker).not.toBe("Purl Tansy");
  dock(g, "Theirs");
  expect(talk(g, "aboard")).toContain("I'm not writing");
  expect(talk(g, "aboard")).toContain("Did you ever fix one?");
});

it("honours the warning about the rudder and restores it after the crew works", () => {
  const g = start(),
    seaDef = written(g.world, g.region);
  expect(step(g, [])).toEqual(
    expect.arrayContaining([expect.objectContaining({ text: expect.stringContaining("rowing") })]),
  );
  expect(talk(g, "message")).toContain("rowing");
  expect(effectsOf(g).turn).toBeGreaterThan(0);
  g.tick += TICKS_PER_SECOND * 31;
  seaDef?.onSail?.(g);
  g.tick += TICKS_PER_SECOND * 5;
  seaDef?.onSail?.(g);
  expect(effectsOf(g).turn).toBe(0);
  g.tick += TICKS_PER_SECOND * 7;
  passClaims(g);
  expect(effectsOf(g).turn).toBeGreaterThan(0);
});
it("slows a leak once away from Ours", () => {
  const g = start();
  settle(g, "Mine.");
  g.xp = xpFor(5);
  expect(obey(g, { type: "sea-buy", item: "quilt" })[0]?.type).toBe("claim-log");
  dock(g, "Suun");
  g.ship.anchored = false;
  g.ship.hull = HULL.holed - 1;
  const h = g.ship.hull;
  const plain = copy(g);
  const f = plain.seas[sea]?.facts;
  if (!f) throw Error(sea);
  delete f[`patch:${plain.called}`];
  step(g, []);
  step(plain, []);
  expect(g.ship.hull).toBeGreaterThan(plain.ship.hull);
  expect(g.ship.hull).toBeLessThan(h);
  expect(g.seas[sea]?.facts[`patch:${g.called}`]).toBeFalsy();
});

it.each([true, false])(
  "Purl remembers a real earlier favour and whether we returned (%s)",
  (returned) => {
    const g = start();
    dock(g, "Lignite Mountain");
    answer(g, "Lignite Mountain", "Sign the apology");
    if (returned) dock(g, "Lignite Mountain");
    settle(g, "Nobody's.");
    dock(g, "Theirs");
    talk(g, "aboard", 2);
    const lines = talk(g, "aboard", 0);
    expect(lines).toContain("Herschel, on Lignite Mountain");
    expect(lines).toContain(returned ? "one up" : "Mm-hm.");
    expect(copy(g).seas[sea]?.reason).toBe(2);
  },
);
it("finds the last favour on a save from before the sea had a record", () => {
  const g = start();
  dock(g, "Lignite Mountain");
  answer(g, "Lignite Mountain", "Sign the apology");
  delete g.seas[sea];
  const old = copy(g);
  settle(old, "Nobody's.");
  dock(old, "Theirs");
  talk(old, "aboard");
  expect(talk(old, "aboard")).toContain("Herschel, on Lignite Mountain");
});
it("the declared claim stays, its route stops and the returned problem costs more", () => {
  const g = start();
  settle(g, "Mine.");
  const id = dock(g, "Holdfast");
  answer(g, "Holdfast", "Declare it solved");
  const h = holdingOn(g, id);
  if (!h) throw Error("No claim");
  expect(link(g, id, g.home)).toEqual([]);
  expect(tradeBoat(g, h)).toBeTruthy();
  expect(claimCards(copy(g)).some((c) => c.island === id)).toBe(false);
  g.tick += ticksIn(1);
  expect(tradeBoat(g, h)).toBeNull();
  const c = card(g, "Holdfast");
  expect(c.card.text).toContain("come back worse");
  expect(c.card.choices[0].costs?.coin).toBeGreaterThan(0);
  answer(g, "Holdfast", "Let the kelp down kindly");
  expect(tradeBoat(g, h)).toBeTruthy();
  expect(holdingOn(copy(g), id)).toBeTruthy();
  dock(g, "Brake");
  expect(card(g, "Brake").card.choices.map((c) => c.says)).not.toContain("Declare it solved");
  dock(g, "Slurp");
  expect(
    claimCards(g).every((c) => !c.card.choices.find((a) => a.says === "Declare it solved")),
  ).toBe(true);
});
it("doesn't count stopovers as extra seas for declarations or corrections", () => {
  const g = start();
  settle(g, "Mine.", true);
  for (const name of ["Redeemable", "Crape"]) {
    dock(g, name);
    expect(card(g, name).card.choices.map((a) => a.says)).not.toContain("Declare it solved");
    expect(g.seas[sea]?.facts.visits).toBeUndefined();
  }

  const other = start();
  settle(other, "Nobody's.");
  for (const name of ["Offence", "No Offence", "Breath"]) {
    dock(other, name);
    for (let n = 0; n < 3 && claimCards(other).length; n++)
      answer(other, name, card(other, name).card.choices[0].says);
  }
  dock(other, "Redeemable");
  answer(other, "Redeemable", "Open the doors");
  talk(other, "aboard");
  expect(other.seas["Up to the Hilt"]?.reason).toBe(0);
  expect(claimCards(other).flatMap((c) => c.card.choices)).not.toContainEqual(
    expect.objectContaining({ says: expect.stringContaining("Take back") }),
  );
});
it("keeps the Company's mitten until the declared quay's errand is finished", () => {
  const g = start();
  settle(g, "Mine.");
  const id = dock(g, "Back in Five");
  answer(g, "Back in Five", "Declare it solved");
  const held = copy(g);
  expect(holdingOn(held, id)).toBeTruthy();
  expect(held.claims.things).not.toContain("TIE");
  held.tick += ticksIn(1);
  answer(held, "Back in Five", "Take the mitten and ask around");
  const solved = copy(held);
  expect(solved.claims.things.filter((t) => t === "TIE")).toHaveLength(1);
  expect(solved.holdings.filter((h) => h.island === id)).toHaveLength(1);
});
it("keeps errands open until the declared island's problem really is solved", () => {
  const g = start();
  settle(g, "Mine.");
  for (const name of ["Little Umbrella", "Widow's Kettle", "Uulen"]) {
    const id = dock(g, name);
    answer(g, name, "Declare it solved");
    expect(holdingOn(copy(g), id)).toBeTruthy();
    g.tick += ticksIn(1);
    expect(card(g, name).card.text).toContain("come back worse");
    if (name === "Little Umbrella") {
      expect(g.claims.things).not.toContain("paper umbrella");
      dock(g, "Last Call");
      answer(g, "Last Call", "Ask for a barstool");
      dock(g, name);
      answer(g, name, "Hand over the barstool");
      expect(copy(g).claims.things).toContain("paper umbrella");
    }
    if (name === "Uulen") {
      answer(g, name, card(g, name).card.choices[0].says);
      g.ship.anchored = false;
      g.ship.x += 3000;
      passClaims(g);
      dock(g, name);
      answer(g, name, card(g, name).card.choices[0].says);
      expect(copy(g).claims.problems.find((p) => p.island === id)?.step).toBeNull();
    }
  }
});
it("corrects an earlier answer, its effect and one letter elsewhere but never an ending", () => {
  const g = start();
  const id = dock(g, "Holdfast");
  answer(g, "Holdfast", "Let the kelp down kindly");
  settle(g, "Nobody's.");
  dock(g, "Theirs");
  talk(g, "aboard");
  talk(g, "aboard");
  dock(g, "Holdfast");
  expect(talk(g, "aboard")).toContain("forty verses");
  const label = card(g, "Holdfast").card.choices.find((a) => a.says.includes("cruelly"))?.says;
  expect(label).toContain("kindly");
  answer(g, "Holdfast", String(label));
  const m = copy(g).seas["The Bleeding Edge"];
  expect(m?.answers[id]).toBe(1);
  expect(m?.facts.kind).toBe(false);
  expect(holdingOn(g, id)).toBeTruthy();
  dock(g, "Theirs");
  const redo = card(g, "Theirs").card.choices.find((a) => a.says.includes("It was nice."))?.says;
  answer(g, "Theirs", String(redo));
  expect(copy(g).seas[sea]?.letter).toBe(2);
  expect(g.seas[sea]?.facts.end).toBe("corrected");
  expect(
    claimCards(g)
      .flatMap((c) => c.card.choices)
      .some((a) => a.says.includes("Take back")),
  ).toBe(false);
});
it("credits both old holdings without granting a perk or a second copy of Ours", () => {
  const g = start();
  const region = g.world.regions[g.region];
  if (!region) throw Error();
  region.name = "The Leaning Sea";
  land(g, "Ours").name = "Somebody's Orchard";
  land(g, "Theirs").name = "Warm Spoon";
  takeIsland(g, land(g, "Somebody's Orchard").id, "agreement");
  takeIsland(g, land(g, "Warm Spoon").id, "agreement");
  const old = copy(g);
  expect(old.holdings).toHaveLength(2);
  expect(perksOf(old)).toHaveLength(0);
  expect(copy(old).claims.conflicts[0]?.result).toBeNull();
});
it.each(["Ours", "Theirs"])("lets the pilot speak once, coming in to %s first", (first) => {
  const g = start();
  dock(g, first);
  const line =
    "In a minute they'll tell you how I should've brought the boat in. Say thank you. It's quicker.";
  expect(talkFor(g, "ashore")?.speech.speakers?.[0]).toBe("Hod");
  expect(talkFor(g, "ashore")?.speech.lines[0]).toBe(line);
  expect(talk(g, "ashore")).toContain(line);
  const again = copy(g);
  dock(again, first === "Ours" ? "Theirs" : "Ours");
  expect(talk(again, "ashore")).not.toContain(line);
  const old = start();
  old.deep.order = [];
  old.deep.legacy = true;
  dock(old, first);
  expect(talk(old, "ashore")).not.toContain(line);
});
it("keeps the first speech even when Purl gets the first visit, and saves the ledger mid-turn", () => {
  const g = start();
  dock(g, "Theirs");
  expect(talk(g, "ashore")).toContain("enemy");
  theirs(g, "Sit down");
  dock(g, "Ours");
  expect(talk(g, "ashore")).toContain("Greatest country");
  expect(obey(g, { type: "conversation", scene: "inspect" })).toEqual([]);
  obey(g, { type: "conversation", scene: "next" });
  expect(conversation(copy(g))?.text).toContain("Cover it with something nice");
});
it("keeps the four accounts separate and asks again after a snag even when Theirs was won by sitting", () => {
  const g = start();
  dock(g, "Theirs");
  theirs(g, "Sit down");
  dock(g, "Ours");
  ours(g, "Read Harlan his page");
  ours(g, "You've always got the solution. How often was it the best one?");
  ours(g, "I don't know.");
  ours(g, "Ask Harlan");
  dock(g, "Theirs");
  theirs(g, "Ask Purl");
  theirs(g, "Go on");
  dock(g, "Ours");
  expect(card(g, "Ours").card.text).toContain("daddy");
  expect(copy(g).seas[sea]?.facts["Harlan Boon"]).toBeUndefined();
});
it("keeps the next call's greeting civil and the three second conversations separate", () => {
  const g = start();
  settle(g, "Mine.");
  expect(talk(g, "ashore")).toContain("better");
  expect(talkFor(g, "ashore")).toBeUndefined();
  const host = land(g, "Slurp");
  for (const i of g.world.islands)
    if (i.region === host.region && i.id !== host.id) takeIsland(g, i.id, "agreement");
  const c = g.claims.conflicts.find((c) => c.island === host.id);
  if (!c) throw Error();
  c.result = "ride";
  expect(talk(g, "ashore")).toContain("wash house");
  expect(talk(g, "ashore")).toContain("eyes");
  expect(talkFor(g, "ashore")).toBeUndefined();
  dock(g, "Theirs");
  expect(talk(g, "ashore")).toContain("fourth column");
});
it("doesn't need a paper copy of the book to see the one-time button and spends it on leaving", () => {
  const g = start();
  meeting(g);
  const island = land(g, "Ours").id;
  obey(g, { type: "conversation", scene: "read", island });
  const loaded = copy(g);
  expect(card(loaded, "Ours").button?.says).toBe("HOLD MY DRINK");
  obey(loaded, { type: "conversation", scene: "close" });
  expect(card(copy(loaded), "Ours").button).toBeUndefined();
});
it("the last jar depends on how Loosi was beaten", () => {
  const g = start();
  meeting(g);
  ours(g, "I don't know.");
  ours(g, "Ask Tiny");
  expect(card(g, "Ours").card.turns?.join(" ")).toContain("Would you write to her?");
  const m = blankSea();
  g.seas["The Bleeding Edge"] = m;
  m.facts.won = "fight";
  expect(card(g, "Ours").card.turns?.join(" ")).toContain("last jar");
});

it("warns before striking at the aimed position, and checks the cannon after Nobody's", () => {
  const g = start();
  dock(g, "Ours");
  g.ship.anchored = false;
  g.ship.speed = 60;
  const sail = () => written(g.world, g.region)?.onSail?.(g);
  expect(sail()).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("cannon") }),
  );
  const hull = g.ship.hull;
  g.tick += TICKS_PER_SECOND * 4;
  sail();
  expect(g.ship.hull).toBeLessThan(hull);
  settle(g, "Nobody's.");
  g.tick += TICKS_PER_SECOND * 32;
  g.ship.anchored = false;
  g.ship.speed = 60;
  expect(sail()).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("ball out") }),
  );
});

it("a returned problem can still be done after the island gave its ingredient", () => {
  const g = start();
  settle(g, "Mine.");
  dock(g, "Checkout");
  answer(g, "Checkout", "Declare it solved");
  g.tick += ticksIn(1);
  answer(g, "Checkout", "Tell him he's dead");
  expect(copy(g).claims.things.filter((t) => t === "ice")).toHaveLength(1);
});
it("stops the workshop sending planks while a more expensive problem is outstanding", () => {
  const g = start();
  settle(g, "Mine.");
  const id = dock(g, "Holdfast");
  answer(g, "Holdfast", "Declare it solved");
  link(g, id, g.home);
  const h = holdingOn(g, id);
  if (!h) throw Error();
  h.buildings.push("workshop");
  h.jobs.push({ recipe: "planks", ticks: 1 });
  g.stores.planks = 0;
  g.tick += ticksIn(1);
  passQueues(g);
  expect(g.stores.planks).toBe(0);
  answer(g, "Holdfast", "Let the kelp down kindly");
  g.stores.planks = 0;
  passQueues(g);
  expect(g.stores.planks).toBe(4);
});
it("doesn't give Dwight the answer to Purl's question after leaving his quay", () => {
  const g = start();
  settle(g, "Mine.", true);
  dock(g, "Suun");
  expect(talkFor(g, "aboard")?.speaker).toBe("Dwight Pickett");
  dock(g, "Theirs");
  talk(g, "aboard");
  expect(talk(g, "aboard")).toContain("Did you ever fix one?");
  expect(talkFor(g, "aboard")?.speaker).not.toBe("Purl Tansy");
  dock(g, "Between");
  expect(talkFor(g, "aboard")?.speaker).toBe("Dwight Pickett");
});
it("remembers who tasted the rum even when the choices share an answer number", () => {
  const g = start();
  dock(g, "Proof");
  answer(g, "Proof", "Let Bernard taste it");
  settle(g, "Nobody's.");
  dock(g, "Proof");
  const redo = card(g, "Proof").card.choices.find((c) => c.says.includes("Take back"));
  expect(redo?.says).toMatch(/^Take back “Let Bernard taste it”/);
  answer(g, "Proof", String(redo?.says));
  expect(copy(g).seas["Mai Tai Town"]?.facts.taster).not.toBe("Bernard");
});
it("changes a branch with its own final step and lets Purl hear a correction as well", () => {
  const g = start();
  const id = dock(g, "Scuttle");
  answer(g, "Scuttle", "Alive");
  answer(g, "Scuttle", "Put a dash in box nine");
  settle(g, "Nobody's.");
  dock(g, "Theirs");
  talk(g, "aboard");
  talk(g, "aboard");
  const correction = card(g, "Theirs").card.choices.find((a) => a.says.includes("enough islands"));
  answer(g, "Theirs", String(correction?.says));
  expect(copy(g).seas[sea]?.reason).toBe(1);
  dock(g, "Scuttle");
  const next = card(g, "Scuttle").card.choices.find((a) => a.says.includes("Pending"));
  answer(g, "Scuttle", String(next?.says));
  expect(copy(g).seas["The Afterglow"]?.answers[id]).toBe(2);
});
it("a second leak after a repair needs another mat", () => {
  const g = start();
  settle(g, "Nobody's.");
  g.xp = xpFor(5);
  obey(g, { type: "sea-buy", item: "quilt" });
  dock(g, "Suun");
  g.ship.anchored = false;
  g.ship.hull = HULL.holed - 1;
  step(g, []);
  g.ship.hull = HULL.max;
  step(g, []);
  g.ship.hull = HULL.holed - 1;
  step(g, []);
  expect(g.ship.hull).toBeCloseTo(HULL.holed - 1 - HULL.leak / 60 / TICKS_PER_SECOND, 6);
});

it("waits for Odalee too and snags the flag going against Purl's directions", () => {
  const g = start();
  meeting(g);
  ours(g, "I don't know.");
  for (const s of ["Ask Harlan", "Ask Tiny"]) {
    ours(g, s);
    ours(g, "Go on");
  }
  dock(g, "Theirs");
  theirs(g, "Ask Purl");
  theirs(g, "Go on");
  dock(g, "Ours");
  expect(card(g, "Ours").card.choices.map((c) => c.says)).not.toContain("Take the rope");
  ours(g, "Ask Odalee");
  ours(g, "Go on");
  ours(g, "Take the rope");
  const i = land(g, "Ours");
  Object.assign(g.ship, { anchored: false, speed: 45, x: i.x, y: i.y - i.reach - 100 });
  expect(written(g.world, g.region)?.onSail?.(g)).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("snag") }),
  );
});
it("asks before mending the rudder after Nobody's, even if we say nothing", () => {
  const g = start();
  settle(g, "Nobody's.");
  Object.assign(g.ship, { anchored: false, speed: 0 });
  const sail = () => written(g.world, g.region)?.onSail?.(g);
  sail();
  expect(talkFor(g, "message")?.speech.lines).toContain("Would you like us to fix that?");
  g.tick += 5 * TICKS_PER_SECOND;
  sail();
  expect(effectsOf(g).turn).toBeGreaterThan(0);
});
it("reopens a corrected letter after Clara's Ur-Gamesh guest has already visited", () => {
  const g = start();
  burnTemple(g, dock(g, "Gamesh"));
  for (const c of UR_CONTACTS.slice(1)) takeIsland(g, land(g, c.island).id, "agreement");
  for (const choice of [0, 1])
    answer(g, "Gamesh", String(card(g, "Gamesh").card.choices[choice]?.says));
  g.tick = ticksIn(DAYLIGHT);
  dock(g, "Arcadia");
  for (const scene of ["intro", "why", "letter", "reply", "guest"] as const) talk(g, scene);
  settle(g, "Nobody's.");
  dock(g, "Gamesh");
  answer(
    g,
    "Gamesh",
    String(card(g, "Gamesh").card.choices.find((a) => a.says.includes("It was nice."))?.says),
  );
  const saved = copy(g);
  expect(saved.memory.guest).toBe(g.memory.guest);
  expect(saved.memory.letter).toBe(2);
  dock(saved, "Arcadia");
  talk(saved, "reply");
  expect(copy(saved).memory.guest).toBe(g.memory.guest);
});
it.each(["Back in Five", "Blink"])(
  "keeps the Company's story true after declaring %s solved",
  (name) => {
    const g = start();
    settle(g, "Mine.");
    dock(g, name);
    answer(g, name, "Declare it solved");
    const port = "Going Concern";
    for (const i of g.world.islands)
      if (i.region === g.region && ![name, port].includes(i.name)) takeIsland(g, i.id, "agreement");
    for (const s of [
      "Run",
      "Outrun the escort",
      "Pull alongside",
      "Ram Going Concern",
      "Unattended",
    ])
      answer(g, port, s);
    expect(card(g, port).card.choices[0].says).toBe("Tell her");
    expect(copy(g).claims.things).toContain("TIE");
    if (name === "Back in Five") {
      // Older charts could save the deferred choice with neither port nor mitten.
      const old = copy(g);
      const quay = land(old, port).id;
      old.holdings = old.holdings.filter((h) => h.island !== quay);
      if (old.claimedSkiffs) old.claimedSkiffs = old.claimedSkiffs.filter((id) => id !== quay);
      old.claims.things = [];
      const loaded = copy(old);
      expect(holdingOn(loaded, quay)).toBeTruthy();
      expect(loaded.claims.things).toContain("TIE");
    }
    answer(g, port, "Tell her");
    g.tick += ticksIn(1);
    dock(g, name);
    if (name === "Back in Five") {
      answer(g, name, "Take the mitten and ask around");
      expect(copy(g).claims.things.filter((t) => t === "TIE")).toHaveLength(1);
    } else
      for (const left of [true, false]) {
        const loaded = copy(g);
        answer(loaded, name, left ? "Ask the left guard" : "Ask the right guard");
        expect(card(loaded, name).card.choices[1]?.after).toContain(
          left === layout(g).frank ? "Pissing down." : "No.",
        );
      }
  },
);
it("holds back local planks when linked after the problem returns", () => {
  const g = start();
  settle(g, "Mine.");
  const id = dock(g, "Holdfast");
  answer(g, "Holdfast", "Declare it solved");
  g.tick += ticksIn(1);
  const h = holdingOn(g, id);
  if (!h) throw Error("Holdfast");
  h.buildings.push("workshop");
  h.jobs.push({ recipe: "planks", ticks: 1 });
  passQueues(g);
  expect(h.stores.planks).toBe(4);
  const n = g.stores.planks;
  expect(link(g, id, g.home)).toEqual([]);
  expect(g.stores.planks).toBe(n);
  expect(copy(g).holdings.find((h) => h.island === id)?.stores.planks).toBe(4);
  answer(g, "Holdfast", "Let the kelp down kindly");
  expect(g.stores.planks).toBe(n + 4);
  expect(h.stores.planks).toBe(0);
});
it("loses an unused quilt with the ship", () => {
  const g = start();
  settle(g, "Mine.");
  g.xp = xpFor(5);
  expect(obey(g, { type: "sea-buy", item: "quilt" })[0]?.type).toBe("claim-log");
  loseShip(g, "sunk");
  g.ship.hull = HULL.holed - 1;
  expect(leak(g, [])).toBe(1);
});

it("keeps an old quilt on the original ship across a change of command", () => {
  const g = start();
  settle(g, "Mine.");
  const f = g.seas[sea]?.facts;
  if (!f) throw Error(sea);
  f.patch = true;
  const saved = copy(g),
    ship = saved.called;
  saved.called = "Spare";
  expect(leak(saved, [])).toBe(1);
  saved.called = ship;
  expect(leak(saved, [])).toBeLessThan(1);
});

it("shows the addition from Proof when the porch comes up", () => {
  const g = start();
  dock(g, "Proof");
  answer(g, "Proof", "Free Frunkle");
  const h = copy(g);
  meeting(h);
  ours(h, "I don't know.");
  for (const who of ["Tiny", "Odalee", "Harlan"]) {
    ours(h, `Ask ${who}`);
    ours(h, "Go on");
  }
  dock(h, "Theirs");
  theirs(h, "Ask Purl");
  theirs(h, "Go on");
  dock(h, "Ours");
  ours(h, "Take the rope");
  circle(h);
  expect(card(copy(h), "Ours").card.turns?.[0]).toContain("ABOUT FUCKING TIME");
});

it.each([
  ["Mine.", "Eleven Presidents"],
  ["Nobody's.", "carrots"],
])("brings Clara's news to Arcadia after %s", (choice, news) => {
  const g = start();
  settle(g, choice);
  dock(g, "Theirs");
  talk(g, "aboard");
  talk(g, "aboard");
  const h = copy(g);
  dock(h, "Arcadia");
  expect(talk(h, "aboard")).toContain("forty verses");
  expect(talk(copy(h), "aboard")).toContain(news);
});

function sendCallers(g: Game, name: string) {
  takeIsland(g, dock(g, "Curfew"), "agreement");
  talk(g, "visit", 1);
  dock(g, "Glare");
  for (const s of ["Sit down", name, "Finish the list", "Give them the list", "Send the list"])
    answer(g, "Glare", s);
}

it.each([
  ["Scuttle", "Plongar the Relentless", "Reg"],
  ["Late", "Mr. Quill", "The one with the casserole"],
])(
  "lets the new contact at %s settle the returned problem and restart trade",
  (place, guest, who) => {
    const g = start();
    settle(g, "Mine.");
    const id = dock(g, place);
    if (place === "Late") answer(g, place, "Hold the funeral in working hours");
    answer(g, place, "Declare it solved");
    for (const i of g.world.islands)
      if (i.region === g.region && i.id !== id && i.name !== "Well Away")
        takeIsland(g, i.id, "agreement");
    dock(g, "Well Away");
    answer(g, "Well Away", "Leave it on");
    sendCallers(g, guest);
    g.tick += ticksIn(2);
    dock(g, place);
    const h = copy(g);
    expect(contactOn(h, id)?.name).toBe(who);
    expect(tradePaused(h, id)).toBe(true);
    if (place === "Scuttle") answer(h, place, "Dead");
    const last = card(h, place).card.choices[0];
    expect(last.costs?.coin).toBeGreaterThan(0);
    expect(last.who?.name).not.toBe("Mr. Quill");
    answer(h, place, place === "Scuttle" ? "Put a dash in box nine" : "Go on");
    expect(tradePaused(copy(h), id)).toBe(false);
    expect(holdingOn(h, id)).toBeTruthy();
  },
);

it("lets Tuya settle the returned problem after the sons leave during their outing", () => {
  const g = start();
  settle(g, "Mine.");
  const id = dock(g, "Uulen");
  answer(g, "Uulen", "Declare it solved");
  g.tick += ticksIn(1);
  answer(g, "Uulen", "Take all nine sailing");
  sendCallers(g, "The nine sons of Tengis");
  dock(g, "Uulen");
  const h = copy(g);
  expect(tradePaused(h, id)).toBe(true);
  const last = card(h, "Uulen").card.choices[0];
  expect(last.says).not.toBe("Bring them ashore");
  expect(last.costs?.coin).toBeGreaterThan(0);
  answer(h, "Uulen", "Go on");
  expect(tradePaused(copy(h), id)).toBe(false);
});

it("Bodkin keeps the returned ladder errand at Evermore", () => {
  const g = start();
  settle(g, "Mine.");
  const id = dock(g, "Evermore");
  talk(g, "ashore");
  answer(g, "Evermore", "Ask all four peoples about the ladder");
  answer(g, "Evermore", "Declare it solved");
  sendCallers(g, "Lady Saelind");
  g.tick += ticksIn(1);
  expect(tradePaused(g, id)).toBe(true);
  for (const place of ["Chop", "Doily", "Prompt", "Evermore"]) {
    dock(g, place);
    talk(g, "visit");
  }
  answer(g, "Evermore", "Tell Bodkin about the ladder");
  expect(tradePaused(copy(g), id)).toBe(false);
});

function corrections(g: Game, name: string) {
  return claimCards(g)
    .filter((c) => c.island === land(g, name).id)
    .flatMap((c) => c.card.choices.map((a) => a.says))
    .filter((s) => s.startsWith("Take back"));
}
it.each([
  ["Good Behaviour", "Hold the hearing here", "Use the stamped form"],
  ["Engaged", "Has he put it in writing?", "Use the form"],
  ["Moan", "Listen with Hob", "Open the jar"],
])("cannot correct an answer at %s to spend a missing gift", (name, ordinary, gift) => {
  const g = start();
  settle(g, "Nobody's.");
  dock(g, name);
  if (name === "Moan") answer(g, name, "Ask him to miss one night");
  answer(g, name, ordinary);
  expect(corrections(copy(g), name).some((s) => s.endsWith(gift))).toBe(false);
});

it("spends a form on the last Go on of a correction, leaving none for Ada", () => {
  const g = start();
  settle(g, "Nobody's.");
  const name = "Good Behaviour";
  dock(g, name);
  answer(g, name, "Hold the hearing here");
  dock(g, "Pechat");
  answer(g, "Pechat", "Take a blank form");
  dock(g, name);
  const { island, step, card: c } = card(g, name);
  const choice = c.choices.findIndex((a) => a.says.endsWith("Use the stamped form"));
  const cmd = { type: "respond", island, step, choice } as const;
  expect(obey(g, cmd)).toEqual([]);
  const h = copy(g);
  expect(h.claims.reply).toMatchObject({ choice });
  expect(h.seas.Kopekiya?.facts.blank).toBe(true);
  obey(h, cmd);
  expect(h.seas["The Asylum"]?.facts.stamped).toBe(true);
  dock(h, "Engaged");
  expect(card(h, "Engaged").card.choices.map((a) => a.says)).not.toContain("Use the form");
});

it("correcting a discharge to a hearing does not give the form back", () => {
  const g = start();
  settle(g, "Nobody's.");
  dock(g, "Pechat");
  answer(g, "Pechat", "Take a blank form");
  const name = "Good Behaviour";
  dock(g, name);
  answer(g, name, "Use the stamped form");
  answer(g, name, String(corrections(g, name).find((s) => s.endsWith("Hold the hearing here"))));
  expect(copy(g).seas.Kopekiya?.facts.blank).toBeUndefined();
  expect(g.seas["The Asylum"]?.facts.stamped).toBeFalsy();
});

it.each([true, false])("remembers whether Hob's first answer spent a jar (%s)", (opened) => {
  const g = start();
  settle(g, "Nobody's.");
  g.xp = xpFor(7);
  g.coin = 2000;
  dock(g, "Hush");
  expect(obey(g, { type: "sea-buy", item: "silence" })[0]?.type).toBe("claim-log");
  dock(g, "Moan");
  const jar = "Open the jar",
    listen = "Listen with Hob";
  if (!opened) answer(g, "Moan", "Ask him to miss one night");
  answer(g, "Moan", opened ? jar : listen);
  const options = corrections(copy(g), "Moan");
  expect(options).toEqual([
    opened
      ? "Take back “Open the jar” · Listen with Hob"
      : "Take back “Listen with Hob” · Open the jar",
  ]);
  answer(g, "Moan", String(options[0]));
  expect(copy(g).seas["The Bleeding Edge"]?.facts.silence).toBeUndefined();
});
