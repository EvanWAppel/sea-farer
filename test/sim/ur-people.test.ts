import { expect, it, vi } from "vitest";
import { contactOn, moodOn } from "../../src/app/contact";
import { crewReport } from "../../src/app/crew";
import { offersHere } from "../../src/app/empire";
import { Keeper, openPlace } from "../../src/app/storage";
import { ROLES } from "../../src/content/crew";
import { DAYLIGHT } from "../../src/content/tuning";
import { UR_CONTACTS } from "../../src/content/ur-gamesh";
import { UR_PRICES } from "../../src/content/ur-goods";
import { ASKS, PEOPLE_TIME } from "../../src/content/ur-people";
import { claimCards } from "../../src/sim/claiming";
import { embark, embarkInSea, type Game, type GameEvent, obey, step } from "../../src/sim/game";
import { holdingOn, takeIsland } from "../../src/sim/holdings";
import { loseShip } from "../../src/sim/loss";
import { hasPart } from "../../src/sim/refits";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea } from "../../src/sim/sea-memory";
import { ticksIn } from "../../src/sim/state";
import { burnTemple } from "../../src/sim/temples";
import { offersOn } from "../../src/sim/ur-goods";
import {
  atLanding,
  atSea,
  conversation,
  mooredSkiff,
  optionsHere,
  type Scene,
} from "../../src/sim/ur-people";
import { anchorBy } from "../helpers/game";
import { CUTTER, END, spoils } from "../helpers/stakes";
import { FakeStorage } from "../helpers/storage";

