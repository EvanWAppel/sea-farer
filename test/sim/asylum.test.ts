import { expect, it } from "vitest";
import { contactOn, faceForSpeaker, topicsOn } from "../../src/app/contact";
import { Session } from "../../src/app/session";
import { bedOf } from "../../src/app/sounds";
import { testSeas } from "../../src/app/testing";
import { SEA_CLAIMS } from "../../src/content/claiming";
import { wards } from "../../src/content/seas/asylum-words";
import { locals } from "../../src/content/seas/the-united-words";
import { DAYLIGHT, TICKS_PER_SECOND } from "../../src/content/tuning";
import { fight, partyOf, startBattle } from "../../src/sim/battle";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { mostHands } from "../../src/sim/fittings";
import { embark, type Game, handlingOf, obey } from "../../src/sim/game";
import { takeIsland, waysOnto } from "../../src/sim/holdings";
import { loseShip } from "../../src/sim/loss";
import { inPort } from "../../src/sim/port";
import { next } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf } from "../../src/sim/sea-memory";
import { talkFor } from "../../src/sim/sea-talk";
import { wreck } from "../../src/sim/seas/asylum";
import { fog, markup } from "../../src/sim/seas/asylum-water";
import { isNight, ticksIn } from "../../src/sim/state";
import { startInSea } from "../../src/sim/testing";
import { effectsOf } from "../../src/sim/trades";
import { atSea, conversation } from "../../src/sim/ur-people";
import { islandById } from "../../src/sim/world";
import { addBoat, hex, setBattle } from "../helpers/battle";
import { anchorBy } from "../helpers/game";
import { revolt } from "../helpers/holdings";
import { luckyRng } from "../helpers/rng";
import { contrast } from "../helpers/sight";

it("puts Observation at the Attendants' seat in a playable nine-island inner sea", () => {
  const g = embark("admitted", "sail", true);
  const seat = islandById(g.world, Number(g.powers.find((p) => p.id === "attendants")?.seat));
  const sea = g.world.regions[seat.region];
  const islands = g.world.islands.filter((i) => i.region === seat.region);
  expect({ sea: sea?.name, seat: seat.name, islands: islands.map((i) => i.name) }).toEqual({
    sea: "The Asylum",
    seat: "Observation",
    islands: [
      "Observation",
      "Arm's Length",
      "Good Behaviour",
      "Tuesday",
      "Nothing Wrong",
      "Up",
      "Phantom",
      "Plus One",
      "Welcome",
    ],
  });
  expect(islands).toHaveLength(9);
  expect(testSeas().find((s) => s.name === sea?.name)?.id).toBe(seat.region);
  startInSea(g, seat.region);
  expect(g.ship.kind).toBe("leviathan");
});

