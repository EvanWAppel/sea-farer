import { expect, it } from "vitest";
import { contactOn } from "../../src/app/contact";
import { openingLine } from "../../src/app/talking";
import { greenwood, WATER } from "../../src/content/seas/greenwood";
import { sightOf } from "../../src/sim/boats";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { depthAt } from "../../src/sim/depths";
import { xpFor } from "../../src/sim/experience";
import { embark, embarkInSea, type Game, handlingOf, obey, step } from "../../src/sim/game";
import { holdingOn, takeIsland, waysOnto } from "../../src/sim/holdings";
import { parseSave, writeSave } from "../../src/sim/save";
import { perksOf } from "../../src/sim/sea-memory";
import { welcomeBeforeClaim } from "../../src/sim/sea-talk";
import { passWater, perils, rumours } from "../../src/sim/seas/greenwood-water";
import { ticksIn } from "../../src/sim/state";
import { atLanding, conversation, optionsHere } from "../../src/sim/ur-people";
import { addBoat, meet } from "../helpers/fight";
import { anchorBy } from "../helpers/game";
import { END, sent, spoils } from "../helpers/stakes";
import { pourOut } from "../helpers/warlords";

const inn = "Twisted Pines Inn";
const names = [
  inn,
  "Porchlight",
  "Blurry Point",
  "Stumpage",
  "Goatless",
  "Inseam",
  "Cardigan",
  "Lovelorn",
  "Slice",
];
const region = embark("chart").region + 3;
const start = () => embarkInSea("Tingling Hands", region);
const reload = (g: Game) => parseSave(writeSave(g), g.testing);
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  anchorBy(g, i);
  return i.id;
}
it("starts a test voyage three seas turnwise with all nine Greenwood islands", () => {
  const g = start();
  expect([
    g.world.regions[g.region]?.name,
    ...g.world.islands.filter((i) => i.region === g.region).map((i) => i.name),
  ]).toEqual(["Greenwood", ...names]);
  const portraits = [
    "agents",
    "gary",
    "doug",
    "bev",
    "ramon",
    "slacks",
    "maureen",
    "clement",
    "wendell",
  ];
  for (const [index, name] of names.entries()) {
    const contact = contactOn(g, land(g, name));
    if (!contact || !("scene" in contact)) throw Error(`missing scene at ${name}`);
    expect(contact.portrait).toBe(`contacts/${portraits[index]}.jpg`);
    expect(contact.description).toMatch(/\S/);
    expect(contact.description).not.toBe(contact.scene);
  }
});
it("retains the sawmill port, the orchard and all references to coasts", () => {
  const g = start();
  expect(g.world.ports.some((p) => p.island === land(g, "Stumpage"))).toBe(true);
  expect(g.world.landmarks.find((l) => l.id === "orchard")?.island).toBe(land(g, "Slice"));
  expect(reload(g).world).toEqual(g.world);
});
function speak(g: Game, scene: "ashore" | "inspect") {
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const lines: string[] = [];
  while (g.memory.active) {
    const line = conversation(g);
    if (!line) throw Error("missing line");
    expect(conversation(reload(g))).toEqual(line);
    lines.push(line.text);
    expect(obey(g, { type: "conversation", scene: "next" })).toEqual([]);
  }
  return lines.join(" ");
}
function card(g: Game, name: string) {
  const c = claimCards(g).find((c) => c.island === landId(g, name));
  if (!c) throw Error(`missing ${name}`);
  return c;
}
function landId(g: Game, name: string) {
  return g.world.islands.find((i) => i.name === name)?.id;
}
function answer(g: Game, name: string, choice = 0) {
  const { island, step } = card(g, name);
  const cmd = { type: "respond", island, step, choice } as const;
  const events = obey(g, cmd);
  if (g.claims.reply) {
    expect(reload(g).claims.reply).toEqual(g.claims.reply);
    events.push(...obey(g, cmd));
  }
  expect(events[0]?.type).not.toBe("refused");
  return events;
}
it.each(names)("Gary meets the player once at %s and warnings stop after meeting Bev", (name) => {
  const g = start();
  land(g, name);
  expect(atLanding(g)).toBe("ashore");
  expect(speak(g, "ashore")).toContain("black olives");
  const doug = land(g, "Blurry Point");
  expect(contactOn(g, doug)?.opening).toContain("sheets");
  land(g, "Stumpage");
  speak(g, "ashore");
  land(g, "Blurry Point");
  expect(atLanding(g)).toBeNull();
  expect(contactOn(reload(g), doug)?.opening).not.toMatch(/sheets/);
});
it("finishes both introductions before opening business on a first call at Stumpage", () => {
  const g = start();
  land(g, "Stumpage");
  expect(welcomeBeforeClaim(g)).toBe(true);
  expect(speak(g, "ashore")).toContain("black olives");
  const restored = reload(g);
  expect(welcomeBeforeClaim(restored)).toBe(true);
  expect(speak(restored, "ashore")).toContain("Kettle's on");
  expect(welcomeBeforeClaim(restored)).toBe(false);
});
function hold(g: Game) {
  for (const name of names.slice(1)) takeIsland(g, land(g, name), "agreement");
  land(g, inn);
}
it("shows the letter, the meeting and the surviving agent on the matching replies", () => {
  function reply(g: Game, name: string, says: string, file: string) {
    const { island, step, card: page } = card(g, name);
    const choice = page.choices.findIndex((a) => a.says === says);
    expect(obey(g, { type: "respond", island, step, choice })).toEqual([]);
    expect(g.claims.reply).toEqual({ island, step, choice });
    expect(card(g, name).card.choices[choice]).toMatchObject({
      says,
      picture: { path: `outcomes/greenwood/${file}.jpg` },
    });
    answer(g, name, choice);
  }
  const g = start();
  land(g, "Lovelorn");
  answer(g, "Lovelorn");
  land(g, "Slice");
  reply(g, "Lovelorn", "Deliver the letter", "letter");
  answer(g, "Slice");
  land(g, "Lovelorn");
  reply(g, "Slice", "Carry him to Clement", "bucket");

  const motel = start();
  hold(motel);
  reply(reload(motel), inn, "Mulch first", "skelly");
  reply(motel, inn, "Skelly first", "mulch");
});
it.each([inn, "Porchlight", "Slice", "Cardigan", "Stumpage"])(
  "can find only the clue at %s and warn both without deciding",
  (name) => {
    const g = start();
    hold(g);
    expect(card(g, inn).card.choices.some((a) => a.says === "Warn them")).toBe(false);
    land(g, name);
    expect(optionsHere(g)).toContain("inspect");
    expect(speak(g, "inspect")).toMatch(/Room 6|pizza|boxes/);
    land(g, inn);
    const c = card(g, inn);
    const warning = c.card.choices.findIndex((a) => a.says === "Warn them");
    expect(c.card.choices[warning]?.after).toContain("Move over");
    answer(g, inn, warning);
    expect(reload(g).claims.conflicts[0]?.result).toBeNull();
    expect(card(g, inn).card.choices.some((a) => a.says === "Warn them")).toBe(false);
  },
);
it.each([false, true])(
  "only offers to go first once, even after reopening both turns (pressed %s)",
  (pressed) => {
    const g = start();
    hold(g);
    const read = (game: Game) => {
      for (const choice of [0, 1])
        expect(obey(game, { type: "conversation", scene: "read", choice })).toEqual([]);
    };
    read(g);
    const active = reload(g);
    const offered = card(active, inn);
    expect(offered.button?.says).toBe("I'M GOING FIRST!");
    expect(offered.button?.picture?.path).toBe("outcomes/greenwood/coin.jpg");
    if (pressed) answer(active, inn, offered.card.choices.length - 1);
    else obey(active, { type: "conversation", scene: "close" });
    const back = reload(active);
    land(back, inn);
    read(back);
    expect(card(reload(back), inn).button).toBeUndefined();
  },
);
it("holds the choice and the fatal button through a reload and a wreck", () => {
  const g = start();
  hold(g);
  const c = card(g, inn);
  for (const [choice] of (c.card.turns ?? []).entries())
    expect(obey(g, { type: "conversation", scene: "read", choice })).toEqual([]);
  const again = reload(g);
  answer(again, inn, c.card.choices.length - 1);
  expect(again.losses).toBe(1);
  land(again, inn);
  expect(card(reload(again), inn).button).toBeUndefined();
  expect(card(again, inn).card.choices).toHaveLength(2);
});
it("shows the coin and the existing line before losing the ship exactly once", () => {
  const g = start();
  hold(g);
  const { island, step, card: page } = card(g, inn);
  for (const [choice] of (page.turns ?? []).entries())
    expect(obey(g, { type: "conversation", scene: "read", choice })).toEqual([]);
  const choice = page.choices.findIndex((a) => a.says === "I'M GOING FIRST!");
  const cmd = { type: "respond", island, step, choice } as const;
  expect(obey(g, cmd)).toEqual([]);
  expect(g.losses).toBe(0);
  const back = reload(g);
  expect(back.claims.reply).toEqual({ island, step, choice });
  const line = `"That one didn't count," says Mulch. "On that," says Skelly, "we agree."`;
  expect(card(back, inn).button).toMatchObject({
    picture: { path: "outcomes/greenwood/coin.jpg" },
    after: line,
    log: line,
  });
  expect(obey(back, cmd)).toEqual([{ type: "claim-log", text: line }, { type: "sunk" }]);
  expect(obey(back, cmd)).toMatchObject([{ type: "refused" }]);
  expect(back.losses).toBe(1);
  expect(back.seas.Greenwood?.pressed).toBe(true);
});
it.each([
  ["Skelly", "mulch", "Believer"],
  ["Mulch", "skelly", "Skeptic"],
])("who goes first dies (%s)", (first, survivor, perk) => {
  const g = start();
  hold(g);
  answer(
    g,
    inn,
    card(g, inn).card.choices.findIndex((a) => a.says.startsWith(first)),
  );
  const copy = reload(g);
  expect(copy.claims.conflicts[0]?.result).toBe(survivor);
  expect(copy.seas.Greenwood?.facts.blessing).toBe(true);
  expect(perksOf(copy).map((p) => p.name)).toEqual([perk]);
  expect(contactOn(copy, land(copy, inn))?.name).toContain(
    survivor === "mulch" ? "Mulch" : "Skelly",
  );
  const agent = contactOn(copy, land(copy, inn));
  expect(agent?.portrait).toBe(`contacts/${survivor}.jpg`);
  expect(agent?.description).toContain(agent?.name);
  expect(agent?.description).not.toContain(first);
  expect(contactOn(copy, land(copy, "Lovelorn"))?.line).toContain("Wendell");
  expect(contactOn(copy, land(copy, "Inseam"))?.name).toBe(
    perk === "Skeptic" ? "Trousers, probably" : "Slacks",
  );
});
it("charges a Devout once and an Iconoclast nothing", () => {
  for (const result of ["burned", "kept"]) {
    const g = embark("charge");
    hold(g);
    g.claims.conflicts.push({ island: landId(g, "Gamesh") as number, result });
    const a = card(g, inn).card.choices[0];
    const coin = a.costs?.coin ?? 0;
    expect(coin > 0).toBe(result === "kept");
    const cmd = { type: "respond", island: land(g, inn), step: "conflict", choice: 0 } as const;
    g.coin = 0;
    if (coin) expect(obey(g, cmd)[0]?.type).toBe("refused");
    g.coin = coin;
    obey(g, cmd);
    if (g.claims.reply) obey(g, cmd);
    expect(g.coin).toBe(0);
    expect(g.seas.Greenwood?.facts.blessing).toBe(true);
  }
});
it("only winning a battle against both agents settles by force, without a perk", () => {
  const g = start(),
    id = land(g, inn);
  expect(waysOnto(g, id)).toEqual([]);
  hold(g);
  expect(waysOnto(g, id)).toEqual(["force"]);
  obey(g, { type: "assault" });
  expect(g.battle).toBeTruthy();
  expect(sent(g).name).toContain("Mulch");
  END.win(g);
  expect(g.seas.Greenwood?.facts.blessing).toBeUndefined();
  spoils(g, "release");
  expect(reload(g).seas.Greenwood?.facts.blessing).toBe(true);
  expect(perksOf(g)).toEqual([]);
  expect(contactOn(g, land(g, "Lovelorn"))?.line).toContain("moved in");
});
it.each([false, true])(
  "settles the seven problems and holds tea even after a takeover (%s)",
  (bought) => {
    const g = start();
    if (bought)
      for (const name of names.slice(1))
        takeIsland(g, land(g, name), name === "Goatless" ? "force" : "agreement");
    land(g, "Stumpage");
    answer(g, "Stumpage");
    expect(g.claims.problems.find((p) => p.island === landId(g, "Stumpage"))?.step).not.toBeNull();
    land(g, "Porchlight");
    answer(g, "Porchlight");
    answer(g, "Porchlight");
    land(g, "Blurry Point");
    answer(g, "Blurry Point", 1);
    land(g, "Goatless");
    answer(g, "Goatless");
    answer(g, "Goatless", 1);
    answer(g, "Goatless");
    answer(g, "Goatless");
    land(g, "Inseam");
    answer(g, "Inseam");
    land(g, "Slice");
    expect(claimCards(g).some((c) => c.island === landId(g, "Slice"))).toBe(false);
    land(g, "Lovelorn");
    answer(g, "Lovelorn");
    land(g, "Slice");
    answer(g, "Lovelorn");
    answer(g, "Slice");
    land(g, "Lovelorn");
    answer(g, "Slice");
    land(g, "Cardigan");
    const before = handlingOf(g).thrust;
    answer(g, "Cardigan");
    expect(handlingOf(g).thrust).toBeLessThan(before);
    g.ship.anchored = false;
    g.ship.speed = 10;
    for (let i = 0; i < ticksIn(1); i++) {
      g.tick++;
      passClaims(g);
    }
    expect(handlingOf(g).thrust).toBe(before);
    answer(g, "Cardigan");
    land(g, "Stumpage");
    expect(card(g, "Stumpage").card.turns?.join(" ")).toContain("sample of the cake");
    answer(g, "Stumpage");
    expect(reload(g).holdings).toHaveLength(8);
    expect(holdingOn(g, land(g, inn))).toBeFalsy();
    answer(g, inn);
    expect(reload(g).holdings).toHaveLength(9);
  },
);
it.each([
  ["brig", 5],
  ["frigate", 7],
  ["strakes", 3],
] as const)("Bev sells %s at its level even after force", (what, level) => {
  const g = embark("sale");
  const island = land(g, "Stumpage");
  takeIsland(g, island, "force");
  g.coin = 10000;
  const cmd = { type: "ur-buy", what } as const;
  g.xp = xpFor(level - 1);
  expect(obey(g, cmd)[0]).toMatchObject({ type: "refused", why: "level" });
  g.xp = xpFor(level);
  if (what === "strakes") g.ship.kind = "cutter";
  expect(obey(g, cmd)[0]?.type).not.toBe("refused");
  expect(g.coin).toBeLessThan(10000);
  const copy = reload(g);
  if (what === "strakes") expect(copy.ship.gear).toContain(what);
  else expect(copy.ship).toMatchObject({ kind: what, drive: "sail", anchored: true });
});
it("fits diesel to a skiff at level five", () => {
  const g = embark("diesel");
  land(g, "Stumpage");
  g.coin = 10000;
  const cmd = { type: "sea-buy", drive: "diesel" } as const;
  expect(obey(g, cmd)[0]?.type).toBe("refused");
  g.xp = xpFor(5);
  obey(g, cmd);
  expect(reload(g).ship.drive).toBe("diesel");
});