function land(g: Game, name: string) {
  const island = g.world.islands.find((i) => i.name === name);
  if (!island) throw Error(name);
  return island;
}
function visit(g: Game, name: string) {
  const island = land(g, name);
  anchorBy(g, island);
  return island.id;
}
const save = (g: Game) => parseSave(writeSave(g), g.testing);
function start(test = false) {
  const base = embark("comb");
  const g = test ? embarkInSea("comb", land(base, "Gamesh").region) : base;
  g.player = "Nell";
  burnTemple(g, visit(g, "Gamesh"));
  return g;
}
function settle(g: Game, end: "burned" | "kept", forced: string[] = []) {
  for (const c of UR_CONTACTS.slice(1)) {
    const id = land(g, c.island).id;
    if (!g.holdings.some((h) => h.island === id))
      takeIsland(g, id, forced.includes(c.island) ? "force" : "agreement");
  }
  answer(g, "Gamesh", 0);
  answer(g, "Gamesh", end === "burned" ? 1 : 0);
  if (end === "kept") answer(g, "Gamesh", 1);
}
function answer(g: Game, name: string, choice: number) {
  const island = land(g, name).id;
  const card = claimCards(g).find((c) => c.island === island);
  if (!card) throw Error(name);
  const cmd = { type: "respond" as const, island, step: card.step, choice };
  expect(obey(g, cmd)[0]?.type).not.toBe("refused");
  if (g.claims.reply) expect(obey(g, cmd)[0]?.type).not.toBe("refused");
}
function read(g: Game, scene: Scene, choice = 0, reload = false) {
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const lines: string[] = [],
    effects: GameEvent[] = [],
    logs: string[] = [],
    buttons: string[] = [];
  while (g.memory.active) {
    const page = conversation(g);
    if (!page) throw Error(scene);
    lines.push(page.text);
    if (reload) {
      expect(step(g, [])).toEqual([]);
      const resumed = save(g);
      expect(conversation(resumed)).toEqual(page);
      Object.assign(g, resumed);
    }
    buttons.push(...page.answers.map((a) => a.label));
    const events = obey(g, {
      type: "conversation",
      scene: "next",
      ...(page.answers.length ? { choice } : {}),
    });
    if (events[0]?.type === "refused") throw Error(events[0].why);
    effects.push(...events);
    for (const e of events) if (e.type === "claim-log") logs.push(e.text);
  }
  return { text: lines.join(" "), buttons, logs, effects };
}
function home(g: Game, letter = 0, guest = 0) {
  g.tick = ticksIn(DAYLIGHT);
  visit(g, "Arcadia");
  read(g, "intro");
  read(g, "why");
  read(g, "letter", letter);
  read(g, "reply");
  read(g, "guest", guest);
}
it.each([
  ["Of course I knew.", "Barry."],
  ["I thought you were cargo.", "onions."],
  ["What's in this?", "I'd leave that bit"],
])("introduces Bernard once, %s", (label, line) => {
  const g = embark("evening");
  g.tick = ticksIn(DAYLIGHT);
  expect(atSea(g)).toBeNull();
  visit(g, "Gamesh");
  expect(atSea(g)).toBe("intro");
  const before = g.tick;
  const r = read(g, "intro", label.startsWith("Of") ? 0 : label.startsWith("I") ? 1 : 2, true);
  expect(r.buttons).toContain(label);
  expect(r.text).toContain(line);
  expect(g.tick).toBe(before);
  expect(atSea(g)).toBeNull();
});
it.each([
  [
    "burned",
    0,
    "They tried to kill me.",
    "after lunch.",
    "I burned the temples down.",
    "a whoosh.",
  ],
  ["burned", 1, "They were killing people.", "more stew.", "There was a fire.", "back the hen."],
  ["burned", 2, "I wanted the bitumen.", "very moved.", "It was nice.", "modest."],
  [
    "kept",
    0,
    "It's their religion, not mine.",
    "sells brushes.",
    "I said they could go on.",
    "in my apron",
  ],
  [
    "kept",
    1,
    "Somebody else would have done it.",
    "only us there.",
    "It's very hot.",
    "turn it over,",
  ],
  ["kept", 2, "I wanted the sea.", "pay for the onions.", "It was nice.", "some soup."],
] as const)("carries %s answer %i by boat and by cook", (end, n, why, line, wrote, back) => {
  const g = start(true);
  settle(g, end);
  expect(obey(g, { type: "test-island", island: g.home })).toEqual([]);
  read(g, "intro");
  const cook = read(g, "why", n, true);
  expect(cook.buttons[n]).toBe(why);
  expect(cook.text).toContain(line);
  const letter = read(g, "letter", n, true);
  expect(letter.text).toContain("Dear Nell,");
  expect(letter.buttons[n]).toContain(wrote);
  expect(read(g, "reply", 0, true).text).toContain(back);
  expect(atSea(g)).toBeNull();
  visit(g, "Arcadia");
  read(g, "guest", n, true);
  expect(atLanding(g)).toBeNull();
  visit(g, "Dubbar");
  read(g, "bought");
  const ilshu = read(g, "second").text;
  expect(ilshu).toContain(`'${why}'`);
  expect(atLanding(g)).toBeNull();
});
it.each([
  ["kept", 0, "on nine islands", "in charge here", "I'll sell to anybody"],
  ["kept", 1, "patch myself", "socks.", "Any sign of Immer?"],
  ["kept", 2, "done the floor", "all the bowls", "I've stopped cooking Immer's tea."],
  ["burned", 0, "No. It isn't", "", ""],
  ["burned", 1, "somebody might have mentioned", "", ""],
  ["burned", 2, "picking beans", "", ""],
] as const)("back room %s %i", (end, n, line, clara, after) => {
  const g = start();
  settle(g, end, ["Qarit"]);
  g.tick = ticksIn(DAYLIGHT);
  read(g, "intro");
  read(g, "why");
  expect(atSea(g)).toBeNull();
  visit(g, "Arcadia");
  read(g, "letter");
  visit(g, "Qarit");
  expect(atSea(g)).toBeNull();
  g.tick += ticksIn(3);
  read(g, "reply");
  if (end === "kept") {
    expect(contactOn(g, land(g, "Qarit").id)?.name).toContain("heron");
    g.coin = 15;
    expect(obey(g, { type: "ur-buy", what: "bitumen" })[0]?.type).toBe("bought");
  }
  visit(g, "Arcadia");
  const r = read(g, "guest", n);
  expect(r.text).toContain(line);
  expect(r.text).toContain(clara);
  expect(r.text.includes("You broke my boat")).toBe(end === "kept");
  expect(r.logs.length).toBe(Number(end === "kept" && n === 1));
  if (end === "kept") {
    const id = visit(g, "Qarit");
    expect(contactOn(g, id)).toMatchObject({ line: expect.stringContaining(after) });
    if (n === 1) {
      read(g, "force");
      expect(read(g, "truth", 0, true).text).toContain("since Clara's");
      expect(contactOn(g, id)).toMatchObject({
        line: expect.stringContaining("I'll sell to anybody"),
      });
      expect(optionsHere(g)).not.toContain("truth");
    }
  } else expect(contactOn(g, g.home)).toMatchObject({ opening: expect.stringContaining("Ilku") });
});
it.each([
  ["Tell Ushmu", "Thirty-four years", "keep the rope", "tie it left-handed"],
  ["Qarit", "best boat", "told the heron", "nineteen weeks"],
  ["Abna", "SHE MEANS ME!", "empty room", "swept up"],
  ["Zamug", "", "a third", "hard feelings"],
  ["Shikkar", "", "thin", "nine that still work"],
  ["Dubbar", "", "Paid in full", "my wrist"],
  ["Erubat", "", "felt sick", "hat."],
  ["Hursan", "", "selling", "antlers"],
])("%s remembers how it was claimed", (name, ask, bought, force) => {
  for (const how of ["force", "agreement"] as const) {
    const g = start();
    const id = visit(g, name);
    if (ask) expect(claimCards(g)[0]?.card.turns?.join(" ")).toContain(ask);
    takeIsland(g, id, how);
    const kind = how === "force" ? "force" : "bought";
    expect(atLanding(g)).toBe(kind);
    expect(read(g, kind, 0, true).text).toContain(how === "force" ? force : bought);
    expect(atLanding(g)).toBeNull();
    settle(g, "kept");
    home(g);
    visit(g, name);
    if (how === "force") expect(atLanding(g)).toBeNull();
  }
});
it.each([
  ["Gamesh", "same bad knees", "lad of twenty-two"],
  ["Zamug", "only gas", "flat as a plate"],
  ["Shikkar", "plums", "button"],
  ["Dubbar", "the time he spent waiting", "my spelling"],
  ["Erubat", "Mend it!", "company."],
  ["Hursan", "committee", "folded the trousers"],
])("%s says the old words before the new", (name, burned, kept) => {
  for (const end of ["burned", "kept"] as const) {
    const g = start();
    settle(g, end);
    home(g);
    visit(g, name);
    if (name !== "Gamesh") read(g, "bought");
    const r = read(g, "second");
    expect(r.text.startsWith(UR_CONTACTS.find((c) => c.island === name)?.[end] ?? "missing")).toBe(
      true,
    );
    expect(r.text).toContain(end === "burned" ? burned : kept);
    expect(atLanding(g)).toBeNull();
  }
});
it.each([
  ["Qarit", [0], "fucking fortune"],
  ["Qarit", [1], "She won't go past a pond, though."],
  ["Zamug", [1], "forty coins. I don't"],
  ["Zamug", [0, 0, 0], "school party"],
  ["Shikkar", [1, 1, 0], "funeral"],
  ["Shikkar", [1, 0], "sits beside it now"],
  ["Dubbar", [0], "choir"],
  ["Dubbar", [1], "file open"],
  ["Erubat", [0], "bloke across"],
  ["Erubat", [1, 0], "every day"],
] as const)("recalls %s %j", (name, path, line) => {
  let g = start();
  g.coin = 100;
  visit(g, name);
  for (const choice of path) {
    answer(g, name, choice);
    g = save(g);
  }
  settle(g, "burned");
  home(g);
  visit(g, name);
  expect(read(g, "second", 2).text).toContain(line);
});
it.each(["Tell Ushmu", "Abna"])("charges only for a yes, once, at %s", (name) => {
  const g = start();
  const id = visit(g, name);
  takeIsland(g, id, "force");
  read(g, "force");
  const hadda = name === "Tell Ushmu";
  if (hadda) {
    expect(optionsHere(g)).not.toContain("rope");
    for (const host of ["Shikkar", "Qarit", "Erubat", "Dubbar"]) {
      visit(g, host);
      answer(g, name, 0);
    }
    visit(g, name);
  }
  g.ship.hands = 3;
  g.ship.hold.provisions = 6;
  const offer = hadda ? "rope" : "stores";
  expect(optionsHere(g)).toContain(offer);
  const no = read(g, offer, 1, true);
  expect(no.text).toContain(hadda ? "fucking pickles" : "People do say that.");
  expect(g.ship).toMatchObject({ hands: 3, hold: { provisions: 6 } });
  expect(moodOn(g, id)).toBe("wary");
  const yes = read(g, offer, 0, true);
  expect(yes.text).toContain(hadda ? "count the rope" : "front door");
  if (!hadda) expect(yes.text).toContain("mustard");
  expect(g.ship).toMatchObject({ hands: hadda ? 2 : 3, hold: { provisions: hadda ? 6 : 0 } });
  expect(g.claims.things).toEqual([]);
  expect(moodOn(save(g), id)).toBe("neutral");
  expect(optionsHere(g)).not.toContain(offer);
  expect(obey(g, { type: "conversation", scene: offer })).toMatchObject([{ type: "refused" }]);
});
it("takes a moored skiff once, without buying it", () => {
  const g = start();
  const id = visit(g, "Qarit");
  takeIsland(g, id, "force");
  read(g, "force");
  expect(optionsHere(g)).not.toContain("skiff");
  const ship = structuredClone(g.ship);
  ship.hands = 0;
  ship.hold.provisions = 0;
  g.laidUp.push({ called: "Duck", island: id, ship, ready: g.tick, how: "kept" });
  const coin = g.coin;
  expect(read(g, "skiff", 0, true).text).toContain("Keep your feet");
  expect(g.coin).toBe(coin);
  expect(g.laidUp).toHaveLength(0);
  expect(moodOn(g, id)).toBe("neutral");
  expect(optionsHere(g)).not.toContain("skiff");
});
it.each([
  ["burned", "Tell Ushmu", 0, "combed her hair"],
  ["burned", "Tell Ushmu", 1, "pencil"],
  ["kept", "Tell Ushmu", 0, "wide teeth"],
  ["kept", "Tell Ushmu", 1, "where I can see it"],
  ["burned", "Qarit", 0, "Don't say that I asked"],
  ["burned", "Qarit", 1, "until dark"],
  ["burned", "Qarit", 2, "fucking cheap"],
  ["burned", "Abna", 0, "braver"],
  ["burned", "Abna", 1, "hymn"],
  ["burned", "Abna", 2, "believed"],
  ["kept", "Abna", 0, "BIT OF RAIN"],
  ["kept", "Abna", 1, "He could have"],
  ["kept", "Abna", 2, "HELLO!"],
] as const)("second conversation %s %s %i", (end, name, n, line) => {
  const g = start();
  settle(g, end);
  home(g, 2);
  visit(g, name);
  read(g, "bought");
  g.tick = ticksIn(1);
  const hands = g.ship.hands;
  const result = read(g, "second", n, true);
  expect(result.text).toContain(line);
  if (name === "Abna")
    expect(result.text).toContain(end === "kept" ? "down there when" : "through the floor");
  const hire = name === "Qarit" && n === 0;
  expect(g.ship.hands).toBe(hands + Number(hire));
  if (hire) expect(result.logs[0]).toContain("Immer has joined the crew");
  expect(g.tick).toBe(
    ticksIn(
      end === "burned" && ((name === "Tell Ushmu" && n === 0) || (name === "Qarit" && n === 1))
        ? 1 + DAYLIGHT
        : 1,
    ),
  );
  if (end === "kept" && name === "Tell Ushmu") {
    expect(read(g, "picnic").text).toContain("picnic");
    visit(g, "Arcadia");
    expect(atLanding(g)).toBe(n === 0 ? "comb" : null);
  }
});
it.each(["mind the step", "whose island", "been paid"])("hands the comb over once, %s", (line) => {
  const g = start();
  settle(g, "kept");
  home(g);
  visit(g, "Tell Ushmu");
  read(g, "bought");
  read(g, "second");
  expect(atLanding(g)).toBeNull();
  visit(g, "Arcadia");
  expect(
    read(g, "comb", line.startsWith("mind") ? 0 : line.startsWith("whose") ? 1 : 2, true).text,
  ).toContain(line);
  expect(atLanding(g)).toBeNull();
});
it.each(["burned", "kept"] as const)("remembers the barrel and lost trousers, %s", (end) => {
  const g = start();
  visit(g, "Abna");
  answer(g, "Abna", 0);
  visit(g, "Arcadia");
  step(g, []);
  visit(g, "Hursan");
  answer(g, "Hursan", 0);
  const p = g.claims.problems.find((p) => p.island === land(g, "Hursan").id);
  if (!p) throw Error("trousers");
  p.step = null;
  takeIsland(g, p.island, "agreement");
  settle(g, end);
  home(g);
  visit(g, "Abna");
  const r = read(g, "second", 1);
  expect(r.text).toContain("barrel");
  if (end === "kept") {
    expect(r.buttons[1]).toBe("He could come with me again.");
    expect(r.text).toContain("done with escaping");
    visit(g, "Hursan");
    expect(read(g, "second").text).toContain("so I sat down");
  }
});
it.each([false, true])("opens v25 with the choice made %s", (done) => {
  const g = start();
  visit(g, "Qarit");
  if (done) settle(g, "kept");
  else obey(g, { type: "respond", island: land(g, "Qarit").id, step: 0, choice: 1 });
  const file = JSON.parse(writeSave(g));
  delete file.game.memory;
  file.version = 25;
  const old = parseSave(JSON.stringify(file));
  if (done) {
    home(old);
    visit(old, "Dubbar");
    read(old, "bought");
    expect(read(old, "second").text).not.toContain("choir");
  } else {
    expect(old.claims.reply?.choice).toBe(1);
    answer(old, "Qarit", 1);
    expect(save(old).holdings.length).toBe(1);
  }
});