const sea = "The Asylum";
const patients = [
  "Arm's Length",
  "Good Behaviour",
  "Tuesday",
  "Nothing Wrong",
  "Up",
  "Phantom",
  "Plus One",
  "Welcome",
];
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  return i;
}
function visit(g: Game, name: string) {
  const i = land(g, name);
  anchorBy(g, i);
  g.region = i.region;
  obey(g, { type: "anchor", down: true });
  return i.id;
}
const save = (g: Game) => parseSave(writeSave(g), !!g.testing);
function record(g: Game) {
  const m = g.seas[sea];
  if (!m) throw Error(sea);
  return m;
}
function admitted() {
  const g = embark("patient");
  g.seas[sea] = { ...blankSea(), arrived: true };
  return g;
}
function pick(g: Game, says: string) {
  const c = claimCards(g).find((c) => c.card.choices.some((a) => a.says === says));
  if (!c)
    throw Error(
      `${says} missing: ${claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))}`,
    );
  const { island, step } = c;
  if (c.card.turns) {
    for (let choice = 0; choice < c.card.turns.length; choice++)
      expect(obey(g, { type: "conversation", scene: "read", island, choice })).toEqual([]);
  }
  const command = {
    type: "respond",
    island,
    step,
    choice: c.card.choices.findIndex((a) => a.says === says),
  } as const;
  const events = obey(g, command);
  if (g.claims.reply) events.push(...obey(g, command));
  expect(events.some((e) => e.type === "refused")).toBe(false);
  return events;
}
it("admits once at any shore, saves mid-conversation, keeps the clipboard and spends an afternoon", () => {
  const colours = SEA_CLAIMS.find((s) => s.sea === sea)?.colours;
  expect(colours && contrast(colours.plate, colours.words)).toBeGreaterThanOrEqual(4.5);
  for (const name of [...patients, "Observation"]) {
    let g = embark("dressing gown");
    const i = visit(g, name);
    expect(contactOn(g, i)?.portrait).toMatch(/^contacts\/asylum\/[a-z-]+\.jpg$/);
    expect(atSea(g)).toBe("ashore");
    expect(faceForSpeaker(g, talkFor(g, "ashore")?.speaker ?? "")?.person.portrait).toBe(
      "contacts/asylum/attendants.jpg",
    );
    obey(g, { type: "conversation", scene: "ashore" });
    g = save(g);
    let lines = "";
    while (g.memory.active) {
      const page = conversation(g);
      lines += page?.text;
      obey(g, {
        type: "conversation",
        scene: "next",
        ...(page?.answers.length && { choice: i % page.answers.length }),
      });
    }
    expect(lines).toContain("clipboard");
    expect(g.tick).toBe(ticksIn(0.25));
    visit(g, "Up");
    expect(talkFor(g, "ashore")?.kind).not.toBe("first");
  }
});
it("settles the bedside problems and remembers Linnet and dinner abroad", () => {
  const g = admitted();
  g.ship.hold.provisions = 0;
  const sight = effectsOf(g).sight;
  for (const [name, ...answers] of [
    ["Arm's Length", "Walk past the signs", "Stay for dinner"],
    ["Good Behaviour", "Hold the hearing here"],
    ["Tuesday", "Stay up until midnight"],
    ["Nothing Wrong", "Give him a splinter"],
    ["Up", "Let go"],
    ["Plus One", "Play honestly", "Play on"],
  ] as const) {
    const id = visit(g, name);
    for (const answer of answers) pick(g, answer);
    expect(g.holdings.some((h) => h.island === id)).toBe(true);
  }
  expect(g.ship.hold.provisions).toBeGreaterThan(0);
  expect(g.tick).toBe(ticksIn(1));
  visit(g, "The Pile");
  expect(effectsOf(save(g)).sight).toBeGreaterThan(sight);
});
it("uses Grisha's approved blank just once without a hearing", () => {
  const g = admitted();
  g.seas.Kopekiya = { ...blankSea(), facts: { blank: true } };
  visit(g, "Good Behaviour");
  pick(g, "Use the stamped form");
  expect(save(g).seas[sea]?.facts.stamped).toBe(true);
});
for (const how of ["agreement", "force", null] as const)
  it(`can hear her out even after ${how}, pull the plug, and get Teen's letter`, () => {
    let g = admitted();
    const id = visit(g, "Welcome");
    if (how) takeIsland(g, id, how);
    pick(g, "Go inside");
    const c = claimCards(g).find((c) => c.island === id);
    expect(c?.card.speaker?.portrait).toBe("contacts/asylum/shit.jpg");
    expect(c?.card.turns?.join(" ")).toContain("Air, 1 month.");
    expect(obey(g, { type: "respond", island: id, step: 1, choice: 1 })).toEqual([
      { type: "refused", why: "not-now" },
    ]);
    pick(g, "KILL shit");
    g = save(g);
    expect(g.holdings.filter((h) => h.island === id)).toHaveLength(1);
    expect(g.claims.conflicts).toEqual([]);
    expect(g.seas[sea]?.pressed).toBe(true);
    expect(contactOn(g, id)).toMatchObject({
      name: "Brother Amble",
      portrait: "contacts/asylum/amble.jpg",
    });
    expect(talkFor(g, "aboard")?.speaker).not.toBe("Teen Wibble");
    obey(g, { type: "conversation", scene: "aboard" });
    expect(conversation(g)?.text).toContain("vine");
    expect(faceForSpeaker(g, "Welcome")).toBeNull();
    while (g.memory.active) obey(g, { type: "conversation", scene: "next" });
    expect(talkFor(g, "aboard")?.speaker).not.toBe("Teen Wibble");
    expect(faceForSpeaker(g, talkFor(g, "inspect")?.speaker ?? "")?.person.portrait).toBe(
      "contacts/asylum/empty.jpg",
    );
    g.tick += ticksIn(3) - 1;
    expect(talkFor(save(g), "aboard")?.speaker).not.toBe("Teen Wibble");
    g.tick++;
    expect(talkFor(g, "aboard")?.speech.lines.join(" ")).toContain("You've *met my landlady*.");
    visit(g, "The Pile");
    pick(g, "Ask whether she's happy");
    expect(claimCards(save(g)).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(
      "Ask whether she's happy",
    );
  });
it("walking out at the form spends the button, keeps signing and later visits", () => {
  let g = admitted();
  const island = visit(g, "Welcome");
  pick(g, "Go inside");
  const turns = claimCards(g).find((c) => c.island === island)?.card.turns ?? [];
  for (let choice = 0; choice < turns.length; choice++)
    obey(g, { type: "conversation", scene: "read", choice, island });
  g = save(g);
  obey(g, { type: "conversation", scene: "close" });
  expect(claimCards(g).find((c) => c.button)).toBeUndefined();
  pick(g, "Sign");
  expect(save(g).seas[sea]?.pressed).toBe(false);
  expect(talkFor(g, "inspect")?.speaker).toBe("shit");
});
it("withdraws the invitation when a patient island revolts before collection", () => {
  const g = admitted();
  for (const name of patients) takeIsland(g, land(g, name).id, "agreement");
  g.ship.kind = "frigate";
  visit(g, "Welcome");
  const choices = (g: Game) => claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says));
  expect(choices(g)).toContain("Get everybody out");
  revolt(g, land(g, "Up").id);
  expect(choices(save(g))).not.toContain("Get everybody out");
  g.claims.reply = { island: land(g, "Observation").id, step: "conflict", choice: 1 };
  expect(save(g).claims.reply).toBeNull();
});
function ready(kind: "leviathan" | "frigate") {
  const g = admitted();
  g.ship.kind = kind;
  const host = land(g, "Observation");
  expect(waysOnto(g, host.id)).toEqual([]);
  for (const name of patients) {
    expect(g.claims.conflicts).toHaveLength(0);
    takeIsland(g, land(g, name).id, "agreement");
  }
  visit(g, "Welcome");
  pick(g, "Not yet");
  expect(
    claimCards(g)
      .flatMap((c) => c.card.choices)
      .find((a) => a.says === "Get everybody out")?.after,
  ).toBe(`Still waiting · ${patients.join(", ")}`);
  pick(g, "Get everybody out");
  return g;
}
for (const [kind, ending] of [
  ["leviathan", "Open House"],
  ["frigate", "Visiting Hours"],
] as const)
  it(`gets everyone past the fleet in ${kind} and chooses ${ending}`, () => {
    let g = ready(kind);
    for (const name of patients) {
      visit(g, name);
      const reply = claimCards(g)
        .flatMap((c) => c.card.choices)
        .find((a) => a.says === "Take them aboard")?.after;
      const launches = name === "Welcome" || (kind === "frigate" && name === "Nothing Wrong");
      if (launches) expect(reply).toBeUndefined();
      else expect(reply).toMatch(/^Still waiting · /);
      pick(g, "Take them aboard");
      if (name === "Welcome" || (kind === "frigate" && name === "Nothing Wrong")) {
        g.tick++;
        passClaims(g);
        expect(record(g).facts.running).toBe(true);
        g.ship.anchored = false;
        g.ship.sail = 2;
        g.ship.speed = 120;
        for (let t = 0; t < 1800 && g.seas[sea]?.facts.running; t++) {
          g.tick++;
          passClaims(g);
          if (g.seas[sea]?.facts.blankets && !g.seas[sea]?.facts.throwing)
            pick(g, "Throw off the blankets");
        }
        expect(g.seas[sea]?.facts.running).toBeUndefined();
      }
    }
    const id = visit(g, "Observation");
    pick(g, "Read the handbook");
    expect(g.holdings.some((h) => h.island === id)).toBe(true);
    expect(g.powers.find((p) => p.id === "attendants")?.seat).toBeNull();
    g = save(g);
    expect(perksOf(g)).toHaveLength(0);
    pick(g, ending);
    g = save(g);
    expect(g.holdings.some((h) => h.island === id)).toBe(true);
    expect(g.powers.find((p) => p.id === "attendants")?.seat).toBeNull();
    expect(perksOf(g).map((p) => p.name)).toEqual([ending]);
    expect(claimCards(g).some((c) => c.step === "conflict")).toBe(false);
    if (ending === "Open House") {
      const guest = save(g);
      expect(contactOn(guest, visit(guest, "Ovation"))?.opening).toContain("delighted");
      g.ship.hull = 60;
      const foreign = g.world.ports.find((p) => islandById(g.world, p.island).region !== g.region);
      if (!foreign) throw Error("missing port");
      visit(g, islandById(g.world, foreign.island).name);
      expect(g.ship.hull).toBeGreaterThan(60);
      const hull = g.ship.hull;
      obey(g, { type: "anchor", down: false });
      g.tick++;
      passClaims(g);
      obey(g, { type: "anchor", down: true });
      expect(g.ship.hull).toBe(hull);
    }
  });

