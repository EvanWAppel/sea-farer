import { expect, it } from "vitest";
import { contactOn } from "../../src/app/contact";
import { partyOf, startBattle } from "../../src/sim/battle";
import { accost, fitOut } from "../../src/sim/boats";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { embark, embarkInSea, type Game, obey, step as sail } from "../../src/sim/game";
import { takeIsland, waysOnto } from "../../src/sim/holdings";
import { parseSave, writeSave } from "../../src/sim/save";
import { perksOf, written } from "../../src/sim/sea-memory";
import { dark, rocks, sight } from "../../src/sim/seas/small-hours";
import { lightAt } from "../../src/sim/sky";
import { isNight, ticksIn } from "../../src/sim/state";
import { burnTemple } from "../../src/sim/temples";
import { atLanding, atSea, conversation } from "../../src/sim/ur-people";
import { addBoat } from "../helpers/battle";
import { anchorBy } from "../helpers/game";
import { invite, pourOut, respondAt, winRide } from "../helpers/warlords";

const sea = "The Small Hours";
function begin(seed = "midnight") {
  const { world } = embark(seed);
  const region = world.regions.filter((r) => r.ring === "rim")[5];
  if (!region) throw Error("missing sea");
  const g = embarkInSea(seed, region.id);
  return g;
}
it("starts a test game five seas turnwise, with nine doors and Grug at Flue", () => {
  const g = begin();
  const locals = g.world.islands.filter((i) => i.region === g.region);
  expect(locals).toHaveLength(9);
  expect(g.world.regions[g.region]).toMatchObject({ name: sea, difficulty: 5 });
  expect(locals.map((i) => i.name)).toEqual([
    "Flue",
    "Lintel",
    "Darn",
    "Coalhole",
    "Pantry",
    "Log",
    "Nearly",
    "Spotless",
    "Tinder",
  ]);
  expect(written(g.world, g.region)?.conflict?.island).toBe("Flue");
});