it("pauses on each long opening and survives a reload before the answer", () => {
  for (const name of ["Tell Ushmu", "Qarit", "Abna"]) {
    let g = start();
    const id = visit(g, name);
    const turns = claimCards(g)[0]?.card.turns;
    if (!turns) throw Error(name);
    for (const turn of turns.keys()) {
      expect(obey(g, { type: "conversation", scene: "read", choice: turn })).toEqual([]);
      g = save(g);
      expect(g.memory.read).toEqual({ island: id, turn });
    }
    answer(g, name, 0);
    expect(save(g).memory.read).toBeNull();
  }
});
it("rejects impossible saved conversations and forged answers", () => {
  const g = start();
  const damaged = (memory: object) =>
    parseSave(
      JSON.stringify({
        ...JSON.parse(writeSave(g)),
        game: { ...g, memory: { ...g.memory, ...memory } },
      }),
    );
  for (const change of [
    { active: { scene: "skiff", turn: 0, choice: null } },
    { won: [g.home] },
    { letter: 1 },
    { reason: 4 },
    { read: { island: g.home, turn: 1 } },
    { answers: { 0: 1 } },
  ]) {
    expect(() => damaged(change)).toThrow(/damaged/);
  }
  g.tick = ticksIn(DAYLIGHT);
  obey(g, { type: "conversation", scene: "intro" });
  for (const change of [{ turn: 50 }, { choice: 1 }, { scene: "next" }]) {
    expect(() => damaged({ active: { scene: "intro", turn: 0, choice: null, ...change } })).toThrow(
      /damaged/,
    );
  }
  expect(obey(g, { type: "conversation", scene: "next", choice: 2 })).toMatchObject([
    { type: "refused" },
  ]);
  expect(obey(g, { type: "anchor", down: false })).toMatchObject([{ type: "refused" }]);
});
it("keeps a reason and both letters in order when a real voyage leaves before dusk", () => {
  const g = start();
  settle(g, "kept");
  visit(g, "Arcadia");
  expect(atSea(g)).toBeNull();
  g.tick = ticksIn(DAYLIGHT);
  read(g, "intro");
  read(g, "why");
  read(g, "letter");
  expect(atSea(g)).toBe("reply");
});
it("offers the comb only in a harbour", () => {
  const g = start();
  settle(g, "kept");
  home(g);
  visit(g, "Tell Ushmu");
  read(g, "bought");
  read(g, "second");
  const other = g.world.islands.find(
    (i) =>
      i.region !== land(g, "Gamesh").region &&
      i.id !== g.home &&
      !g.world.ports.some((p) => p.island === i.id),
  );
  if (!other) throw Error("missing shore");
  anchorBy(g, other);
  expect(atLanding(g)).toBeNull();
});