it("shelters the player from an enemy first move even at war", () => {
  const g = admitted();
  record(g).facts.open = true;
  visit(g, "Arcadia");
  const boat = addBoat(g);
  expect(startBattle(g, boat.id, "them")).toEqual([]);
  expect(g.battle).toBeNull();
});
it("quilting absorbs actual hits through the battle hook, even abroad", () => {
  const g = admitted();
  visit(g, "Phantom");
  g.xp = xpFor(8);
  g.coin = 1000;
  const speed = effectsOf(g).speed;
  expect(obey(g, { type: "sea-buy", item: "quilting" })).not.toContainEqual(
    expect.objectContaining({ type: "refused" }),
  );
  visit(g, "Arcadia");
  expect(effectsOf(g).speed).toBeLessThan(speed);
  addBoat(g, { hands: 1 });
  setBattle(g, { at: hex(0, 0), facing: 1 }, { at: hex(1, 0), facing: 1 }, { turn: 1 });
  g.rng = luckyRng((r) => next(r) < 0.01);
  const was = g.ship.hands;
  fight(g, { do: "fire", aim: "crew", at: 0 });
  expect(g.seas[sea]?.facts.hits).toBe(1);
  expect(g.ship.hands).toBe(was);
});
it("offers the beaten captain, weakens their side until release and raises the hiss", () => {
  const g = admitted();
  record(g).facts.keys = true;
  const boat = addBoat(g, { hands: 1 });
  boat.flag = "bureau";
  g.ship.gear = ["muskets"];
  setBattle(g, { at: hex(0, 0), facing: 1 }, { at: hex(1, 0), facing: 1 });
  g.rng = luckyRng((r) => next(r) < 0.01 && next(r) < 0.01);
  const old = g.powers.map((p) => p.view);
  obey(g, { type: "battle", act: { do: "fire", aim: "crew", at: 1 } });
  obey(g, { type: "spoils", choose: "release", take: {} });
  pick(g, `Lock up the captain of ${boat.name}`);
  expect(g.powers.every((p, i) => p.view < Number(old[i]))).toBe(true);
  const port = g.world.ports[0];
  if (!port) throw Error("port");
  expect(markup(g, port.island)).toBe(0);
  visit(g, islandById(g.world, port.island).name);
  expect(markup(g, port.island)).toBeGreaterThan(0);
  visit(g, "Welcome");
  expect(bedOf(new Session(g)).wave.level).toBeGreaterThan(0);
  const other = addBoat(g);
  other.flag = "bureau";
  const opponent = setBattle(g, { at: hex(0, 0), facing: 1 }, { at: hex(1, 0), facing: 1 })
    .fighters[1];
  if (!opponent) throw Error("opponent");
  const fighter = { ...opponent, boat: other.id };
  const weak = partyOf(g, fighter).effects.aim;
  g.battle = null;
  pick(g, `Release the captain of ${boat.name}`);
  expect(partyOf(g, fighter).effects.aim).toBeGreaterThan(weak);
  expect(markup(g, port.island)).toBe(0);
});
it("tucks in one hand and brings the same hand back at dawn", () => {
  const g = admitted();
  visit(g, "Up");
  g.tick = ticksIn(DAYLIGHT);
  const hands = g.ship.hands;
  while (isNight(g) && g.ship.hands === hands) {
    g.tick++;
    passClaims(g);
  }
  expect(g.ship.hands).toBe(hands - 1);
  g.tick = ticksIn(1);
  passClaims(g);
  expect(save(g).ship.hands).toBe(hands);
});
it("loses without damage, keeps ships outrun, and can retry", () => {
  const g = ready("frigate");
  for (const name of patients.slice(0, 4)) {
    visit(g, name);
    pick(g, "Take them aboard");
  }
  g.ship.anchored = false;
  g.ship.speed = 30;
  const hull = g.ship.hull;
  for (let i = 0; i < TICKS_PER_SECOND * 22; i++) {
    g.tick++;
    passClaims(g);
  }
  expect(g.ship.hull).toBe(hull);
  expect(g.seas[sea]?.facts.running).toBeUndefined();
  const left = g.seas[sea]?.facts.ships;
  expect(left).toBeLessThan(40);
  visit(g, "Up");
  pick(g, "Try again");
  expect(save(g).seas[sea]?.facts.ships).toBe(left);
});

