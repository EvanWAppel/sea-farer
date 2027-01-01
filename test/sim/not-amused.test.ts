import { expect, it } from "vitest";
import { contactOn } from "../../src/app/contact";
import { Session } from "../../src/app/session";
import { testSeas } from "../../src/app/testing";
import { DEALS } from "../../src/content/powers";
import { confront, isHunter, newName } from "../../src/sim/boats";
import { passCaptains } from "../../src/sim/captains";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { playersMight, standing } from "../../src/sim/dealings";
import { embark, embarkInSea, type Game, obey, step } from "../../src/sim/game";
import { holdingOn, takeIsland, waysOnto } from "../../src/sim/holdings";
import { demandOdds } from "../../src/sim/meeting";
import { seedRng } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf } from "../../src/sim/sea-memory";
import { talkFor } from "../../src/sim/sea-talk";
import { hearses } from "../../src/sim/seas/not-amused";
import { ticksIn } from "../../src/sim/state";
import { barToRock } from "../../src/sim/story";
import { effectsOf } from "../../src/sim/trades";
import { conversation, type Scene } from "../../src/sim/ur-people";
import { regionAt } from "../../src/sim/world";
import { addBoat, hex, setBattle } from "../helpers/battle";
import { command } from "../helpers/captains";
import { neighbours } from "../helpers/dealings";
import { anchorBy } from "../helpers/game";
import { beforeComposure } from "../helpers/not-amused";