it("holds a long opening on its saved turn until the player leaves or answers", () => {
  const g = start();
  visit(g, "Abna");
  obey(g, { type: "conversation", scene: "read" });
  const tick = g.tick;
  expect(step(g, [])).toEqual([]);
  expect(g.tick).toBe(tick);
  expect(obey(g, { type: "anchor", down: false })).toMatchObject([{ type: "refused" }]);
  expect(save(g).memory.read?.turn).toBe(0);
});
it("a full ship can return to the question about Immer with a berth", () => {
  let g = start(true);
  settle(g, "burned");
  home(g);
  visit(g, "Qarit");
  read(g, "bought");
  obey(g, { type: "conversation", scene: "second" });
  for (let i = 0; i < 2; i++) obey(g, { type: "conversation", scene: "next" });
  const question = conversation(g);
  expect(question?.answers[0]?.bar).toBe("crew-full");
  expect(obey(g, { type: "conversation", scene: "next", choice: 0 })).toMatchObject([
    { type: "refused" },
  ]);
  expect(obey(g, { type: "conversation", scene: "close" })).toEqual([]);
  expect(g.memory.active).toBeNull();
  g = save(g);
  g.ship.hands--;
  const r = read(g, "second", 0, true);
  expect(r.text.startsWith(question?.text ?? "missing")).toBe(true);
  expect(g.ship.logbook?.crew.some((p) => p.name === "Immer")).toBe(true);
  expect(save(g).memory.active).toBeNull();
});
it.each(["Abna", "Qarit", "Tell Ushmu"])(
  "a second conversation waits for reconciliation at %s",
  (name) => {
    const g = start(true);
    settle(g, "burned", [name]);
    home(g);
    const id = visit(g, name);
    read(g, "force");
    expect(atLanding(g)).toBeNull();
    if (name === "Qarit") {
      const ship = embark("empty").ship;
      ship.hands = 0;
      ship.hold.provisions = 0;
      g.laidUp.push({ called: "Skiff", ship, island: id, how: "kept", ready: g.tick });
    }
    read(g, name === "Qarit" ? "skiff" : name === "Abna" ? "stores" : "rope");
    expect(atLanding(save(g))).toBe("second");
    read(g, "second", 1, true);
    expect(atLanding(save(g))).toBeNull();
    expect(moodOn(g, id)).toBe("neutral");
  },
);