it("marks a real place off Phantom, then clears it without raising the wreck", () => {
  const g = admitted();
  const id = visit(g, "Phantom");
  expect(wreck(g)).toBeUndefined();
  pick(g, "Find the wreck");
  expect(claimCards(g).some((c) => c.island === id)).toBe(false);
  Object.assign(g.ship, wreck(g), { anchored: false });
  pick(g, "Scratch the wreck");
  expect(wreck(save(g))).toBeUndefined();
  expect(g.holdings.some((h) => h.island === id)).toBe(true);
});
it("puts a diesel crew to sleep in lavender and wakes them outside", () => {
  const g = admitted();
  visit(g, "Phantom");
  const at = fog(g);
  if (!at) throw Error("fog");
  Object.assign(g.ship, at, { drive: "diesel", anchored: false });
  for (let i = 0; i < 9 * TICKS_PER_SECOND; i++) {
    g.tick++;
    passClaims(g);
  }
  expect(handlingOf(g).thrust).toBe(0);
  g.ship.x += 1000;
  passClaims(g);
  expect(handlingOf(g).thrust).toBeGreaterThan(0);
});
it("remembers having visited the Pile before first admission", () => {
  const g = embark("introduced");
  visit(g, "The Pile");
  expect(save(g).seas[sea]?.facts.metTeen).toBe(true);
});
it("shows the correct chair if Welcome is heard after a keys ending", () => {
  const g = admitted();
  record(g).facts.keys = true;
  g.player = "Robin";
  const id = visit(g, "Welcome");
  pick(g, "Go inside");
  pick(g, "KILL shit");
  expect(talkFor(g, "inspect")?.speech.lines.join(" ")).toContain("Robin");
  expect(faceForSpeaker(g, "Welcome")?.person.portrait).toBe("contacts/asylum/turned.jpg");
  expect(talkFor(g, "ashore")?.kind).toBe("landing");
  expect(contactOn(g, id)?.line).toContain("Nothing.");
});
it("keeps effects local when a bare hull has no other effects", () => {
  const g = admitted();
  const bare = embark("bare");
  const sight = effectsOf(bare).sight;
  record(g).facts.linnet = true;
  expect(effectsOf(g).sight).toBeGreaterThan(sight);
  expect(effectsOf(bare).sight).toBe(sight);
});