it("names the four islands in the fifth crossing and offers a test start", () => {
  const { world } = embark("Thursday");
  const reach = (name: string) => {
    const r = world.regions.find((r) => r.name === name);
    if (!r) throw Error(name);
    return r;
  };
  const a = reach("The Afterglow"),
    b = reach("The Small Hours");
  const r = regionAt(world, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const islands = world.islands.filter((i) => i.region === r.id);
  expect([r.name, ...islands.map((i) => i.name).sort()]).toEqual([
    "Not Amused",
    "Composure",
    "Crape",
    "Hold Still",
    "Long Face",
  ]);
  expect(r).toMatchObject({ ring: "stopover", difficulty: 5 });
  expect(testSeas()).toContainEqual(expect.objectContaining({ id: r.id, name: r.name }));
  expect(embarkInSea("Gravy", r.id).region).toBe(r.id);
});

const sea = "Not Amused";
function start() {
  const g = embark("Wilf");
  const r = g.world.regions.find((r) => r.name === sea);
  if (!r) throw Error(sea);
  return embarkInSea("Wilf", r.id);
}
function place(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  return i;
}
function shore(g: Game, name: string) {
  const i = place(g, name);
  anchorBy(g, i);
  g.region = i.region;
  return i.id;
}
const copy = (g: Game) => parseSave(writeSave(g), g.testing);
function say(g: Game, scene: Scene, answer?: string) {
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const lines = [];
  while (g.memory.active) {
    const p = conversation(copy(g));
    if (!p) throw Error("Missing turn");
    lines.push(p.text);
    expect(p.text.split(/\s+/).length).toBeLessThanOrEqual(62);
    const choice = p.answers.findIndex((a) => a.label === answer);
    if (p.answers.length) expect(choice, answer).toBeGreaterThanOrEqual(0);
    expect(
      obey(g, { type: "conversation", scene: "next", ...(p.answers.length ? { choice } : {}) })[0]
        ?.type,
    ).not.toBe("refused");
  }
  return lines.join(" ");
}
function choose(g: Game, name: string, label: string) {
  const id = place(g, name).id;
  const card = claimCards(g).find((c) => c.island === id);
  if (!card) throw Error(`Missing card for ${name}`);
  const choice = card.card.choices.findIndex((a) => a.says === label);
  expect(choice, label).toBeGreaterThanOrEqual(0);
  const cmd = { type: "respond", island: id, step: card.step, choice } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(copy(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, cmd);
  }
  expect(events[0]?.type).not.toBe("refused");
  return card.card.choices[choice]?.after;
}
const straight = ["He bears it well.", "A moving piece.", "Amen."];
function attend(g: Game) {
  shore(g, "Composure");
  for (const a of straight) say(g, "ashore", a);
  expect(say(g, "ashore")).toContain("the dog's");
}
it("adds only a safe palace rock and credits an old stopover claim", () => {
  const g = start(),
    palace = place(g, "Composure");
  const crape = place(g, "Crape");
  beforeComposure(g);
  expect(barToRock(g.world, palace)).toBeNull();
  takeIsland(g, crape.id, "agreement");
  const updated = copy(g);
  expect(updated.seas[sea]?.bought).toContain(crape.id);
  expect(place(copy(updated), "Composure").id).toBe(palace.id);
});
it.each(["Swap him round!", "That's a duck.", "Say nothing, and shake"])(
  "starts Thursday again after %s without charge",
  (wrong) => {
    const g = start(),
      coin = g.coin,
      before = g.tick;
    shore(g, "Composure");
    for (const a of straight) {
      if (talkFor(g, "ashore")?.speech.answers?.some((b) => b.label === wrong)) break;
      say(g, "ashore", a);
    }
    expect(say(g, "ashore", wrong)).toContain("tall hats");
    expect(g.coin).toBe(coin);
    expect(g.tick).toBe(before);
    attend(g);
    expect(talkFor(g, "ashore")).toBeUndefined();
  },
);
it("takes the sheep only to a holding, including Arcadia, Pip beyond the buoy for an hour and a photograph back to tea", () => {
  const g = start();
  attend(g);
  const crape = shore(g, "Crape");
  choose(g, "Crape", "Take the sheep");
  const school = shore(g, "Long Face");
  expect(claimCards(g).some((c) => c.island === crape)).toBe(false);
  choose(g, "Long Face", "Take Pip past the last buoy");
  expect(claimCards(g).some((c) => c.island === school)).toBe(false);
  Object.assign(g.ship, { x: place(g, "Long Face").x + 5000, anchored: false });
  expect(claimCards(g).find((c) => c.island === school)?.card.speaker).toMatchObject({
    name: "Pip",
    portrait: "outcomes/not-amused/buoy.jpg",
  });
  const before = g.tick;
  expect(choose(g, "Long Face", "Let Pip laugh")).toContain("floated");
  expect(g.tick - before).toBe(ticksIn(1 / 24));
  shore(g, "Long Face");
  choose(g, "Long Face", "Bring Pip home");
  expect(holdingOn(g, school)).toBeDefined();
  const home = shore(g, "Arcadia");
  choose(g, "Crape", "Leave the sheep here");
  expect(contactOn(copy(g), home)?.opening).toContain("bow");
  expect(holdingOn(g, crape)).toBeTruthy();
  const studio = shore(g, "Hold Still");
  expect(choose(g, "Hold Still", "The medals")).toContain("spoon");
  expect(holdingOn(g, studio)).toBeFalsy();
  expect(choose(g, "Hold Still", "He's looking out of the picture")).toContain("spoiled");
  expect(holdingOn(copy(g), studio)).toBeTruthy();
  shore(g, "Composure");
  expect(claimCards(copy(g))[0]?.card.turns?.[0]).toContain("Who is he looking at?");
});
function tea(g: Game) {
  attend(g);
  for (const name of ["Crape", "Long Face", "Hold Still"]) {
    const id = shore(g, name);
    expect(waysOnto(g, id)).toEqual(["agreement", "force"]);
    takeIsland(g, id, "agreement");
    expect(claimCards(g).some((c) => c.island === id && c.step === 0)).toBe(false);
    expect(say(g, "visit", "About the King")).toMatch(/bishop|tall one|wasn't me/);
  }
  shore(g, "Composure");
  const pick = (s: string) => choose(g, "Composure", s);
  expect(claimCards(g)[0]?.card.scene).toContain("coffin");
  expect(claimCards(g)[0]?.card.turns).toHaveLength(3);
  expect(pick("High and cross")).toContain("That isn't him");
  pick("Low, and rather hurt.");
  pick("the tall one");
  pick("It wasn't me.");
  return pick;
}
it("shows the sheep, Pip beyond the buoy and each of the three scenes at Composure", () => {
  const g = start();
  const picture = (label: string, file: string) => {
    const answer = claimCards(g)
      .flatMap((c) => c.card.choices)
      .find((a) => a.says === label);
    expect(answer, label).toMatchObject({
      picture: {
        path: `outcomes/not-amused/${file}.jpg`,
        description: expect.stringMatching(/\S/),
      },
    });
  };
  attend(g);
  shore(g, "Crape");
  choose(g, "Crape", "Take the sheep");
  shore(g, "Long Face");
  picture("Take Pip past the last buoy", "buoy");
  choose(g, "Long Face", "Take Pip past the last buoy");
  Object.assign(g.ship, { x: place(g, "Long Face").x + 5000, anchored: false });
  picture("Let Pip laugh", "buoy");
  choose(g, "Long Face", "Let Pip laugh");
  shore(g, "Long Face");
  picture("Bring Pip home", "buoy");
  choose(g, "Long Face", "Bring Pip home");
  picture("Leave the sheep here", "sheep");
  shore(g, "Arcadia");
  picture("Leave the sheep here", "sheep");
  choose(g, "Crape", "Leave the sheep here");
  shore(g, "Hold Still");
  choose(g, "Hold Still", "He's looking out of the picture");
  shore(g, "Composure");
  for (const part of ["Low, and rather hurt.", "the tall one", "It wasn't me."])
    choose(g, "Composure", part);
  picture("At the anniversary service", "service");
  picture("Behind a closed door", "door");
  picture("LET OFF THE OTHER ONE", "anthem");
});
it("spends the offer on leaving and opens the vault at the burial, after the law ends", () => {
  const g = start();
  tea(g);
  expect(claimCards(g)[0]?.card.scene).toContain("vault");
  const island = place(g, "Composure").id;
  expect(obey(g, { type: "conversation", scene: "read", island })).toEqual([]);
  expect(obey(g, { type: "conversation", scene: "close" })).toEqual([]);
  expect(claimCards(copy(g))[0]?.button).toBeUndefined();
  const answer = { type: "respond", island, step: "conflict", choice: 0 } as const;
  expect(obey(g, answer)).toEqual([]);
  const session = new Session(copy(g));
  session.order(answer);
  expect(session.notices.map((n) => n.text).join(" ")).toMatch(
    /law ends.*bury him.*open the vault.*Comic Relief/,
  );
  const log = obey(g, answer)
    .flatMap((e) => (e.type === "claim-log" ? [e.text] : []))
    .join(" ");
  expect(log).toMatch(/law ends.*bury him.*open the vault.*Comic Relief/);
});
it("reduces sight by the dye works and gives hearses right of way", () => {
  const g = start();
  shore(g, "Crape");
  g.ship.anchored = false;
  const sight = effectsOf(g).sight;
  expect(step(g, [])).toContainEqual(
    expect.objectContaining({ text: "Black fog from the dye works. You can't see very far." }),
  );
  const centre = g.world.regions[g.region];
  if (!centre) throw Error(sea);
  Object.assign(g.ship, hearses(g, centre)[0], { speed: 10 });
  expect(effectsOf(g).sight).toBeGreaterThan(sight);
  expect(step(g, [])).toContainEqual(
    expect.objectContaining({
      text: "A hearse has right of way over everything. You have to stop.",
    }),
  );
  expect(g.ship.speed).toBe(0);
});
it.each([
  ["At the anniversary service", "Comic Relief"],
  ["Behind a closed door", "Discreet"],
] as const)("settles %s after one optional anthem and remembers Pip's answer", (where, perk) => {
  const g = start();
  const pick = tea(g);
  expect(pick("LET OFF THE OTHER ONE")).toContain("eleven seconds");
  expect(perksOf(copy(g))).toEqual([]);
  expect(claimCards(g)[0]?.button).toBeUndefined();
  expect(pick(where)).toContain("fucker");
  expect(holdingOn(g, place(g, "Composure").id)).toBeTruthy();
  expect(perksOf(copy(g))[0]?.name).toBe(perk);
  say(g, "intro", "Of course I knew.");
  expect(say(g, "aboard", "It was funny.")).toMatch(/enough|isn't fair/);
  expect(copy(g).seas[sea]?.reason).toBe(1);
  shore(g, "Arcadia");
  expect(say(g, "aboard", "Say it was nice")).toContain("restful");
  expect(say(g, "aboard")).toMatch(/statue|cupboard/);
  expect(copy(g).seas[sea]?.replied).toBe(true);
});
it("sells black sails without a funeral, slows the ship and remembers witnesses to actual fire", () => {
  const g = start();
  shore(g, "Crape");
  expect(say(g, "ashore")).toContain("bombazine");
  expect(talkFor(g, "ashore")).toBeUndefined();
  const speed = effectsOf(g).speed;
  expect(obey(g, { type: "sea-buy", item: "black-sails" })[0]?.type).not.toBe("refused");
  expect(effectsOf(copy(g)).speed).toBeLessThan(speed);
  g.ship.anchored = false;
  const patrol = addBoat(g, { x: g.ship.x + 20 }, "patrol");
  const pirate = addBoat(g, { x: g.ship.x + 40 });
  expect(passClaims(g)).toContainEqual({
    type: "claim-log",
    text: "They see your black sails, and take their hats off.",
  });
  expect(passClaims(g)).toEqual([]);
  expect(isHunter(g, pirate)).toBe(false);
  for (const b of [patrol, pirate])
    expect(confront(g, b).some((e) => e.type === "hailed" || e.type === "battle-joined")).toBe(
      false,
    );
  setBattle(g, { at: hex(0, 0), facing: 1 }, { at: hex(2, 0), facing: 1 });
  expect(obey(g, { type: "battle", act: { do: "fire", at: 1, aim: "ship" } })).toContainEqual(
    expect.objectContaining({
      type: "battle",
      note: expect.objectContaining({ what: "fired", who: 0 }),
    }),
  );
  expect(effectsOf(g).speed).toBe(speed);
  g.battle = null;
  expect(choose(g, "Crape", "Raise black sails")).toBe("The black sails are up.");
  expect(isHunter(g, pirate)).toBe(true);
  expect(isHunter(g, addBoat(g))).toBe(false);
  g.tick += ticksIn(1);
  expect(isHunter(g, pirate)).toBe(false);
});
it("keeps black sails on the ship they were bought for", () => {
  const g = start();
  shore(g, "Crape");
  const original = g.called;
  const draw = () => newName(g, seedRng("sails"));
  const ship = draw();
  g.called = ship;
  obey(g, { type: "sea-buy", item: "black-sails" });
  const slow = effectsOf(g).speed;
  g.called = original;
  expect(effectsOf(g).speed).toBeGreaterThan(slow);
  expect(draw()).not.toBe(ship);
});
it("helps crews recover and makes a demand less convincing", () => {
  const g = start();
  const pick = tea(g);
  const other = addBoat(g, { gear: g.ship.gear }, "trader");
  g.meeting = { boat: other.id, by: "you", toll: null, talked: false, demanded: false };
  const odds = demandOdds(g);
  g.meeting = null;
  pick("At the anniversary service");
  const captain = command(g, {}, { loyalty: 25 });
  g.tick += ticksIn(1);
  passCaptains(g, 1);
  expect(captain.loyalty).toBeGreaterThan(25.5);
  g.meeting = { boat: other.id, by: "you", toll: null, talked: false, demanded: false };
  expect(demandOdds(g)).toBeLessThan(odds);
});
it("hears a price only once per place with Discreet", () => {
  const g = start();
  tea(g)("Behind a closed door");
  shore(g, "Crape");
  const visit = () =>
    obey(g, { type: "anchor", down: true }).filter(
      (e) => e.type === "claim-log" && e.text.includes("coin"),
    );
  expect(visit()).toHaveLength(1);
  expect(visit()).toHaveLength(0);
});

it("makes it harder to frighten a power into paying tribute", () => {
  const g = neighbours();
  const theirs = g.domains.filter((d) => d.by === "bureau");
  for (const d of theirs) d.strength = playersMight(g) / (DEALS.bePaid.fear * 1.1 * theirs.length);
  expect(standing(g, "bureau", "be-paid")).toBeNull();
  g.seas[sea] = { ...blankSea(), facts: { end: "public" } };
  expect(standing(g, "bureau", "be-paid")).toBe("unafraid");
});
it("keeps the three grudges, clues and paid amends separate", () => {
  const g = start();
  attend(g);
  for (const [name, hurt, won] of [
    ["Crape", "bandage", "wool"],
    ["Long Face", "collars", "came back"],
    ["Hold Still", "fist", "print"],
  ] as const) {
    const id = shore(g, name);
    takeIsland(g, id, "force");
    expect(say(g, "ashore")).toContain(hurt);
    expect(say(g, "visit", "About the King")).toMatch(/bishop|tall one|wasn't me/);
    expect(claimCards(g).some((c) => c.island === id)).toBe(false);
    expect(say(g, "amends")).toContain(won);
    expect(talkFor(copy(g), "amends")).toBeUndefined();
  }
});
it("waits for another sea, then gives Pip his own voice and Mr. Switch the answer", () => {
  const g = start();
  tea(g)("Behind a closed door");
  g.memory.introduced = true;
  say(g, "aboard", "I don't know.");
  expect(contactOn(g, shore(g, "Coalhole"))?.opening).toContain("I don't know.");
  shore(g, "Long Face");
  expect(talkFor(g, "ashore")).toBeUndefined();
  const stop = g.world.islands.find(
    (i) => i.region !== g.region && g.world.regions[i.region]?.ring === "stopover",
  );
  if (!stop) throw Error("Missing stopover");
  g.claims.conflicts.push({ island: stop.id, result: true });
  expect(talkFor(g, "ashore")).toBeUndefined();
  g.claims.conflicts.pop();
  const host = place(g, "Ordan");
  for (const i of g.world.islands)
    if (i.region === host.region && i !== host) takeIsland(g, i.id, "agreement");
  const tena = g.seas.Tena;
  if (!tena) throw Error("Tena");
  tena.facts.victory = true;
  shore(g, "Ordan");
  choose(g, "Ordan", "Declare them conquered");
  for (const [name, speaker, line] of [
    ["Long Face", "Pip", "badge"],
    ["Hold Still", "Septimus Flint", "moved"],
    ["Composure", "Queen Honoria", "educated"],
  ] as const) {
    shore(g, name);
    expect(talkFor(g, "ashore")?.speaker).toBe(speaker);
    expect(say(g, "ashore")).toContain(line);
    expect(talkFor(copy(g), "ashore")).toBeUndefined();
  }
});

it("restores full speed on lowering black sails", () => {
  const g = start();
  shore(g, "Crape");
  const speed = effectsOf(g).speed;
  obey(g, { type: "sea-buy", item: "black-sails" });
  expect(choose(g, "Crape", "Lower black sails")).toBe("The black sails are down.");
  expect(effectsOf(copy(g)).speed).toBe(speed);
});
it("stops describing enforcement after the anniversary service", () => {
  const g = start();
  tea(g)("At the anniversary service");
  expect(say(g, "visit", "About the law")).not.toContain("It isn't a cruel law");
});