function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  anchorBy(g, i);
  g.region = i.region;
  return i;
}
function reload(g: Game) {
  return parseSave(writeSave(g), true);
}
function cardAt(g: Game, name: string) {
  const card = claimCards(g).find(
    (c) => g.world.islands.find((i) => i.id === c.island)?.name === name,
  );
  if (!card) throw Error(name);
  return card;
}
function choose(g: Game, name: string, index = 0) {
  const { island, step, card } = cardAt(g, name);
  const cmd = { type: "respond", island, step, choice: index } as const;
  const events = obey(g, cmd);
  expect(events[0]?.type).not.toBe("refused");
  if (card.choices[index]?.after) {
    expect(reload(g).claims.reply).toMatchObject({ island, step, choice: index });
    events.push(...obey(g, cmd));
  }
  expect(events.some((e) => e.type === "refused")).toBe(false);
  return events;
}
function ready(g: Game) {
  for (const i of g.world.islands.filter((i) => i.region === g.region && i.name !== "Flue"))
    takeIsland(g, i.id, "force");
  expect(reload(g).claims.conflicts.at(-1)?.result).toBeNull();
}
it("keeps the first quay conversation through a save and reads out the fallback once", () => {
  let g = begin();
  const i = land(g, "Flue");
  expect(waysOnto(g, i.id)).toEqual([]);
  expect(atLanding(g)).toBe("ashore");
  obey(g, { type: "conversation", scene: "ashore" });
  const words = [];
  for (let n = 0; n < 7; n++) {
    expect(g.memory.active).toBeTruthy();
    words.push(conversation(g)?.text);
    g = reload(g);
    obey(g, { type: "conversation", scene: "next" });
  }
  expect(words.join(" ")).toContain("last biscuit");
  land(g, "Coalhole");
  expect(atLanding(g)).toBeNull();
  expect(cardAt(g, "Coalhole").card.choices).toHaveLength(1);
  expect(cardAt(g, "Coalhole").card.choices[0]?.after).toContain("last biscuit");
});
it("claims the eight by their errands, never offers fire on watch and remembers all eight", () => {
  const g = begin();
  for (const name of [
    "Lintel",
    "Darn",
    "Coalhole",
    "Pantry",
    "Nearly",
    "Spotless",
    "Tinder",
    "Log",
  ]) {
    expect(g.claims.conflicts).toHaveLength(0);
    const id = land(g, name).id;
    const before = g.tick;
    for (let i = 0; i < 10 && !g.holdings.some((h) => h.island === id); i++) {
      if (name === "Log" && i === 1) land(g, "Lintel");
      const c = cardAt(g, name);
      expect(c.button).toBeUndefined();
      const right = c.card.choices.findIndex((a) => a.after?.includes("Ask Mam"));
      choose(g, name, Math.max(0, right));
      if (name === "Log" && g.seas[sea]?.facts.berries) land(g, "Log");
    }
    expect(
      reload(g).holdings.some((h) => h.island === id),
      name,
    ).toBe(true);
    if (name === "Tinder" || name === "Log") expect(g.tick).toBeGreaterThan(before);
  }
  expect(cardAt(g, "Flue").button?.says).toBe("BURN THE GOAT");
});
it("keeps berries before feeding, cycles six memories anywhere, refills without a night and pays presents later", () => {
  let g = begin();
  land(g, "Log");
  choose(g, "Log");
  land(g, "Lintel");
  choose(g, "Log");
  const morning = g.tick;
  const memories = [];
  land(g, "Arcadia");
  for (let n = 0; n < 10; n++) {
    const c = cardAt(g, "Log");
    memories.push(c.card.choices[0]?.after);
    choose(g, "Log");
    g = reload(g);
  }
  expect(new Set(memories).size).toBe(6);
  expect(memories[6]).toBe(memories[0]);
  land(g, "Lintel");
  choose(g, "Log");
  expect(g.tick).toBe(morning);
  land(g, "Log");
  for (let i = 0; i < 6 && !g.holdings.some((h) => h.island === land(g, "Log").id); i++)
    choose(g, "Log");
  const before = g.coin;
  g.tick += ticksIn(10);
  expect(cardAt(g, "Log").card.choices.some((c) => c.says === "Use the stick")).toBe(false);
  obey(g, { type: "test-island", island: land(g, "Log").id });
  obey(g, { type: "anchor", down: true });
  g = reload(g);
  choose(g, "Log");
  expect(g.coin).toBeGreaterThan(before);
  const after = g.coin;
  choose(g, "Log");
  expect(g.coin).toBe(after);
});
it("shows the tailor, sack, poem and burning goat on their replies", () => {
  function reply(g: Game, name: string, says: string, file: string) {
    const { island, step, card } = cardAt(g, name);
    const choice = card.choices.findIndex((answer) => answer.says === says);
    const cmd = { type: "respond", island, step, choice } as const;
    expect(obey(g, cmd)).toEqual([]);
    expect(g.claims.reply).toEqual({ island, step, choice });
    expect(cardAt(g, name).card.choices[choice]).toMatchObject({
      says,
      picture: {
        path: `outcomes/small-hours/${file}.jpg`,
        description: expect.stringMatching(/\S/),
      },
    });
    expect(obey(g, cmd).some((event) => event.type === "refused")).toBe(false);
  }
  const darn = begin();
  land(darn, "Darn");
  for (const says of ["Put on the old coat and go in", "Fetch the tailor out"])
    reply(darn, "Darn", says, "tailor");
  const g = begin();
  winRide(g, 0);
  land(g, "Flue");
  ready(g);
  reply(reload(g), "Flue", "BURN THE GOAT", "goat");
  reply(reload(g), "Flue", "Hand him over", "sack");
  choose(g, "Flue", 1);
  reply(reload(g), "Flue", "Hand him over", "sack");
  for (const says of [
    "Grug took.",
    "Grug sorry.",
    "Grug still got some of it.",
    "Grug do it again if chimney nice.",
  ])
    reply(g, "Flue", says, "poem");
});
it("defers the choice, heckles both wrong lines and gives Let Off only after three honest ones", () => {
  let g = begin();
  ready(g);
  const island = cardAt(g, "Flue").island;
  const turns = cardAt(g, "Flue").card.turns ?? [];
  for (const [choice] of turns.entries())
    obey(g, { type: "conversation", scene: "read", island, choice });
  obey(g, { type: "conversation", scene: "close" });
  expect(cardAt(reload(g), "Flue").button).toBeUndefined();
  choose(g, "Flue", 1);
  choose(g, "Flue", 0);
  choose(g, "Flue", 1);
  for (let i = 0; i < 3; i++) {
    expect(g.claims.conflicts.at(-1)?.result).toBeNull();
    choose(g, "Flue", 2);
    g = reload(g);
  }
  expect(g.claims.conflicts.at(-1)?.result).toBe("forgiven");
  expect(g.seas[sea]?.facts.blessing).toBe(true);
  expect(contactOn(g, island)?.line).toContain("mat");
});
it("wins in the dark by fire, keeps no perk and sends a single visitor elsewhere", () => {
  const g = begin();
  ready(g);
  choose(g, "Flue", 2);
  const m = g.seas[sea];
  if (!m) throw Error("missing memory");
  expect(m.facts.blessing).toBe(true);
  expect(m.pressed).toBe(true);
  expect(g.claims.conflicts.at(-1)?.result).toBe("goat");
  g.memory.introduced = true;
  obey(g, { type: "conversation", scene: "aboard" });
  expect(conversation(g)?.text).toContain("wicked");
  obey(g, { type: "conversation", scene: "next" });
  expect(conversation(g)?.text).toContain("Grug *free*");
  obey(g, { type: "conversation", scene: "next" });
  g.tick -= g.tick % ticksIn(1);
  g.tick += ticksIn(1);
  land(g, "Abna");
  g.ship.anchored = false;
  for (let d = 0; d < 100 && !atSea(g); d++) {
    g.tick += ticksIn(1);
    passClaims(g);
  }
  expect(atSea(g)).toBe("aboard");
  obey(g, { type: "conversation", scene: "aboard" });
  expect(conversation(reload(g))?.answers).toHaveLength(3);
  const hull = g.ship.hull;
  obey(g, { type: "conversation", scene: "next", choice: 2 });
  expect(g.ship.hull).toBe(hull);
  expect(atSea(g)).toBeNull();
});
it("starts a real fight and saves it without handing over Flue early", () => {
  const g = begin();
  ready(g);
  choose(g, "Flue");
  expect(reload(g).battle).toBeTruthy();
  expect(g.claims.conflicts.at(-1)?.result).toBeNull();
});
it("sells a fitted lamp only at Tinder and only at its level", () => {
  const g = begin();
  const buy = { type: "ur-buy", what: "lamp" } as const;
  land(g, "Tinder");
  expect(obey(g, buy)).toMatchObject([{ type: "refused" }]);
  g.xp = xpFor(6);
  land(g, "Flue");
  expect(obey(g, buy)).toMatchObject([{ type: "refused" }]);
  land(g, "Tinder");
  obey(g, buy);
  expect(reload(g).ship.gear).toContain("bigLamp");
  expect(obey(g, buy)).toMatchObject([{ type: "refused" }]);
});