it("credits earlier claims including a held Observation without inventing an ending", () => {
  const g = embark("former");
  const host = land(g, "Observation");
  const region = g.world.regions[host.region];
  if (!region) throw Error("sea");
  region.name = "Lower Paperwork";
  for (const w of wards) {
    const i = land(g, w.island);
    i.name = w.former;
    takeIsland(g, i.id, "force");
  }
  const loaded = save(g);
  expect(loaded.holdings.some((h) => h.island === host.id)).toBe(true);
  expect(save(loaded).claims.conflicts).toContainEqual({ island: host.id, result: null });
});

it("credits Observation alone on a former chart and leaves The Damp Quarter untouched", () => {
  const g = embark("older inner seas");
  const observation = land(g, "Observation");
  const datum = land(g, "Datum");
  for (const [host, name, contacts] of [
    [observation, "Lower Paperwork", wards],
    [datum, "The Damp Quarter", locals],
  ] as const) {
    const region = g.world.regions[host.region];
    if (!region) throw Error(name);
    region.name = name;
    for (const c of contacts) land(g, c.island).name = c.former;
    takeIsland(g, host.id, "force");
  }
  const loaded = save(save(g));
  expect(land(loaded, "Observation").id).toBe(observation.id);
  expect(land(loaded, "Clerk's Elbow").id).toBe(datum.id);
  expect(loaded.world.regions[datum.region]?.name).toBe("The Damp Quarter");
  expect(loaded.claims.conflicts).toEqual([]);
  expect(loaded.claims.forced).toEqual([observation.id]);
});

