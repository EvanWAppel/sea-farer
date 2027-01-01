import { expect, it } from "vitest";
import { contactOn, faceForSpeaker } from "../../src/app/contact";
import { testSeas } from "../../src/app/testing";
import { FIELD } from "../../src/content/battle";
import { guests as people, rules } from "../../src/content/seas/over-my-dead-body-words";
import { SIGHT } from "../../src/content/tuning";
import { partyOf } from "../../src/sim/battle";
import { passBeasts } from "../../src/sim/beasts";
import { confront } from "../../src/sim/boats";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { embark, embarkInSea, type Game, obey } from "../../src/sim/game";
import { takeIsland, waysOnto } from "../../src/sim/holdings";
import { payToll } from "../../src/sim/meeting";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf } from "../../src/sim/sea-memory";
import { talkFor, visitTalk } from "../../src/sim/sea-talk";
import { hazards } from "../../src/sim/seas/join";
import { landing } from "../../src/sim/seas/pleasure";
import { lookAround } from "../../src/sim/sites";
import { lightAt } from "../../src/sim/sky";
import { isNight, ticksIn } from "../../src/sim/state";
import { effectsOf } from "../../src/sim/trades";
import { conversation, type Scene } from "../../src/sim/ur-people";
import { addBeast } from "../helpers/edge";
import { addBoat, joinBattle, meet } from "../helpers/fight";
import { anchorBy } from "../helpers/game";
import { addWeather } from "../helpers/weather";

const sea = "Over My Dead Body";
it("shows the staff, the Callers and Hetsut on their own pages", () => {
  const g = start();
  for (const [speaker, file] of [
    ["Crimp", "crimp"],
    ["Meret", "meret"],
    ["The Callers", "callers"],
    ["King Hetsut", "hetsut"],
  ] as const)
    expect(faceForSpeaker(g, speaker)?.person.portrait).toBe(
      `contacts/over-my-dead-body/${file}.jpg`,
    );
});
function start() {
  const r = testSeas().find((r) => r.name === sea);
  if (!r) throw Error("missing deep sea");
  const g = embarkInSea("midnight", r.id);
  g.memory.introduced = true;
  return g;
}
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  return i;
}
function visit(g: Game, name: string) {
  const i = land(g, name);
  g.work = null;
  anchorBy(g, i);
  g.region = i.region;
  return i.id;
}
const copy = (g: Game) => parseSave(writeSave(g), g.testing);
function talk(g: Game, scene: Scene, pick = 0) {
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const lines: string[] = [];
  while (g.memory.active) {
    const p = conversation(g);
    if (!p) throw Error("missing speech");
    lines.push(p.text);
    expect(p.text.split(/\s+/).length).toBeLessThanOrEqual(62);
    expect(conversation(copy(g))?.text).toBe(p.text);
    const events = obey(
      g,
      p.answers.length
        ? { type: "conversation", scene: "next", choice: pick }
        : { type: "conversation", scene: "next" },
    );
    expect(events[0]?.type).not.toBe("refused");
  }
  return lines.join(" ");
}
function answer(g: Game, says: string) {
  const card = claimCards(g).find((c) => c.card.choices.some((a) => a.says === says));
  if (!card)
    throw Error(
      `${says} missing ${claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))}`,
    );
  const { island, step } = card;
  const choice = card.card.choices.findIndex((a) => a.says === says);
  const cmd = { type: "respond", island, step, choice } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, cmd);
  }
  expect(events[0]?.type).not.toBe("refused");
  return events;
}
const dinner = (g: Game) =>
  claimCards(g).find((c) => c.step === "conflict" && c.island === land(g, "Glare").id);