it("moves visible rocks from the start and cannot sink the careful", () => {
  const g = begin();
  const p = rocks(g)[0];
  if (!p) throw Error("no rocks");
  Object.assign(g.ship, p, { speed: 0, sail: 0 });
  const before = g.ship.hull;
  sail(g, []);
  expect(g.ship.hull).toBeLessThan(before);
  expect(rocks(g)[0]).not.toEqual(p);
  g.ship.hull = 1;
  g.tick += ticksIn(0.1);
  Object.assign(g.ship, rocks(g)[0]);
  passClaims(g);
  expect(g.ship.hull).toBe(1);
});
it("can switch from poem to battle, come back after defeat and take the blessing by a victory", () => {
  const g = begin();
  ready(g);
  choose(g, "Flue", 1);
  choose(g, "Flue", 3);
  const us = g.battle?.fighters[0];
  if (!us) throw Error("no battle");
  us.out = "struck";
  obey(g, { type: "battle", act: { do: "aim", target: "hold" } });
  expect(g.battle).toBeNull();
  expect(reload(g).claims.conflicts.at(-1)?.result).toBeNull();
  land(g, "Flue");
  choose(g, "Flue");
  const foe = g.battle?.fighters[1];
  if (!foe || foe.boat === null) throw Error("no opponent");
  foe.out = "struck";
  obey(g, { type: "battle", act: { do: "aim", target: "hold" } });
  expect(perksOf(g).map((p) => p.name)).toContain("Good Riddance");
  expect(dark(g)).toBe(false);
  expect(rocks(g)).toEqual([]);
  expect(reload(g).seas[sea]?.facts.blessing).toBe(true);
  const f = g.seas[sea]?.facts;
  if (!f) throw Error("missing facts");
  f.enemy = foe.boat;
  f.weakerUntil = g.tick + ticksIn(1);
  const hurt = partyOf(g, foe).effects.hurt;
  g.tick += ticksIn(1);
  expect(partyOf(g, foe).effects.hurt).toBeLessThan(hurt);
});
it("Herschel's one spare starts the poem once in place of an honest line", () => {
  const g = begin();
  land(g, "Lignite Mountain");
  choose(g, "Lignite Mountain");
  choose(g, "Lignite Mountain");
  land(g, "Flue");
  ready(g);
  choose(g, "Flue", 1);
  const index = cardAt(g, "Flue").card.choices.findIndex((c) => c.after?.includes("To whom"));
  expect(index).toBeGreaterThan(2);
  choose(g, "Flue", index);
  expect(cardAt(reload(g), "Flue").card.text).toBe("How he feels");
  land(g, "Lignite Mountain");
  expect(claimCards(g).some((c) => c.island === land(g, "Lignite Mountain").id)).toBe(false);
});