it("gives shelter even in a closed foreign port at war", () => {
  const g = admitted();
  const port = g.world.ports.find((p) => g.domains.some((d) => d.island === p.island));
  if (!port) throw Error("port");
  const by = g.domains.find((d) => d.island === port.island)?.by;
  const power = g.powers.find((p) => p.id === by);
  if (!power) throw Error("power");
  power.terms.kind = "war";
  record(g).facts.open = true;
  visit(g, islandById(g.world, port.island).name);
  expect(inPort(g)).toBe(true);
});

it.each([
  ["Open House", "open-house"],
  ["Visiting Hours", "visiting-hours"],
  ["Visiting Hours", "turned-chair"],
])("shows the %s reply with %s", (says, picture) => {
  const g = ready("leviathan");
  if (picture === "turned-chair") {
    pick(g, "Go inside");
    pick(g, "KILL shit");
  }
  record(g).facts.clear = true;
  const island = visit(g, "Observation");
  pick(g, "Read the handbook");
  const step = "conflict";
  const answers = () =>
    claimCards(g).find((c) => c.step === step && c.island === island)?.card.choices;
  const choice = answers()?.findIndex((a) => a.says === says) ?? -1;
  expect(obey(g, { type: "respond", island, step, choice })).toEqual([]);
  expect(g.claims.reply).toEqual({ island, step, choice });
  expect(answers()?.[choice]?.picture).toEqual({
    path: `outcomes/asylum/${picture}.jpg`,
    description: expect.stringMatching(/\S+\.$/),
  });
});

it("turns the chair instead of delivering another when the plug is already out", () => {
  const g = ready("leviathan");
  g.player = "Robin";
  pick(g, "Go inside");
  pick(g, "KILL shit");
  record(g).facts.clear = true;
  visit(g, "Observation");
  pick(g, "Read the handbook");
  const choice = claimCards(g)
    .find((c) => c.step === "conflict")
    ?.card.choices.find((a) => a.says === "Visiting Hours");
  expect(choice?.after).toContain("Robin");
  pick(g, "Visiting Hours");
  expect(save(g).seas[sea]?.facts.keys).toBe(true);
});
it("rejects a saved fleet too large to be real", () => {
  const g = ready("frigate");
  record(g).facts.ships = 100000000;
  expect(() => save(g)).toThrow();
});