function invite(g: Game) {
  takeIsland(g, visit(g, "Curfew"), "agreement");
  talk(g, "visit", 1);
  visit(g, "Glare");
  answer(g, "Sit down");
}
it.each([
  ["Send the list", "list"],
  ["A nip", "nip"],
  ["A wrap", "wrap"],
])("shows the picture for %s on the dinner reply", (says, file) => {
  const g = start();
  invite(g);
  answer(g, "Finish the list");
  answer(g, file === "list" ? "Give them the list" : "Make everybody a member");
  const card = dinner(g);
  if (!card) throw Error(says);
  const { island, step } = card;
  const choice = card.card.choices.findIndex((a) => a.says === says);
  obey(g, { type: "respond", island, step, choice });
  expect(g.claims.reply).toMatchObject({ island, step, choice });
  expect(dinner(g)?.card.choices[choice]).toMatchObject({
    after: expect.stringMatching(/\S/),
    picture: {
      path: `outcomes/over-my-dead-body/${file}.jpg`,
      description: expect.stringMatching(/\S/),
    },
  });
});
it("starts in the deep in a frigate, with two shores and a permanent change of light", () => {
  const g = start();
  const r = g.world.regions[g.region];
  expect(r?.ring).toBe("deep");
  expect(g.ship.kind).toBe("frigate");
  expect(
    g.world.islands
      .filter((i) => i.region === g.region)
      .map((i) => i.name)
      .sort(),
  ).toEqual(["Curfew", "Glare"]);
  g.world.islands.reverse();
  visit(g, "Curfew");
  expect(isNight(g)).toBe(true);
  g.tick = ticksIn(0.9);
  const id = visit(g, "Glare");
  expect(isNight(g)).toBe(false);
  expect(contactOn(g, id)?.opening).toContain("FREE FRUNKLE");
  expect(waysOnto(g, id)).toEqual([]);
});
it.each(["none", "one", "both"])(
  "opens a former chart with %s held and can settle without duplicating a claim",
  (how) => {
    const g = embark("old chart");
    const r = g.world.regions.find((r) => r.name === sea);
    if (!r) throw Error("deep");
    r.name = "Thursday Water";
    if (how !== "none") takeIsland(g, land(g, "Glare").id, "agreement");
    if (how === "both") takeIsland(g, land(g, "Curfew").id, "force");
    for (const i of g.world.islands.filter((i) => i.region === r.id)) i.name = `Old ${i.name}`;
    const h = parseSave(writeSave(g));
    const id = visit(h, "Curfew");
    if (how !== "both") takeIsland(h, id, "agreement");
    talk(h, "visit", 1);
    visit(h, "Glare");
    answer(h, "Sit down");
    answer(h, "Finish the list");
    answer(h, "Give them the list");
    answer(h, "Send the list");
    expect(
      parseSave(writeSave(h)).holdings.filter((x) => x.island === land(h, "Glare").id),
    ).toHaveLength(1);
  },
);
it.each(["agreement", "force", null] as const)(
  "paints all three answers after %s and reads all six letters before dinner",
  (how) => {
    const g = start();
    const id = visit(g, "Curfew");
    if (how) takeIsland(g, id, how);
    expect(contactOn(g, id)).not.toHaveProperty("hurt");
    const chair = how === "force" ? "fallen" : "chair";
    expect(faceForSpeaker(g, "Countess Ottoline")?.person.portrait).toBe(
      `contacts/over-my-dead-body/${chair}.jpg`,
    );
    expect(talk(g, "visit")).toContain("his brain");
    answer(g, "Ask Meret to paint her");
    visit(g, "Glare");
    answer(g, "Kind");
    answer(g, "Plain");
    answer(g, "Rude");
    expect(dinner(g)).toBeUndefined();
    visit(g, "Curfew");
    answer(g, "Show her the painting");
    expect(contactOn(copy(g), id)?.description).toContain("painting");
    expect(faceForSpeaker(copy(g), "Countess Ottoline")?.person.portrait).toBe(
      "contacts/over-my-dead-body/ottoline.jpg",
    );
    expect(g.holdings.filter((h) => h.island === id)).toHaveLength(1);
    for (let n = 0; n < 6; n++) {
      visit(g, n % 2 ? "Curfew" : "Glare");
      expect(dinner(g)).toBeUndefined();
      talk(g, "visit", how && n === 3 ? 1 : 0);
    }
    visit(g, "Glare");
    expect(dinner(g)?.card.turns?.join(" ")).toContain(how ? "credit to the night" : "every word");
    expect(dinner(g)?.card.speaker?.portrait).toBe("contacts/over-my-dead-body/join.jpg");
    expect(obey(g, { type: "conversation", scene: "read" })).toEqual([]);
    expect(copy(g).memory.read).toEqual(g.memory.read);
  },
);
it("allows a change of mind and counts a fatal check just once before confirmation", () => {
  const g = start();
  invite(g);
  expect(dinner(g)?.card.choices.map((c) => c.says)).not.toContain("Lady Saelind");
  answer(g, "Finish the list");
  expect(dinner(g)?.card.turns?.join(" ")).not.toContain("died");
  expect(answer(g, "I CAN'T DIE EITHER")).toContainEqual({ type: "sunk" });
  expect(g.losses).toBe(1);
  expect(g.ship.kind).toBe("skiff");
  visit(g, "The Light");
  expect(visitTalk(copy(g))?.speech.lines).toContain(
    "They *checked*. I said at dinner that I couldn't die, and they checked.",
  );
  visit(g, "Glare");
  expect(dinner(copy(g))?.button).toBeUndefined();
  answer(g, "Give them the list");
  expect(dinner(g)?.card.text).toContain(g.player);
  answer(g, "Change my mind");
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  answer(g, "Send the list");
  expect(perksOf(copy(g)).map((p) => p.name)).toEqual(["Friends in Old Places"]);
  expect(dinner(g)).toBeUndefined();
  expect(talk(g, "aboard")).toContain("Why these people?");
  g.ship.anchored = false;
  expect(passClaims(g).some((e) => e.type === "battle-joined")).toBe(true);
  expect(copy(g).battle?.fighters).toHaveLength(2);
});
function guests(g: Game, on: boolean) {
  visit(g, "Checkout");
  answer(g, "Tell him he's dead");
  visit(g, "Evermore");
  talk(g, "ashore");
  answer(g, "Ask all four peoples about the ladder");
  visit(g, "Uulen");
  answer(g, "Take all nine sailing");
  const place = land(g, "Well Away");
  for (const i of g.world.islands.filter((i) => i.region === place.region && i.id !== place.id))
    takeIsland(g, i.id, "agreement");
  if (on) {
    visit(g, "Well Away");
    const c = claimCards(g).find((c) => c.island === place.id);
    if (!c) throw Error("no switch");
    answer(g, c.card.choices[1]?.says ?? "");
  }
}
function sendName(g: Game, name: string) {
  invite(g);
  answer(g, name);
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  answer(g, "Send the list");
}
it("ends the sons' visits to Dad once their names go out", () => {
  const g = start();
  const ordan = land(g, "Ordan");
  for (const i of g.world.islands)
    if (i.region === ordan.region && i !== ordan) takeIsland(g, i.id, "agreement");
  const m = g.seas.Tena;
  if (!m) throw Error("missing Tena");
  m.facts.victory = true;
  visit(g, "Ordan");
  answer(g, "I AM TENGIS");
  answer(g, "Declare them conquered");
  sendName(g, "The nine sons of Tengis");
  const h = copy(g);
  visit(h, "Arcadia");
  h.ship.anchored = false;
  h.tick += ticksIn(10);
  passClaims(h);
  expect(claimCards(h).some((c) => c.card.text.includes("forty coins"))).toBe(false);
  // Older saves even allowed a reply to the sons after they were gone.
  m.facts.alongside = true;
  g.claims.reply = { island: land(g, "Uulen").id, step: -1, choice: 1 };
  const old = copy(g);
  expect(old.claims.reply).toBeNull();
  expect(copy(old).seas.Tena?.facts.alongside).toBeUndefined();
});
it("takes the sons off the passenger list and ends their outing", () => {
  const g = start();
  visit(g, "Uulen");
  answer(g, "Take all nine sailing");
  visit(g, "Curfew");
  g.ship.anchored = false;
  passClaims(g);
  sendName(g, "The nine sons of Tengis");
  const h = copy(g);
  visit(h, "Uulen");
  expect(claimCards(h).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(
    "Bring them ashore",
  );
  expect(h.claims.things).not.toContain("nine undead sons");
  // An earlier save could still carry the passengers.
  g.claims.things.push("nine undead sons");
  expect(copy(g).claims.things).not.toContain("nine undead sons");
  takeIsland(h, visit(h, "Motive"), "agreement");
  visit(h, "Alibi");
  answer(h, "Call everyone in");
  answer(h, "Dot · By the coffee");
  answer(h, "Tell him");
  visit(h, "Uulen");
  const lead = claimCards(h)
    .flatMap((c) => c.card.choices)
    .find((a) => a.says === "Ask about the contact");
  expect(lead?.after).toContain("Tuya");
  expect(lead?.after).not.toContain("Bring them ashore");
  answer(h, "Go on");
  expect(copy(h).holdings.some((x) => x.island === land(h, "Uulen").id)).toBe(true);
});
it("puts a real name on the list first in Dame Agony's praise", () => {
  const g = start();
  visit(g, "Checkout");
  answer(g, "Tell him he's dead");
  takeIsland(g, land(g, "Motive").id, "force");
  sendName(g, "The dead guest");
  visit(g, "Tender");
  expect(landing(copy(g))?.lines.join(" ")).toContain("black and gold boat");
});
it("only sends real names retained at confirmation, preserving their islands and messages", () => {
  const g = start();
  guests(g, false);
  invite(g);
  expect(dinner(g)?.card.choices.map((c) => c.says)).not.toContain("Plongar the Relentless");
  answer(g, "Lady Saelind");
  answer(g, "The dead guest");
  answer(g, "Remove Lady Saelind");
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  expect(dinner(g)?.card.text).toContain("The dead guest");
  expect(dinner(g)?.card.text).not.toContain("Saelind");
  answer(g, "Send the list");
  const h = copy(g);
  const id = visit(h, "Checkout");
  obey(h, { type: "anchor", down: true });
  expect(h.holdings.find((x) => x.island === id)).toBeDefined();
  expect(talk(h, "aboard")).toContain("checked out");
  expect(talkFor(h, "aboard")?.speech.lines.join(" ")).not.toContain("checked out");
});
it.each(["A nip", "A wrap"])(
  "invites all five groups even with only one named, choosing %s",
  (choice) => {
    const g = start();
    guests(g, true);
    invite(g);
    answer(g, "Lady Saelind");
    answer(g, "Finish the list");
    answer(g, "Make everybody a member");
    answer(g, choice);
    expect(perksOf(copy(g)).map((p) => p.name)).toContain("Card-Carrying");
    expect(perksOf(g).map((p) => p.name)).not.toContain("Friends in Old Places");
    const feast = talk(g, "aboard");
    expect(feast).toContain("Is Dad coming?");
    expect(feast).toContain("twelve");
    expect(feast).toContain("a scarf");
    expect(feast).toContain("eighteen slippers");
    expect(feast).toContain("notebook for necks");
    expect(feast).toContain("one elf");
    expect(talk(g, "aboard", 2)).toContain("Why let them stay?");
    expect(copy(g).seas[sea]?.reason).toBe(2);
    visit(g, "Curfew");
    expect(talk(g, "ashore")).toContain("bought the castle");
    expect(talk(g, "ashore")).toContain("sticks");
    expect(talk(g, "visit")).toContain("biscuits");
    visit(g, "Glare");
    expect(talk(g, "ashore")).toContain("forty coins");
    expect(talk(g, "visit")).toContain("I'm on it too.");
    if (choice === "A nip") expect(effectsOf(g).sight).toBeLessThan(1);
    else {
      g.ship.drive = "nuclear";
      for (let n = 0; n < 500; n++) passClaims(g);
      expect(g.seas["The Afterglow"]?.facts.sick).toBeUndefined();
    }
  },
);
it("charges solar at noon and never at midnight and warns the crew before crossing", () => {
  const g = start();
  const r = g.world.regions[g.region];
  if (!r) throw Error("missing sea");
  visit(g, "Glare");
  g.tick = ticksIn(0.9);
  expect(lightAt(g, g.ship)).toBeGreaterThan(0);
  g.ship.anchored = false;
  g.ship.x = r.x + rules.offset + 90;
  expect(passClaims(g)).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("Join") }),
  );
  g.ship.x = r.x + rules.offset - 1;
  passClaims(g);
  expect(effectsOf(g).sight).toBe(0);
  g.tick = ticksIn(1.25);
  passClaims(g);
  expect(lightAt(g, g.ship)).toBe(0);
  expect(effectsOf(g).sight).toBeGreaterThan(0);
});
it("calls for weather once per sea and restores sight after noon", () => {
  const g = start();
  invite(g);
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  answer(g, "Send the list");
  answer(g, "Ask for noon");
  expect(effectsOf(copy(g)).dodge).toBeLessThan(1);
  expect(claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(
    "Ask for midnight",
  );
  g.tick += ticksIn(1);
  expect(effectsOf(g).dodge).toBe(1);
  visit(g, "Checkout");
  answer(g, "Ask for midnight");
  expect(effectsOf(copy(g)).pirates).toBe(0);
});
it("curses a pirate taking coin from this hold for seven days", () => {
  const g = start();
  visit(g, "Glare");
  const buy = { type: "sea-buy", item: "curse" } as const;
  expect(obey(g, buy)).toEqual([{ type: "refused", why: "level" }]);
  g.xp = xpFor(7);
  expect(obey(g, buy)[0]?.type).toBe("claim-log");
  const b = addBoat(g, "pirate");
  meet(g, b, { toll: 40, by: "them" });
  payToll(g);
  joinBattle(g, b);
  const fighter = g.battle?.fighters[1];
  if (!fighter) throw Error("missing pirate");
  expect(partyOf(g, fighter).effects.aim).toBeLessThan(1);
  g.tick += ticksIn(7);
  expect(partyOf(g, fighter).effects.aim).toBe(1);
});

it("remembers each survivor without removing the local ship or blessing", () => {
  const g = start();
  guests(g, true);
  invite(g);
  for (const p of people) answer(g, p.name);
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  answer(g, "Send the list");
  const h = copy(g);
  for (const p of people) {
    const id = visit(h, p.island);
    obey(h, { type: "anchor", down: true });
    expect(contactOn(h, id)?.name).toBe(p.who);
    expect(contactOn(h, id)?.opening).toBe(p.scene);
    expect(talk(h, "aboard")).toContain(p.line);
    expect(talkFor(h, "ashore")?.kind).not.toBe("second");
    expect(contactOn(h, id)?.line).toBe(p.again);
  }
  expect(h.seas["The Afterglow"]?.facts.blessing).toBe(true);
  expect(h.holdings).toEqual(g.holdings);
  expect(h.claimedSkiffs).toEqual(g.claimedSkiffs);
  expect(talk(h, "aboard", 1)).toContain("Why these people?");
  visit(h, "Glare");
  expect(talk(h, "visit")).toContain("Everybody ought to get a turn at dying.");
  expect(talk(h, "ashore")).toContain("east wall");
  visit(h, "Curfew");
  talk(h, "ashore");
  expect(talk(h, "ashore")).toContain("brushes");
  expect(talk(h, "visit")).toContain("dusting");
});
it("keeps both deep perks and gives Dot the same speaker as the island page", () => {
  const g = start();
  visit(g, "Evermore");
  talk(g, "ashore");
  answer(g, "Ask all four peoples about the ladder");
  invite(g);
  answer(g, "Lady Saelind");
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  answer(g, "Send the list");
  takeIsland(g, visit(g, "Motive"), "agreement");
  visit(g, "Alibi");
  answer(g, "Call everyone in");
  answer(g, "Dot · By the coffee");
  const closed = copy(g);
  answer(closed, "Tell him");
  visit(closed, "Evermore");
  expect(answer(closed, "Ask about the contact")).toContainEqual(
    expect.objectContaining({ type: "claim-log", text: expect.stringContaining("Bodkin") }),
  );
  answer(closed, "Ask for noon");
  expect(copy(closed).seas[sea]?.facts.weather).toBe("noon");

  answer(g, "Keep her secret");
  const h = copy(g);
  expect(
    perksOf(h)
      .map((p) => p.name)
      .sort(),
  ).toEqual(["Friends in Old Places", "Open Question"]);
  const id = visit(h, "Evermore");
  expect(contactOn(h, id)?.name).toBe("Bodkin");
  const arrival = obey(h, { type: "anchor", down: true });
  expect(arrival).toContainEqual(
    expect.objectContaining({ type: "claim-log", text: expect.stringContaining("Dot\tBodkin") }),
  );
});
it("keeps lies harmless, and does not offer strangers or a crew who got up once", () => {
  const g = start();
  visit(g, "Lounger");
  answer(g, "Swap the grapefruit");
  takeIsland(g, visit(g, "Checkout"), "force");
  takeIsland(g, visit(g, "Uulen"), "agreement");
  g.losses = 4;
  invite(g);
  const options = dinner(g)?.card.choices.map((a) => a.says);
  expect(options).toContain("Hildy and Gert");
  for (const p of people) expect(options).not.toContain(p.name);
  answer(g, "Hildy and Gert");
  answer(g, "Finish the list");
  expect(dinner(copy(g))?.card.turns?.join(" ")).toContain("died four times");
  answer(g, "Give them the list");
  answer(g, "Send the list");
  expect(talk(g, "aboard")).toContain("guess how old");
  visit(g, "Arcadia");
  g.ship.anchored = false;
  expect(passClaims(g).some((e) => e.type === "battle-joined")).toBe(false);
  visit(g, "Glare");
  g.ship.anchored = false;
  expect(passClaims(g)).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("Rinky Forebood") }),
  );
});
it("allows silence, takes nobody with a blank list and remembers that the player declined the button", () => {
  const g = start();
  visit(g, "Checkout");
  answer(g, "Tell him he's dead");
  invite(g);
  answer(g, "Say nothing");
  expect(dinner(g)?.button).toBeDefined();
  obey(g, { type: "conversation", scene: "read", island: land(g, "Glare").id });
  obey(g, { type: "conversation", scene: "close" });
  expect(dinner(copy(g))?.button).toBeUndefined();
  obey(g, { type: "conversation", scene: "read", island: land(g, "Glare").id });
  expect(dinner(g)?.button).toBeUndefined();
  answer(g, "Give them the list");
  answer(g, "Send the list");
  expect(talk(g, "aboard")).toContain("Three hundred doors");
  expect(g.seas[sea]?.facts.hunt).toBeUndefined();
  expect(talkFor(g, "ashore")).toBeUndefined();
});
it("shows the bats and sand, rests the crew and moves sand only when out of sight", () => {
  const g = start();
  const normal = effectsOf(g).speed;
  const danger = hazards(g);
  if (!danger?.bats) throw Error("no bats");
  Object.assign(g.ship, danger.bats);
  expect(passClaims(g)).toContainEqual(
    expect.objectContaining({ text: expect.stringContaining("A nip") }),
  );
  expect(effectsOf(g).speed).toBe(normal * rules.slow);
  Object.assign(g.ship, danger.bar);
  const hp = g.ship.hull;
  g.tick = ticksIn(1);
  passClaims(g);
  expect(g.ship.hull).toBeLessThan(hp);
  expect(hazards(g)?.bar).toEqual(danger.bar);
  expect(effectsOf(g).speed).toBe(normal);
  visit(g, "Curfew");
  g.tick = ticksIn(2);
  passClaims(g);
  expect(hazards(copy(g))?.bar).not.toEqual(danger.bar);
  invite(g);
  answer(g, "Finish the list");
  answer(g, "Make everybody a member");
  answer(g, "A nip");
  expect(hazards(g)?.bats).toBeUndefined();
  expect(talk(g, "aboard")).toContain("I've got *nobody*");
});
it("lets no other crew keep a curse or a nip from the previous game", () => {
  const g = start();
  invite(g);
  answer(g, "Finish the list");
  answer(g, "Make everybody a member");
  answer(g, "A nip");
  visit(g, "Curfew");
  g.ship.gear = [];
  expect(effectsOf(g).sight).toBeGreaterThan(1);
  expect(effectsOf(embark("green")).sight).toBe(1);
});