it("is locally night until the sun comes up, with more light through a fitted lamp", () => {
  const g = begin();
  expect(isNight(g)).toBe(true);
  expect(lightAt(g, g.ship)).toBe(0);
  const normal = sight(g, 1500);
  g.ship.gear.push("bigLamp");
  expect(sight(g, 1500)).toBeGreaterThan(normal);
  ready(g);
  choose(g, "Flue", 1);
  for (let i = 0; i < 3; i++) choose(g, "Flue", 2);
  expect(isNight(g)).toBe(false);
  expect(lightAt(g, g.ship)).toBeGreaterThan(0);
});
it("takes the apology for a forced claim, even for a person without a normal amends offer", () => {
  const g = begin();
  land(g, "Lignite Mountain");
  choose(g, "Lignite Mountain");
  choose(g, "Lignite Mountain");
  const i = land(g, "Erubat");
  burnTemple(g, i.id);
  takeIsland(g, i.id, "force");
  const card = cardAt(g, "Erubat");
  choose(
    g,
    "Erubat",
    card.card.choices.findIndex((c) => c.says.includes("apology")),
  );
  expect(reload(g).memory.won).toContain(i.id);
});
it("never feeds Bertram with empty pockets", () => {
  const g = begin();
  land(g, "Log");
  choose(g, "Log");
  land(g, "Lintel");
  choose(g, "Log");
  land(g, "Pantry");
  for (let n = 0; n < 10; n++) choose(g, "Log");
  land(g, "Log");
  expect(
    claimCards(g).some((c) => c.card.choices.some((a) => a.says.startsWith("Feed Bertram"))),
  ).toBe(false);
});
it.each(["kept", "burned"])(
  "quotes %s on the list and asks for the fourth honest line only from a Devout",
  (result) => {
    const g = begin();
    const king = land(g, "Gamesh");
    for (const i of g.world.islands.filter((i) => i.region === king.region && i.id !== king.id)) {
      if (!g.claims.burned.length) burnTemple(g, i.id);
      takeIsland(g, i.id, "agreement");
    }
    choose(g, "Gamesh", 0);
    choose(g, "Gamesh", result === "kept" ? 0 : 1);
    if (g.claims.rites === "victims") choose(g, "Gamesh", 0);
    land(g, "Coalhole");
    const choices = cardAt(g, "Coalhole").card.choices;
    expect(choices).toHaveLength(1);
    expect(choices[0]?.after).toContain(result === "kept" ? "vanishing" : "Nine temples");
    ready(g);
    choose(g, "Flue", 1);
    for (let i = 0; i < 3; i++) choose(g, "Flue", 2);
    if (result === "kept") {
      expect(cardAt(reload(g), "Flue").card.choices[2]?.says).toBe(
        "Grug do it again if chimney nice.",
      );
      choose(g, "Flue", 2);
    }
    expect(reload(g).seas[sea]?.facts.blessing).toBe(true);
  },
);