it("sells quilting on the very first visit to Phantom", () => {
  const g = admitted();
  visit(g, "Phantom");
  g.coin = 650;
  expect(obey(g, { type: "sea-buy", item: "quilting" })).not.toContainEqual(
    expect.objectContaining({ type: "refused" }),
  );
  expect(save(g).coin).toBe(0);
});

it("returns the same named hand at dawn even after a hire and a save", () => {
  let g = admitted();
  const port = g.world.ports
    .map((p) => islandById(g.world, p.island))
    .find((i) => g.world.regions[i.region]?.name === sea);
  if (!port) throw Error("missing port");
  visit(g, port.name);
  g.coin = 5000;
  const full = mostHands(g.ship);
  for (let n = g.ship.hands; n < full; n++) expect(obey(g, { type: "hire" })).toEqual([]);
  const crew = g.ship.logbook?.crew;
  if (!crew) throw Error("missing crew");
  g.tick = ticksIn(DAYLIGHT);
  for (let t = 0; t < TICKS_PER_SECOND * 6; t++) {
    g.tick++;
    passClaims(g);
  }
  expect(record(g).facts.hand).toBe(crew[0]?.name);
  expect(obey(g, { type: "hire" })).toEqual([]);
  g = save(g);
  const overnight = g.ship.logbook?.crew.slice();
  g.tick = ticksIn(1);
  expect(passClaims(g)).toContainEqual({
    type: "claim-log",
    text: "Last night's missing hand is back on deck, rested and slightly ashamed.",
  });
  const h = save(g);
  expect(h.ship.logbook?.crew).toEqual([crew[0], ...(overnight ?? [])]);
  expect(h.ship.hands).toBe(full + 1);
  expect(obey(h, { type: "hire" })).toEqual([{ type: "refused", why: "crew-full" }]);
  h.tale = { id: "bottle" };
  expect(obey(h, { type: "choose", choice: 0 })[0]?.type).toBe("told");
  expect(h.ship.logbook?.crew).toEqual([crew[0], ...(overnight ?? [])]);
  addBoat(h, { hands: 1 });
  setBattle(h, { at: hex(0, 0), facing: 1 }, { at: hex(1, 0), facing: 1 });
  expect(save(h).battle?.fighters[0]?.began).toBe(full + 1);
});
it("brings the absent hand home to the new ship if the old one sank overnight", () => {
  const g = admitted();
  visit(g, "Up");
  g.tick = ticksIn(DAYLIGHT);
  const [hand] = g.ship.logbook?.crew ?? [];
  if (!hand) throw Error("missing hand");
  hand.xp = 13;
  for (let t = 0; t < TICKS_PER_SECOND * 6; t++) {
    g.tick++;
    passClaims(g);
  }
  expect(record(g).facts.hand).toBe(hand.name);
  loseShip(g, "sunk");
  const h = save(g);
  h.tick = ticksIn(1);
  passClaims(h);
  expect(save(h).ship.logbook?.crew).toContainEqual(hand);
});
it("never overfills the ship at dawn if somebody filled the berth overnight", () => {
  const g = admitted();
  visit(g, "Up");
  const full = mostHands(g.ship);
  g.ship.hands = full;
  g.tick = ticksIn(DAYLIGHT);
  for (let t = 0; t < TICKS_PER_SECOND * 6; t++) {
    g.tick++;
    passClaims(g);
  }
  expect(g.ship.hands).toBe(full - 1);
  g.ship.hands = full;
  g.tick = ticksIn(1);
  passClaims(g);
  expect(save(g).ship.hands).toBe(full);
});