it.each(["kept", "burned"] as const)("sets Hadda's scene before her first new turn (%s)", (end) => {
  const g = start();
  settle(g, end);
  home(g);
  visit(g, "Tell Ushmu");
  read(g, "bought");
  obey(g, { type: "conversation", scene: "second" });
  obey(g, { type: "conversation", scene: "next" });
  expect(conversation(save(g))?.scene).toBe(
    end === "burned"
      ? "Hadda has her good shoes on. They're too small for her."
      : "There's a new comb on Hadda's shelf, still wrapped in its paper.",
  );
});
it("an outright purchase while carrying Pirrig still opens after the crossing", () => {
  const g = start(true);
  const abna = visit(g, "Abna");
  answer(g, "Abna", 0);
  takeIsland(g, abna, "agreement");
  read(g, "bought");
  visit(g, "Arcadia");
  step(g, []);
  expect(save(g).claims.problems.find((p) => p.island === abna)?.step).toBeNull();
});

it("lists Bernard after the introduction without a wage, role or berth, even on the next ship", () => {
  const g = start();
  const before = crewReport(g);
  g.tick = ticksIn(DAYLIGHT);
  read(g, "intro");
  const after = crewReport(g);
  expect(after).toMatchObject({
    cook: "Bernard · Cook",
    hands: before.hands,
    wages: before.wages,
    people: before.people,
  });
  expect(ROLES.cook.name).toBe("Cook's mate");
  g.ship = embark("next").ship;
  expect(crewReport(save(g)).cook).toBe(after.cook);
});
it("a ready skiff with stores aboard is visible but cannot be given away", () => {
  const g = start();
  const id = visit(g, "Qarit");
  takeIsland(g, id, "force");
  read(g, "force");
  const ship = embark("loaded").ship;
  g.laidUp.push({ called: "Duck", island: id, ship, ready: g.tick, how: "kept" });
  expect(mooredSkiff(g)?.called).toBe("Duck");
  expect(optionsHere(g)).not.toContain("skiff");
  expect(obey(g, { type: "conversation", scene: "skiff" })).toMatchObject([{ type: "refused" }]);
  expect(g.laidUp).toHaveLength(1);
});

it("previewing an offer in the HUD never writes a memory or spoils the next save", () => {
  const g = start();
  const before = structuredClone(g.memory);
  for (const { island } of UR_CONTACTS.slice(1)) {
    visit(g, island);
    expect(offersHere(g).some((o) => o.how === "agreement")).toBe(true);
    expect(g.memory).toEqual(before);
    expect(save(g).memory).toEqual(before);
  }
});
it.each([
  ["Tell Ushmu", "I can't stop you"],
  ["Abna", "crew of armed men"],
  ["Qarit", "You put your foot"],
  ["Dubbar", "my wrist"],
])("keeps a short reminder at %s while the grudge lasts", (name, words) => {
  const g = start();
  const id = visit(g, name);
  takeIsland(g, id, "force");
  read(g, "force");
  expect(contactOn(save(g), id)).toMatchObject({ line: expect.stringContaining(words) });
  expect(atLanding(g)).toBeNull();
});