it("rejects a spurious battle flag, a forged blessing or an impossible berry count", () => {
  const g = begin();
  land(g, "Log");
  choose(g, "Log");
  const f = g.seas[sea]?.facts;
  if (!f) throw Error("missing facts");
  for (const [key, value] of Object.entries({
    berries: -1,
    fighting: g.nextBoat,
    blessing: true,
    scene: "goat",
    [`letOff:${g.region}`]: true,
    line: 10,
  })) {
    f[key] = value;
    expect(() => reload(g), key).toThrow(/seas/);
    delete f[key];
  }
});
it("keeps honest lines, including the fourth, within the turn limit and opens the remaining doors at sunrise", () => {
  const g = begin();
  ready(g);
  const c = cardAt(g, "Flue");
  expect(c.card.turns?.every((line) => line.split(/\s+/).length <= 62)).toBe(true);
  expect(c.card.speaker?.portrait).toBe("contacts/small-hours/quay.jpg");
  choose(g, "Flue", 1);
  const poem = cardAt(g, "Flue").card;
  expect(poem.speaker?.portrait).toBe("contacts/small-hours/grug.jpg");
  expect(poem.choices[0]?.who?.portrait).toBe("contacts/small-hours/peg.jpg");
  for (let n = 0; n < 3; n++) choose(g, "Flue", 2);
  expect(dark(g)).toBe(false);
  const portraits: Record<string, string> = {
    Flue: "grug",
    Lintel: "peg",
    Darn: "mittens",
    Coalhole: "switch",
    Pantry: "grumble",
    Log: "bertram",
    Nearly: "skrit",
    Spotless: "tidy",
    Tinder: "ash",
  };
  for (const i of g.world.islands.filter((i) => i.region === g.region)) {
    const m = written(g.world, i.region);
    const p = m?.contacts?.find((p) => p.island === i.name);
    expect(p?.portrait).toBe(`contacts/small-hours/${portraits[i.name]}.jpg`);
    expect(contactOn(g, i.id)?.line).toBe(m?.memories?.[p?.name ?? ""]?.greetings?.forgiven);
  }
});
it("holds a new goat for the next visit, with no sunrise and no perk", () => {
  const g = begin();
  ready(g);
  choose(g, "Flue", 2);
  expect(perksOf(g)).toEqual([]);
  expect(dark(g)).toBe(true);
  const island = land(g, "Tinder");
  expect(g.seas[sea]?.facts.bigger).toBeUndefined();
  obey(g, { type: "test-island", island: island.id });
  obey(g, { type: "anchor", down: true });
  expect(reload(g).seas[sea]?.facts.bigger).toBe(true);
});
it("lets a defeated ship keep a share of the cargo before spoils", () => {
  const g = begin();
  ready(g);
  choose(g, "Flue", 1);
  for (let n = 0; n < 3; n++) choose(g, "Flue", 2);
  const foe = fitOut(
    g,
    g.rng,
    "pirate",
    "hard",
    { kind: "sloop", hands: 5, hull: 100, rig: 100, gear: [] },
    { x: g.ship.x + 120, y: g.ship.y },
  );
  g.boats.push(foe);
  foe.ship.hold.bitumen = 8;
  startBattle(g, foe.id, "you");
  const fighter = g.battle?.fighters.find((f) => f.boat === foe.id);
  if (!fighter) throw Error("no opponent");
  fighter.out = "struck";
  obey(g, { type: "battle", act: { do: "aim", target: "hold" } });
  expect(foe.ship.hold.bitumen).toBe(6);
});
it("keeps Grug and his hostile ship in the Small Hours when a decision is put off", () => {
  const g = begin();
  ready(g);
  const flue = cardAt(g, "Flue").island;
  land(g, "Arcadia");
  expect(claimCards(g).some((c) => c.island === flue)).toBe(false);
  land(g, "Tinder");
  expect(cardAt(g, "Flue").step).toBe("conflict");
});

it.each([1, 2])("offers a refill with %i kissberries left before feeding Bertram", (left) => {
  const g = begin();
  land(g, "Log");
  choose(g, "Log");
  land(g, "Lintel");
  choose(g, "Log");
  land(g, "Pantry");
  for (let n = 10; n > left; n--) choose(g, "Log");
  land(g, "Lintel");
  expect(cardAt(g, "Log").card.choices[0]?.says).toBe("Pick kissberries");
  choose(g, "Log");
  expect(reload(g).seas[sea]?.facts.berries).toBe(10);
});