it("shortens sight and warns about drifting timber before the first landing", () => {
  const g = start();
  g.tick += WATER.fogPeriod - (g.tick % WATER.fogPeriod);
  const fog = sightOf(g);
  g.tick += WATER.clearAt;
  expect(sightOf(g)).toBeGreaterThan(fog);
  step(g, []);
  const log = perils(g).log;
  if (!log) throw Error("no log");
  expect(Math.hypot(log.x - g.ship.x, log.y - g.ship.y)).toBeGreaterThan(WATER.hit);
  expect(perils(reload(g))).toEqual(perils(g));
  const hull = g.ship.hull;
  Object.assign(g.ship, log);
  passWater(g);
  expect(g.ship.hull).toBeLessThan(hull);
  const once = g.ship.hull;
  passWater(g);
  expect(g.ship.hull).toBe(once);
});
it("a bed gives warning, breaches far more often out of reach and swamps only nearby", () => {
  const g = start();
  const sea = g.world.regions[region];
  if (!sea) throw Error("missing sea");
  Object.assign(g.ship, { x: sea.x, y: sea.y + 4300 });
  expect(depthAt(g.world, g.ship)).toBe("deep");
  let near = 0,
    far = 0,
    crew = 0;
  for (let i = 0; i < 40; i++) {
    g.tick += WATER.between;
    const warnings = passWater(g);
    const bed = perils(g).bed;
    if (!bed) throw Error("no bed");
    const hull = g.ship.hull;
    if (bed.near) {
      near++;
      expect(warnings).toContainEqual(
        expect.objectContaining({ type: "claim-log", text: expect.stringMatching(/water/) }),
      );
      Object.assign(g.ship, { x: bed.x, y: bed.y });
    } else far++;
    g.tick += WATER.warning;
    const events = passWater(g);
    if (events.some((e) => e.type === "claim-log" && e.text.includes("pillows"))) crew++;
    if (bed.near) {
      expect(g.ship.hull).toBeLessThan(hull);
      expect(handlingOf(g).thrust).toBe(0);
      g.ship.hull = hull;
    } else expect(g.ship.hull).toBe(hull);
  }
  expect(near).toBeGreaterThan(0);
  expect(far).toBeGreaterThan(near);
  expect(crew).toBe(1);
  expect(reload(g).seas.Greenwood).toEqual(g.seas.Greenwood);
});
it("Believer rumours in the next sea look alike until visited, with one lasting site", () => {
  const g = start();
  hold(g);
  answer(g, inn, 1);
  const sea = g.world.regions[++g.region];
  if (!sea) throw Error("missing sea");
  Object.assign(g.ship, { x: sea.x, y: sea.y, anchored: false });
  const marks = rumours(g);
  expect(marks).toHaveLength(2);
  const sites = g.world.sites.length;
  for (const { x, y } of marks) {
    Object.assign(g.ship, { x, y });
    passWater(g);
  }
  expect(g.world.sites).toHaveLength(sites + 1);
  expect(rumours(reload(g))).toEqual([]);
});
it("Skeptic sees the weak toll boat, its hidden company and the trader's margin", () => {
  const g = start();
  hold(g);
  answer(g, inn, 0);
  const pirate = addBoat(g, "pirate");
  addBoat(g, "pirate", {}, { lead: pirate.id });
  meet(g, pirate, { by: "them", toll: 100 });
  expect(openingLine(g)).toMatch(/bluff/i);
  expect(openingLine(g)).toMatch(/ambush/i);
  meet(g, addBoat(g, "trader"));
  expect(openingLine(g)).toMatch(/price/i);
  expect(rumours(g)).toEqual([]);
});
it("stops tea once the conflict has ended and rejects forged blessings", () => {
  const g = start();
  hold(g);
  answer(g, inn, 0);
  const bev = land(g, "Stumpage");
  expect(claimCards(g).some((c) => c.island === bev)).toBe(false);
  const m = g.seas.Greenwood;
  if (!m) throw Error("missing memory");
  m.facts.blessing = false;
  expect(() => reload(g)).toThrow(/seas/);
});
it("can defer the choice on the final turn, reload and come back without the button", () => {
  const g = start();
  hold(g);
  const c = card(g, inn);
  for (const [choice] of (c.card.turns ?? []).entries())
    obey(g, { type: "conversation", scene: "read", choice });
  expect(card(reload(g), inn).button).toBeDefined();
  obey(g, { type: "conversation", scene: "close" });
  expect(card(reload(g), inn).button).toBeUndefined();
});
it("turns up the motel search and the fee only for the named perks", () => {
  const g = start();
  hold(g);
  const contact = greenwood.contacts?.find((c) => c.island === inn);
  const conflict = greenwood.conflict;
  if (!contact || !conflict) throw Error("missing motel");
  const greeting = greenwood.welcome?.(g, contact, ["Firebrand"]);
  expect(greeting?.opening).toContain("Matches, in the tray.");
  expect(greeting?.opening).toContain("other file");
  expect(conflict.prepare?.(g, conflict, ["Bureaucrat"]).choices[0].costs?.coin).toBeGreaterThan(0);
  expect(
    conflict.prepare?.(g, conflict, ["Bureaucrat", "Iconoclast"]).choices[0].costs,
  ).toBeUndefined();
});

it("charges for either survivor while Delphine hunts, and stops when she is beaten", () => {
  const g = start();
  pourOut(g);
  hold(g);
  for (const answer of card(reload(g), inn).card.choices.slice(0, 2))
    expect(answer.costs?.coin).toBeGreaterThan(0);
  const m = g.seas["Mai Tai Town"];
  if (!m) throw Error("missing hunt");
  m.facts.done = true;
  expect(card(reload(g), inn).card.choices[0].costs).toBeUndefined();
});

it("reopens an old reply if Delphine's new fee is out of reach", () => {
  const g = embark("old room");
  pourOut(g);
  hold(g);
  const island = land(g, inn);
  g.claims.reply = { island, step: "conflict", choice: 0 };
  const back = reload(g);
  expect(back.claims.reply).toBeNull();
  expect(back.coin).toBe(g.coin);
  expect(card(back, inn).card.choices[0].costs?.coin).toBeGreaterThan(g.coin);
});