function giveUp(g: Game, island: number) {
  obey(g, { type: "abandon", island });
  expect(holdingOn(g, island)).toBeNull();
  g.tick += ticksIn(6);
}

it("retakes Gamesh without a speech and opens the old autosave stuck on the king", ({
  onTestFinished,
}) => {
  vi.stubGlobal("localStorage", new FakeStorage());
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const g = start();
  settle(g, "kept");
  const island = visit(g, "Gamesh");
  giveUp(g, island);
  Object.assign(g.ship, structuredClone(CUTTER));
  obey(g, { type: "assault" });
  END.win(g);
  spoils(g, "release");
  visit(g, "Gamesh");
  const keeper = new Keeper(1);
  expect(keeper.keep(g)).toBe("saved");
  const landed = openPlace(1);
  expect(holdingOn(landed, island)?.how).toBe("force");
  expect.soft(atLanding(landed)).toBeNull();
  expect
    .soft(obey(landed, { type: "conversation", scene: "force" }))
    .toMatchObject([{ type: "refused" }]);
  // This is the cursor the previous build wrote before it tried to show the missing line.
  g.memory.active = { scene: "force", turn: 0, choice: null };
  expect(keeper.keep(g)).toBe("saved");
  const reopened = openPlace(1);
  expect(reopened).toEqual({ ...g, memory: { ...g.memory, active: null } });
  expect(atLanding(reopened)).toBeNull();
  g.memory.active.turn++;
  expect(() => save(g)).toThrow(/damaged/);
});

it("buys Gamesh back without a purchase speech", () => {
  const g = start();
  settle(g, "kept");
  const island = visit(g, "Gamesh");
  giveUp(g, island);
  g.coin = 5000;
  expect(obey(g, { type: "claim", how: "agreement" })).toContainEqual({
    type: "claimed",
    island,
    how: "agreement",
  });
  expect(atLanding(save(g))).toBeNull();
  expect(obey(g, { type: "conversation", scene: "bought" })).toMatchObject([{ type: "refused" }]);
});

it("reads Belet's four turns again and rescues Pirrig after a wreck", () => {
  let g = start();
  visit(g, "Abna");
  answer(g, "Abna", 0);
  loseShip(g, "sunk");
  g = save(g);
  const island = visit(g, "Abna");
  expect(claimCards(g)[0]?.card.turns).toHaveLength(4);
  for (let turn = 0; turn < 4; turn++) {
    expect(obey(g, { type: "conversation", scene: "read", choice: turn })).toEqual([]);
    g = save(g);
    expect(g.memory.read).toEqual({ island, turn });
  }
  answer(g, "Abna", 0);
  visit(g, "Arcadia");
  expect(step(g, [])).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("Pirrig said thank you"),
  });
  expect(holdingOn(save(g), island)?.how).toBe("agreement");
});

it.each([
  ["Tell Ushmu", 0],
  ["Qarit", 1],
] as const)("keeps the workshop working until dusk at %s", (name, choice) => {
  const g = start();
  settle(g, "burned");
  home(g);
  const island = visit(g, name);
  read(g, "bought");
  const h = holdingOn(g, island);
  if (!h) throw Error(name);
  h.buildings.push("workshop");
  h.stores.timber = 6;
  g.tick = ticksIn(5);
  expect(obey(g, { type: "craft", recipe: "planks" })).toEqual([]);
  expect(h.jobs[0]?.ticks).toBe(ticksIn(0.4));
  const r = save(g);
  const { effects } = read(r, "second", choice);
  expect(r.tick).toBe(ticksIn(5 + DAYLIGHT));
  expect(r.rng).toEqual(g.rng);
  expect(r.sky).toEqual(g.sky);
  expect(r.battle).toBeNull();
  expect(holdingOn(save(r), island)).toMatchObject({ stores: { planks: 4 }, jobs: [] });
  expect(effects).toContainEqual({ type: "job-done", recipe: "planks" });
});

function layUpSkiff(g: Game, island: number, called: string) {
  const ship = embark("replacement").ship;
  ship.hands = ship.hold.provisions = 0;
  g.laidUp.push({ called, island, ship, how: "kept", ready: g.tick });
}

it("returns the nuclear core when Temmet takes the skiff, just like a sale", () => {
  const g = start();
  const island = visit(g, "Qarit");
  takeIsland(g, island, "force");
  read(g, "force");
  holdingOn(g, island)?.buildings.push("harbour");
  g.ship.drive = "nuclear";
  layUpSkiff(g, island, "Duck");
  expect(obey(g, { type: "take-ship", which: 0 })).toEqual([]);
  const sale = save(g);
  expect(hasPart(sale, "core")).toBe(true);
  const saved = { type: "part-saved", gear: "core" };
  expect(obey(sale, { type: "sell-ship", which: 0 })).toContainEqual(saved);
  const { effects } = read(g, "skiff", 0, true);
  expect(hasPart(save(g), "core")).toBe(true);
  expect(g.locker).toEqual(sale.locker);
  expect(effects).toEqual([saved]);
});