it("keeps the Caller fight to eight hands once per unsafe sea and lets the player sail away", () => {
  const g = start();
  g.losses = 1;
  invite(g);
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  answer(g, "Send the list");
  g.ship.anchored = false;
  passClaims(g);
  const boat = g.boats.find((b) => b.name === "The Callers");
  expect(boat?.ship.hands).toBe(8);
  const fighter = g.battle?.fighters[0];
  if (!fighter) throw Error("missing ship");
  fighter.at = { q: FIELD.radius, r: 0 };
  fighter.facing = 0;
  expect(obey(g, { type: "battle", act: { do: "flee" } })).toContainEqual(
    expect.objectContaining({ type: "battle-over", how: "fled" }),
  );
  expect(g.boats.some((b) => b.name === "The Callers")).toBe(false);
  expect(passClaims(copy(g)).some((e) => e.type === "battle-joined")).toBe(false);
  visit(g, "Lounger");
  g.ship.anchored = false;
  expect(passClaims(g).some((e) => e.type === "battle-joined")).toBe(true);
});
it("uses noon to find nearby sites and midnight to hide even from a patrol", () => {
  const g = start();
  invite(g);
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  answer(g, "Send the list");
  const patrol = addBoat(g, "patrol");
  answer(g, "Ask for midnight");
  expect(confront(g, patrol)).toEqual([]);
  expect(g.battle).toBeNull();
  visit(g, "Lounger");
  answer(g, "Ask for noon");
  const site = g.world.sites.find((s) => !s.home);
  if (!site) throw Error("missing site");
  Object.assign(site, { known: false, x: g.ship.x + SIGHT.site * 2, y: g.ship.y });
  lookAround(g);
  expect(site.known).toBe(true);
});
it("refuses a false record of membership or an invented death", () => {
  const g = start();
  invite(g);
  const f = g.seas[sea]?.facts;
  if (!f) throw Error("missing sea");
  f.elf = true;
  expect(() => copy(g)).toThrow(/seas/);
  delete f.elf;
  f["member:plongar"] = true;
  expect(() => copy(g)).toThrow(/seas/);
  delete f["member:plongar"];
  f.hunt = true;
  expect(() => copy(g)).toThrow(/seas/);
});
it("loses the ship on a fatal scrape, before the save is made", () => {
  const g = start();
  Object.assign(g.ship, hazards(g)?.bar, { hull: 1 });
  expect(passClaims(g)).toContainEqual({ type: "sunk" });
  expect(copy(g).losses).toBe(1);
  visit(g, "The Light");
  expect(visitTalk(copy(g))?.speech.lines.join(" ")).toContain("Rock. It was on the chart.");
});
it("lets a returned hand go and leaves the monsters alone", () => {
  const g = start();
  guests(g, true);
  const h = g.ship.logbook?.crew[0],
    after = g.seas["The Afterglow"];
  if (!h || !after) throw Error("missing crew");
  after.facts[`returned:${h.name}`] = true;
  g.seas["The Small Hours"] = { ...blankSea(), arrived: true };
  takeIsland(g, visit(g, "Curfew"), "agreement");
  talk(g, "visit", 1);
  visit(g, "Glare");
  expect(dinner(g)?.card.turns?.join(" ")).toContain("sniffs");
  answer(g, "Sit down");
  answer(g, "Ask about the monsters in The Small Hours");
  expect(dinner(copy(g))?.card.choices.map((a) => a.says)).not.toContain(
    "Ask about the monsters in The Small Hours",
  );
});
it("remembers the hat delivery even after reporting back to Bodkin", () => {
  const g = start();
  visit(g, "Tall Order");
  answer(g, "Take the hat to Evermore");
  visit(g, "Evermore");
  answer(g, "Hand it over");
  invite(g);
  answer(g, "Lady Saelind");
  visit(g, "Tall Order");
  answer(g, "Lady Saelind");
  visit(g, "Glare");
  expect(dinner(copy(g))?.card.choices.some((a) => a.says === "Remove Lady Saelind")).toBe(true);
});
it("gives a follower who steals food a week without a second helping", () => {
  const g = start();
  visit(g, "Glare");
  g.xp = xpFor(7);
  obey(g, { type: "sea-buy", item: "curse" });
  g.ship.anchored = false;
  g.ship.hold.provisions = 30;
  const thief = addBeast(g, "follower", 100, { next: g.tick });
  expect(passBeasts(g, 0).some((e) => e.type === "beast-ate")).toBe(true);
  expect(thief.next).toBe(g.tick + ticksIn(7));
});
it("gives Ottoline Bev's box once and calls the bats off before the dinner", () => {
  const g = start();
  visit(g, "Curfew");
  passClaims(g);
  g.claims.things.push(rules.box);
  answer(g, "Give Ottoline the box");
  expect(g.claims.things).not.toContain(rules.box);
  expect(hazards(copy(g))?.bats).toBeUndefined();
  expect(claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(
    "Give Ottoline the box",
  );
});
it("does not read invented records of the Callers, their weather or their list", () => {
  const g = start();
  invite(g);
  const f = g.seas[sea]?.facts;
  if (!f) throw Error(sea);
  for (const [key, value] of Object.entries({
    boat: 123456,
    weather: "noon",
    pending: "elf",
    post: "6",
    feast: true,
    bar: 25,
  })) {
    const old = f[key];
    f[key] = value;
    expect(() => copy(g), key).toThrow(/seas/);
    if (old === undefined) delete f[key];
    else f[key] = old;
  }
});
it("slows only a wet start with the honorary wrap", () => {
  const g = start();
  invite(g);
  answer(g, "Finish the list");
  answer(g, "Make everybody a member");
  answer(g, "A wrap");
  const dry = effectsOf(g).speed;
  const { x, y } = g.ship;
  addWeather(g, { x, y });
  g.ship.speed = 0;
  passClaims(g);
  expect(effectsOf(g).speed).toBe(dry * rules.rain);
  g.ship.speed = rules.windup;
  passClaims(g);
  expect(effectsOf(g).speed).toBe(dry);
});
it("puts a captain who has washed up behind the real names and never catches up", () => {
  const g = start();
  g.losses = 2;
  visit(g, "Checkout");
  answer(g, "Tell him he's dead");
  invite(g);
  answer(g, "The dead guest");
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  answer(g, "Send the list");
  expect(talk(copy(g), "aboard")).toContain("compliment");
  g.ship.anchored = false;
  expect(passClaims(g).some((e) => e.type === "battle-joined")).toBe(false);
});
it("takes the sixty chair portraits down when the painting arrives", () => {
  const g = start();
  const id = visit(g, "Curfew");
  expect(contactOn(g, id)?.opening).toContain("Sixty portraits");
  answer(g, "Ask Meret to paint her");
  visit(g, "Glare");
  for (let n = 0; n < 3; n++) answer(g, "Kind");
  visit(g, "Curfew");
  answer(g, "Show her the painting");
  expect(contactOn(copy(g), id)?.opening).not.toContain("Sixty portraits");
});

it("shows the members at home, keeps the work and prevents the first exposure warning", () => {
  const g = start();
  guests(g, true);
  invite(g);
  answer(g, "Finish the list");
  answer(g, "Make everybody a member");
  answer(g, "A wrap");
  const h = copy(g);
  for (const p of people) {
    const id = visit(h, p.island);
    const c = contactOn(h, id);
    expect(c?.opening).toContain(
      "extra" in p ? p.extra : p.id === "quill" ? "both forms" : "scarf",
    );
    expect(c && "membership" in c && c.membership).toBe(p.id === "elf" ? "fang" : "bandage");
  }
  visit(h, "Uulen");
  const tuya = contactOn(h, land(h, "Uulen").id);
  expect(tuya?.line).not.toContain("can find his own slippers");
  expect(tuya?.opening).not.toContain(tuya?.line || "missing");

  h.ship.drive = "nuclear";
  h.ship.anchored = false;
  const events = passClaims(h);
  expect(events.some((e) => e.type === "claim-log" && e.text.includes("scrap-sickness"))).toBe(
    false,
  );
  expect(h.seas["The Afterglow"]?.facts.exposure).toBeUndefined();
});
it("lets Bodkin deal with both the parcel and the torn page, and finish both errands", () => {
  const g = start();
  visit(g, "Evermore");
  talk(g, "ashore");
  answer(g, "Ask all four peoples about the ladder");
  visit(g, "Tall Order");
  answer(g, "Take the hat to Evermore");
  sendName(g, "Lady Saelind");
  const h = copy(g);
  for (const name of ["Evermore", "Chop", "Doily", "Prompt"]) {
    visit(h, name);
    if (name === "Evermore") expect(visitTalk(h)?.speaker).toBe("Bodkin");
    talk(h, "visit");
  }
  visit(h, "Evermore");
  const choices = claimCards(h).flatMap((c) => c.card.choices);
  expect(choices.some((a) => a.after?.includes("start you a page"))).toBe(false);
  answer(h, "Hand it over");
  answer(h, "Tell Bodkin about the ladder");
  visit(h, "Tall Order");
  answer(h, "Say nothing");
  for (const name of ["Tall Order", "Evermore"])
    expect(copy(h).holdings.some((x) => x.island === land(h, name).id)).toBe(true);
});
it("keeps Reg's new job at both offices and the casserole at Late", () => {
  const g = start();
  guests(g, true);
  invite(g);
  answer(g, "Plongar the Relentless");
  answer(g, "Mr. Quill");
  answer(g, "Finish the list");
  answer(g, "Give them the list");
  answer(g, "Send the list");
  const h = copy(g);
  for (const name of ["Scuttle", "Late"]) {
    const id = visit(h, name);
    const p = h.claims.problems.find((p) => p.island === id);
    if (!p) throw Error(name);
    p.step = 1;
    p.claimed = false;
    expect(
      claimCards(h)
        .filter((c) => c.island === id)
        .flatMap((c) => c.card.choices.map((a) => a.says)),
    ).toEqual([]);
  }
  expect(contactOn(h, visit(h, "Scuttle"))?.opening).toContain("bunker");
  expect(contactOn(h, visit(h, "Well Away"))?.name).toBe("Reg");
  expect(contactOn(h, visit(h, "Late"))?.name).toContain("casserole");
  expect(talkFor(h, "ashore")?.speech.lines.join(" ") ?? "").not.toContain("casserole");
});

it("doesn't let I Stand Corrected speak for the empty ice", () => {
  const g = start();
  visit(g, "Checkout");
  answer(g, "Tell him he's dead");
  sendName(g, "The dead guest");
  const h = copy(g);
  h.seas["Fixing To"] = { ...blankSea(), arrived: true, facts: { end: "corrected" } };
  visit(h, "Checkout");
  expect(
    claimCards(h)
      .flatMap((c) => c.card.choices.map((a) => a.says))
      .join(" "),
  ).not.toContain("Chip round him");
});

it("the committee stops following when the casserole takes Quill's desk", () => {
  const g = start();
  visit(g, "Lid");
  talk(g, "ashore", 1);
  guests(g, true);
  sendName(g, "Mr. Quill");
  const h = copy(g);
  expect(h.seas["The Afterglow"]?.facts.following).toBe(true);
  visit(h, "Tick");
  expect(talkFor(h, "ashore")).toBeUndefined();
});