function apologise(g: Game) {
  ready(g);
  choose(g, "Flue", 1);
  for (let n = 0; n < 3; n++) choose(g, "Flue", 2);
}
it("never sends Good Riddance monsters after Let Off", () => {
  const g = begin();
  apologise(g);
  g.memory.introduced = true;
  obey(g, { type: "conversation", scene: "aboard" });
  while (g.memory.active) expect(obey(g, { type: "conversation", scene: "next" })).toEqual([]);
  expect(g.seas[sea]?.facts.scene).toBeUndefined();
  land(g, "Abna");
  g.ship.anchored = false;
  for (let day = 1; day <= 100; day++) {
    g.tick = ticksIn(day);
    passClaims(g);
  }
  expect(g.seas[sea]?.facts.soreUntil).toBeUndefined();
  expect(g.seas[sea]?.facts.weakerUntil).toBeUndefined();
});

it("asks for a fourth line after Handrail", () => {
  const g = begin();
  winRide(g, 0);
  land(g, "Flue");
  apologise(g);
  expect(reload(g).seas[sea]?.settled).toBeNull();
  expect(cardAt(g, "Flue").card.choices[2]?.says).toBe("Grug do it again if chimney nice.");
  choose(g, "Flue", 2);
  expect(reload(g).seas[sea]?.facts.ending).toBe("forgiven");
});

it("lets the first Kopekiyan inspection go, just once across a save", () => {
  const g = embark("fine");
  invite(g, "Flue");
  respondAt(g, "Flue", 1);
  for (let n = 0; n < 3; n++) respondAt(g, "Flue", 2);
  land(g, "Nul");
  g.gender = "man";
  g.ship.anchored = false;
  const coin = g.coin;
  const inspect = (game: Game) => accost(game, addBoat(game, { x: game.ship.x + 50 }));
  inspect(g);
  if (g.meeting) obey(g, { type: "pay-toll" });
  expect(g.coin).toBe(coin);
  const saved = parseSave(writeSave(g));
  inspect(saved);
  expect(saved.meeting?.toll).toBeGreaterThan(0);
});

it("reads out the drink instead of the biscuit and offers only true confessions", () => {
  const g = begin();
  pourOut(g);
  land(g, "Coalhole");
  const offered = () => cardAt(reload(g), "Coalhole").card.choices.map((c) => c.after);
  const drink =
    "You poured Admiral Delphine's drink away, in front of her. She'd waited all her life for that drink. You *shit*.";
  expect.soft(offered()).toEqual([drink]);
  respondAt(g, "Holdfast", 1);
  respondAt(g, "Brake", 1);
  land(g, "Coalhole");
  expect(offered()).toEqual([
    drink,
    "You ate those noodles in The Bleeding Edge. They were *talking*. They had names. They'd only just picked them.",
    "You broke up with some kelp, and you were cruel about it. That's a plant. You made a *plant* cry.",
  ]);
});

it("lists the forged order and the bed, including on the first quay", () => {
  const g = begin();
  invite(g, "Blankograd");
  respondAt(g, "Blankograd", 1);
  for (const host of ["Nul", "Kopirka", "Pechat"]) respondAt(g, "Blankograd", 0, host);
  invite(g, "Twisted Pines Inn");
  respondAt(g, "Twisted Pines Inn", 1);
  land(g, "Coalhole");
  const forged =
    "You forged an order in Kopekiya. 'All files are reclassified as heating fuel.' Oh, I've gone all shivery.";
  expect(cardAt(reload(g), "Coalhole").card.choices.map((c) => c.after)).toEqual([
    forged,
    "That bed in Greenwood kills whoever goes first. And you said who went first. You knew. Did you know? Don't tell me. Do tell me.",
  ]);
  obey(g, { type: "conversation", scene: "ashore" });
  const lines = [];
  while (g.memory.active) {
    lines.push(conversation(g)?.text);
    expect(obey(g, { type: "conversation", scene: "next" })).toEqual([]);
  }
  expect(lines.join(" ")).toContain(forged);
});