it("hears Ennan's purchase speech once after settling his problem and buying Erubat back", () => {
  const g = start();
  g.coin = 5000;
  const island = visit(g, "Erubat");
  answer(g, "Erubat", 0);
  expect(atLanding(g)).toBeNull();
  giveUp(g, island);
  const coin = g.coin;
  expect(obey(g, { type: "claim", how: "agreement" })).toContainEqual({
    type: "claimed",
    island,
    how: "agreement",
  });
  expect(g.coin).toBeLessThan(coin);
  expect(atLanding(save(g))).toBe("bought");
  expect(read(g, "bought", 0, true).text).toContain("felt sick");
  giveUp(g, island);
  obey(g, { type: "claim", how: "agreement" });
  expect(holdingOn(g, island)?.how).toBe("agreement");
  expect(atLanding(save(g))).toBeNull();
});

it("waits until dusk for Bernard to ask why after a daytime choice", () => {
  const g = start();
  g.tick = ticksIn(DAYLIGHT);
  read(g, "intro");
  g.tick = ticksIn(1);
  settle(g, "kept");
  g.tick = ticksIn(1 + DAYLIGHT) - 1;
  expect(atSea(g)).toBeNull();
  g.tick++;
  expect(atSea(g)).toBe("why");
});

function awaitingReply() {
  const g = start();
  settle(g, "kept");
  g.tick = ticksIn(DAYLIGHT);
  read(g, "intro");
  read(g, "why");
  visit(g, "Arcadia");
  read(g, "letter");
  visit(g, "Qarit");
  g.tick += ticksIn(PEOPLE_TIME.replyDays);
  return g;
}

it("waits the full delay for Clara's reply away from home waters", () => {
  const g = awaitingReply();
  g.tick--;
  expect(atSea(g)).toBeNull();
  g.tick++;
  expect(atSea(g)).toBe("reply");
});

it("keeps the back room visit for Arcadia even after another landing", () => {
  const g = awaitingReply();
  read(g, "reply");
  visit(g, "Gamesh");
  expect(atLanding(g)).toBeNull();
  visit(g, "Arcadia");
  expect(atLanding(g)).toBe("guest");
});

it("sells the whole Qarit inventory while Temmet is visiting Clara", () => {
  const g = awaitingReply();
  const island = visit(g, "Qarit");
  const before = offersOn(g, island);
  read(g, "reply");
  expect(contactOn(g, island)?.name).toContain("heron");
  expect(offersOn(g, island)).toEqual(before);
  g.coin = UR_PRICES.sloop;
  expect(obey(g, { type: "ur-buy", what: "sloop" })).toContainEqual(
    expect.objectContaining({ type: "launched", hull: "sloop" }),
  );
});

it("offers a later confession only after saying I don't know", () => {
  for (const choice of [0, 1, 2]) {
    const g = start();
    settle(g, "kept");
    home(g, 0, choice);
    visit(g, "Qarit");
    read(g, "bought");
    expect(optionsHere(g).includes("truth")).toBe(choice === 1);
    if (choice === 1) {
      read(g, "truth");
      expect(optionsHere(save(g))).not.toContain("truth");
    }
  }
});

function afterForce(name: string) {
  const g = start();
  const id = visit(g, name);
  takeIsland(g, id, "force");
  read(g, "force");
  return g;
}

it("requires all four purchases before Hadda offers the rope", () => {
  const g = afterForce("Tell Ushmu");
  for (const [i, host] of ["Shikkar", "Qarit", "Erubat", "Dubbar"].entries()) {
    visit(g, host);
    answer(g, "Tell Ushmu", 0);
    visit(g, "Tell Ushmu");
    expect(g.claims.things).toHaveLength(i + 1);
    expect(optionsHere(g).includes("rope")).toBe(i === 3);
  }
});

it("gives Temmet the skiff at Qarit even when a different one comes first", () => {
  const g = afterForce("Qarit");
  layUpSkiff(g, g.home, "Goose");
  layUpSkiff(g, land(g, "Qarit").id, "Duck");
  expect(mooredSkiff(g)?.called).toBe("Duck");
  read(g, "skiff");
  expect(save(g).laidUp).toMatchObject([{ called: "Goose", island: g.home }]);
});