it("remembers the temples, the switch and Gus's Skeptic on the Asylum side", () => {
  const fleet = (result: "kept" | "burned") => {
    const g = embark("favor");
    g.ship.kind = "leviathan";
    g.claims.conflicts.push({ island: land(g, "Gamesh").id, result });
    g.seas["The Afterglow"] = { ...blankSea(), facts: { off: true } };
    visit(g, "Welcome");
    const reply = talkFor(g, "ashore")?.speech.answers?.[0]?.reply?.join(" ");
    expect(reply).toContain("before you switched it off");
    expect(reply?.includes("good dressing gown")).toBe(result === "kept");
    record(g).arrived = true;
    for (const name of patients) takeIsland(g, land(g, name).id, "agreement");
    pick(g, "Get everybody out");
    return Number(record(g).facts.ships);
  };
  expect(fleet("kept")).toBeLessThan(fleet("burned"));
  const g = admitted();
  g.claims.conflicts.push({ island: land(g, "Twisted Pines Inn").id, result: "skelly" });
  const id = visit(g, "Plus One");
  expect(claimCards(g).find((c) => c.island === id)?.card.turns).toContain(
    'You look at the empty chair. "Who\'s there? Nobody, probably."',
  );
});
it("lets patients admit to seeing Loosi while the staff write it down", () => {
  const g = admitted();
  const i = visit(g, "Nothing Wrong");
  g.neon.islands.push(i);
  expect(contactOn(g, i)?.opening).toContain("LOOSI IS A GREAT RIDE");
  expect(contactOn(g, visit(g, "Welcome"))?.opening).toContain("There is no sign");
  expect(contactOn(g, visit(g, "Observation"))?.opening).toContain("written that down");
});
it.each([
  ["Lock up the captain of One", "offer:1", "locked"],
  ["Let the captain of One go", "offer:1", "free"],
  ["Release the captain of One", "captive:1", "free"],
])("waits for Go on before acting on %s", (says, key, picture) => {
  const g = admitted();
  const f = record(g).facts;
  Object.assign(f, { keys: true, [key]: "One", "side:1": "bureau" });
  const c = claimCards(g).find((c) => c.island === land(g, "Observation").id);
  if (!c) throw Error(says);
  const choice = c.card.choices.findIndex((a) => a.says === says);
  const cmd = { type: "respond", island: c.island, step: c.step, choice } as const;
  expect(obey(g, cmd)).toEqual([]);
  expect(f[key]).toBe("One");
  expect(g.claims.reply).toEqual({ island: c.island, step: c.step, choice });
  expect(c.card.choices[choice]?.after).toBeUndefined();
  expect(c.card.choices[choice]?.picture).toEqual({
    path: `outcomes/asylum/captain-${picture}.jpg`,
    description: expect.stringMatching(/\S/),
  });
  expect(obey(g, cmd)).toEqual([]);
  expect(f["offer:1"]).toBeUndefined();
  expect(f["captive:1"]).toBe(picture === "locked" ? "One" : undefined);
  expect(f["side:1"]).toBe(picture === "locked" ? "bureau" : undefined);
});

it("refuses a captain who is gone before Go on", () => {
  const g = admitted();
  const f = record(g).facts;
  Object.assign(f, { keys: true, "offer:1": "One" });
  const cmd = { type: "respond", island: land(g, "Observation").id, step: -1, choice: 0 } as const;
  expect(obey(g, cmd)).toEqual([]);
  delete f["offer:1"];
  expect(obey(g, cmd)).toMatchObject([{ type: "refused", why: "not-now" }]);
  expect(f["captive:1"]).toBeUndefined();
});

it("gives every beaten captain a distinct release or refusal", () => {
  const g = admitted();
  Object.assign(record(g).facts, { keys: true, "offer:1": "One", "offer:2": "Two" });
  const choices = claimCards(g)
    .filter((c) => c.island === land(g, "Observation").id)
    .flatMap((c) => c.card.choices.map((a) => a.says));
  expect(new Set(choices).size).toBe(4);
});

it("leaves the engine questions but retires the old questions about Wibble's home", () => {
  const g = admitted();
  const pile = visit(g, "The Pile");
  expect(topicsOn(g, pile, "Teen Wibble")).toHaveProperty("Where did you live before?");
  obey(g, { type: "anchor", down: false });
  visit(g, "Welcome");
  pick(g, "Go inside");
  const h = save(g);
  visit(h, "The Pile");
  expect(Object.keys(topicsOn(h, pile, "Teen Wibble"))).toEqual([
    "What happened here?",
    "What's the catch?",
  ]);
});