it.each(["Tell Ushmu", "Qarit", "Abna"])(
  "shows the civil greeting after making amends at %s",
  (name) => {
    const g = afterForce(name);
    const id = land(g, name).id;
    if (name === "Tell Ushmu") {
      for (const host of ["Shikkar", "Qarit", "Erubat", "Dubbar"]) {
        visit(g, host);
        answer(g, name, 0);
      }
      visit(g, name);
      g.ship.hands = 3;
      read(g, "rope");
    } else if (name === "Qarit") {
      layUpSkiff(g, id, "Duck");
      read(g, "skiff");
    } else read(g, "stores");
    const person = UR_CONTACTS.find((c) => c.island === name);
    if (!person) throw Error(name);
    expect(contactOn(save(g), id)).toMatchObject({ line: person.greeting });
  },
);
it("keeps Temmet's marked break even when her first turn needs a second page", () => {
  const g = start();
  visit(g, "Qarit");
  const turns = claimCards(g)[0]?.card.turns;
  expect(turns).toEqual([
    expect.stringMatching(/It shits like a heron\.$/),
    expect.stringMatching(/^But my nan met our god once, Lal-Lal/),
    expect.stringMatching(/^If it's a bird/),
  ]);
});

it("keeps Belet's answers after her last sentence and opens an earlier save on her reply", () => {
  const g = start();
  visit(g, "Abna");
  answer(g, "Abna", 0);
  visit(g, "Arcadia");
  step(g, []);
  settle(g, "kept");
  home(g);
  visit(g, "Abna");
  expect(obey(g, { type: "conversation", scene: "second" })).toEqual([]);
  const pages: string[] = [];
  while (!conversation(g)?.answers.length) {
    const page = conversation(g);
    if (!page) throw Error("missing Belet");
    pages.push(page.text);
    expect(obey(g, { type: "conversation", scene: "next" })).toEqual([]);
  }
  expect(pages.every((line) => line.split(" ").length <= 62)).toBe(true);
  expect(conversation(g)?.text).toContain("I'm asking you not to look down.");
  expect(obey(g, { type: "conversation", scene: "next", choice: 1 })).toEqual([]);
  const reply = conversation(g);
  expect(reply?.text).toContain("done with escaping");
  expect(conversation(save(g))).toEqual(reply);
  // The first reply used to follow the greeting and four authored turns.
  g.memory.active = { scene: "second", choice: 1, turn: 5 };
  expect(conversation(save(g))).toEqual(reply);
});

it("opens version 26 at Temmet's question or at the start of her speech", () => {
  const g = start();
  const island = visit(g, "Qarit");
  const file = JSON.parse(writeSave(g));
  file.version = 26;
  file.game.memory = { ...g.memory, read: { island, turn: 1 } };
  delete file.game.seas;
  delete file.game.gender;
  delete file.game.neon;
  const resumed = parseSave(JSON.stringify(file));
  const turns = claimCards(resumed)[0]?.card.turns;
  expect(resumed.memory.read?.island).toBe(island);
  expect([turns?.[0], ASKS.Temmet[1]]).toContain(turns?.[resumed.memory.read?.turn ?? -1]);
});

it("keeps a spaced slash in the name on Clara's letter", () => {
  const g = start();
  g.player = "Jo / Ray";
  settle(g, "kept");
  g.tick = ticksIn(DAYLIGHT);
  visit(g, "Arcadia");
  read(g, "intro");
  read(g, "why");
  expect(read(g, "letter", 0, true).text).toContain("Dear Jo / Ray,");
});

function buyBack(g: Game, island: number) {
  giveUp(g, island);
  g.coin = 5000;
  expect(obey(g, { type: "claim", how: "agreement" })).toContainEqual({
    type: "claimed",
    island,
    how: "agreement",
  });
  return save(g);
}

it.each(["Tell Ushmu", "Qarit", "Abna"])(
  "skips the obsolete purchase speech after settling %s",
  (name) => {
    const g = start();
    const id = visit(g, name);
    answer(g, name, 0);
    if (name === "Tell Ushmu") {
      for (const stop of ["Shikkar", "Qarit", "Erubat", "Dubbar", name]) {
        visit(g, stop);
        answer(g, name, 0);
      }
    } else if (name === "Abna") {
      visit(g, "Arcadia");
      step(g, []);
      visit(g, name);
    }
    expect(g.claims.problems.find((p) => p.island === id)?.step).toBeNull();
    const back = buyBack(g, id);
    expect(atLanding(back)).toBeNull();
    expect(obey(back, { type: "conversation", scene: "bought" })).toMatchObject([
      { type: "refused" },
    ]);
  },
);

it("keeps Hadda's gifts and the rope offer when buying Tell Ushmu back", () => {
  const g = afterForce("Tell Ushmu");
  for (const stop of ["Shikkar", "Qarit", "Erubat", "Dubbar"]) {
    visit(g, stop);
    answer(g, "Tell Ushmu", 0);
  }
  const id = visit(g, "Tell Ushmu");
  const gifts = [...g.claims.things];
  expect(gifts).toHaveLength(4);
  const back = buyBack(g, id);
  expect.soft(optionsHere(back)).toContain("rope");
  expect(back.claims.things).toEqual(gifts);
});

it("retires Belet's whisper under the floor when Pirrig can shout at Open House", () => {
  const g = start();
  visit(g, "Abna");
  answer(g, "Abna", 0);
  visit(g, "Arcadia");
  step(g, []);
  settle(g, "kept");
  home(g);
  const h = save(g);
  const id = visit(h, "Observation");
  h.region = land(h, "Observation").region;
  h.seas["The Asylum"] = { ...blankSea(), arrived: true, facts: { clear: true } };
  for (const i of h.world.islands)
    if (i.region === h.region && i.id !== id) takeIsland(h, i.id, "agreement");
  answer(h, "Observation", 0);
  answer(h, "Observation", 0);
  expect(contactOn(h, id)?.opening).toContain("Pirrig has come all the way from Abna");
  const v = save(h);
  const abna = visit(v, "Abna");
  expect(atLanding(v)).not.toBe("second");
  expect(contactOn(v, abna)?.line).not.toContain("under the floor");
});
