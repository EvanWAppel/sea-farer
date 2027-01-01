import { expect, it } from "vitest";
import { contactOn } from "../../src/app/contact";
import { testSeas } from "../../src/app/testing";
import { boardOdds, startBattle, volleyFor } from "../../src/sim/battle";
import { confront } from "../../src/sim/boats";
import { claimCards } from "../../src/sim/claiming";
import { xpFor } from "../../src/sim/experience";
import { embark, embarkInSea, type Game, obey, step } from "../../src/sim/game";
import { holdingOn, takeIsland } from "../../src/sim/holdings";
import { demandOdds, part } from "../../src/sim/meeting";
import { parseSave, writeSave } from "../../src/sim/save";
import { blankSea, perksOf, written } from "../../src/sim/sea-memory";
import { talkFor } from "../../src/sim/sea-talk";
import { type Boat, ticksIn } from "../../src/sim/state";
import { salesOn } from "../../src/sim/ur-goods";
import { atLanding, atSea, conversation, type Scene } from "../../src/sim/ur-people";
import { anchorBy } from "../helpers/game";
import { contrast } from "../helpers/sight";

const sea = "Up to the Hilt";
it("names the four existing shores at the fifth crossing and offers the stopover in test games", () => {
  const g = embark("the ninth");
  const region = g.world.regions.find(
    (r) => r.ring === "stopover" && r.difficulty === 5 && r.id === 31,
  );
  expect(
    g.world.islands
      .filter((i) => i.region === region?.id)
      .map((i) => i.name)
      .sort(),
  ).toEqual(["Breath", "No Offence", "Offence", "Redeemable"]);
  expect(region?.name).toBe(sea);
  const plate = written(g.world, 31)?.colours;
  if (!plate) throw Error("no colours");
  expect(contrast(plate.plate, plate.words)).toBeGreaterThanOrEqual(4.5);
  expect(testSeas()).toContainEqual(expect.objectContaining({ id: region?.id, name: sea }));
});

const shop = "Redeemable";
const three = ["Offence", "No Offence", "Breath"];
function begin() {
  const g = embarkInSea("umbrellas", 31);
  g.memory.introduced = true;
  return g;
}
const save = (g: Game) => parseSave(writeSave(g), g.testing);
function land(g: Game, name: string) {
  const shore = g.world.islands.find((i) => i.name === name);
  if (!shore) throw Error(name);
  g.work = null;
  anchorBy(g, shore);
  g.region = shore.region;
  return shore.id;
}
function card(g: Game) {
  const c = claimCards(g)[0];
  if (!c) throw Error("no card");
  return c;
}
function answer(g: Game, choice = 0) {
  const { island, step } = card(g);
  const cmd = { type: "respond", island, step, choice } as const;
  let events = obey(g, cmd);
  if (g.claims.reply) {
    expect(save(g).claims.reply).toEqual(g.claims.reply);
    events = obey(g, cmd);
  }
  expect(events[0]?.type).not.toBe("refused");
  return events;
}
function talk(g: Game, scene: Scene | null, choice = 0) {
  if (!scene) throw Error("missing scene");
  expect(obey(g, { type: "conversation", scene })).toEqual([]);
  const said = [];
  while (g.memory.active) {
    const p = conversation(save(g));
    if (!p) throw Error("missing turn");
    expect(p.text.split(/\s+/).length).toBeLessThanOrEqual(62);
    said.push(p.text);
    expect(
      obey(g, { type: "conversation", scene: "next", ...(p.answers.length ? { choice } : {}) })[0]
        ?.type,
    ).not.toBe("refused");
  }
  return said.join(" ");
}
function beach() {
  const g = begin();
  for (const name of three) {
    land(g, name);
    for (let n = 0; n < 5 && claimCards(g).length; n++) answer(g);
  }
  land(g, shop);
  expect(card(g).card.turns?.join(" ")).toContain("Tired.");
  return g;
}
it("shows the open racks on Oribe's reply and the armies when the umpire takes over", () => {
  const g = beach();
  const { island, step, card: opening } = card(g);
  const doors = opening.choices.findIndex((c) => c.says === "Open the doors");
  obey(g, { type: "respond", island, step, choice: doors });
  expect(g.claims.reply?.choice).toBe(doors);
  expect.soft(card(g).card.choices[doors]?.picture?.path).toBe("outcomes/up-to-the-hilt/doors.jpg");

  const h = beach();
  const choices = card(h).card.choices;
  const hold = choices.findIndex((c) => c.says === "Hold the battle");
  const path = "outcomes/up-to-the-hilt/battle.jpg";
  expect.soft(choices[hold]?.picture?.path).toBe(path);
  answer(h, hold);
  expect(card(h).card.speaker?.portrait).toBe(path);
});
it("shows Jiro at the gate and with Tome when he plays", () => {
  const g = begin();
  land(g, "Breath");
  expect(card(g).card.choices[0].who?.portrait).toBe("contacts/up-to-the-hilt/jiro.jpg");
  answer(g);
  expect(card(g).card.speaker?.portrait).toBe("contacts/up-to-the-hilt/jiro.jpg");
  expect(card(g).card.choices[0].who?.portrait).toBe("contacts/up-to-the-hilt/tune.jpg");
});
it("requires metal aboard and claims the islands through the three confidences", () => {
  const g = embark("lead");
  const id = land(g, "No Offence");
  expect(talk(g, atLanding(g))).toContain("plum blossom");
  expect(card(g).card.choices[0]?.costs?.goods).toEqual({ metal: 1 });
  expect(obey(g, { type: "respond", island: id, step: 0, choice: 0 })).toEqual([
    { type: "refused", why: "short" },
  ]);
  g.ship.hold.metal = 1;
  answer(g);
  expect(g.ship.hold.metal).toBe(0);
  const b = beach();
  expect(b.holdings).toHaveLength(3);
  expect(card(b).button?.says).toBe("DRAW!");
  expect(card(b).card.speaker?.portrait).toBe("contacts/up-to-the-hilt/storeroom.jpg");
  const turns = card(b).card.turns ?? [];
  for (const [choice, line] of turns.entries()) {
    expect(line.split(/\s+/).length).toBeLessThanOrEqual(62);
    expect(obey(b, { type: "conversation", scene: "read", choice })).toEqual([]);
    expect(save(b).memory.read?.turn).toBe(choice);
  }
  obey(b, { type: "conversation", scene: "close" });
  expect(card(save(b)).button).toBeUndefined();
});
it.each(["force", "buy"])(
  "keeps the shop and all secrets available after %s without settling a bought problem",
  (how) => {
    const g = begin();
    g.coin += 500;
    for (const name of [shop, ...three]) {
      const id = land(g, name);
      expect(
        obey(g, how === "force" ? { type: "assault" } : { type: "claim", how: "agreement" }),
      ).toContainEqual(expect.objectContaining({ type: "claimed", island: id }));
      expect(save(g).battle).toBeNull();
      if (how === "force") {
        expect(talk(g, atLanding(g))).toBeTruthy();
        const coin = g.coin;
        talk(g, "amends");
        expect(g.seas[sea]?.won).toContain(id);
        expect(g.coin).toBeLessThan(coin);
      }
    }
    land(g, shop);
    expect(claimCards(g).some((c) => c.step === "conflict")).toBe(false);
    for (const name of three) {
      const id = land(g, name);
      expect(card(g).card.choices[0]?.says).toMatch(/sword/i);
      answer(g);
      expect(card(g).card.text).toMatch(/bamboo|scabbard|string/);
      if (name === three.at(-1))
        expect(card(g).card.choices[0].after).toContain("Please come by the back door.");
      else expect(card(g).card.choices[0].after).toBeUndefined();
      answer(g);
      expect(g.claims.problems.find((p) => p.island === id)?.step).not.toBeNull();
      expect(claimCards(g)).toEqual([]);
    }
    land(g, shop);
    expect(card(g).step).toBe("conflict");
    answer(g);
    expect(save(g).holdings).toHaveLength(4);
    expect(perksOf(g)[0]?.name).toBe("Open Hand");
  },
);
function battle(g: Game) {
  const start = g.tick;
  answer(g, 1);
  for (const good of [
    "Nobody may draw until the rain stops.",
    "I have never seen anything so fast.",
    "Mind his shadow.",
  ]) {
    const c = card(g);
    expect(c.button).toBeUndefined();
    expect(c.card.speaker?.portrait).toBe(
      good === "Nobody may draw until the rain stops."
        ? "outcomes/up-to-the-hilt/battle.jpg"
        : "contacts/up-to-the-hilt/lords.jpg",
    );
    const right = c.card.choices.findIndex((a) => a.says === good);
    expect(right).toBeGreaterThanOrEqual(0);
    for (const wrong of [0, 1, 2].filter((n) => n !== right)) {
      answer(g, wrong);
      expect(card(save(g)).card.text).toBe(c.card.text);
    }
    answer(g, right);
  }
  expect(g.tick - start).toBe(ticksIn(9 / 24));
  expect(perksOf(save(g))[0]?.name).toBe("Hand on the Hilt");
}
it("draws once, leaves both endings open, retries all three moments and hears Jiro", () => {
  const g = beach();
  answer(g, 2);
  expect(g.seas[sea]?.pressed).toBe(true);
  expect(card(save(g)).card.turns).toContain(
    "Across the water, Tome has put down her knife to listen.",
  );
  expect(g.claims.conflicts[0]?.result).toBeNull();
  expect(card(save(g)).button).toBeUndefined();
  expect(card(g).card.choices.map((c) => c.says)).toEqual(["Open the doors", "Hold the battle"]);
  battle(g);
  expect(talk(g, atSea(g), 2)).toContain("hand on my sword");
  expect(save(g).seas[sea]?.reason).toBe(2);
  land(g, "Breath");
  expect(talk(g, atLanding(g))).toContain("all at *once*");
});
function foe(g: Game, kind: Boat["kind"] = "pirate") {
  g.ship.anchored = false;
  const b: Boat = {
    id: g.nextBoat++,
    kind,
    ship: structuredClone(g.ship),
    mood: "chasing",
    coin: 10,
    shy: 0,
    bound: null,
    name: "A visitor",
  };
  b.ship.x += 100;
  g.boats.push(b);
  return b;
}
it.each([true, false])(
  "limits sword stock, checks level, improves boarding and remembers each sale (doors %s)",
  (open) => {
    const g = beach();
    if (open) answer(g);
    else battle(g);
    const buy = { type: "sea-buy", item: "sword" } as const;
    g.xp = 0;
    expect(obey(g, buy)[0]).toMatchObject({ why: "level" });
    g.xp = xpFor(5);
    expect(obey(g, buy)[0]).toMatchObject({ why: "level" });
    g.xp = xpFor(6);
    const odds = (a: Game) => {
      const b = foe(a);
      startBattle(a, b.id, "you");
      const pair = a.battle?.fighters;
      if (!pair?.[0] || !pair[1]) throw Error("no fight");
      pair[0].at = { q: 0, r: 0 };
      pair[1].at = { q: 1, r: 0 };
      return boardOdds(a, 0, 1) ?? 0;
    };
    const before = odds(save(g));
    for (let i = 0; i < 3; i++)
      expect(obey(g, buy)[0]).toMatchObject({
        type: "claim-log",
        text: expect.stringContaining("Other way up"),
      });
    expect(odds(save(g))).toBeGreaterThan(before);
    expect(salesOn(save(g), land(g, shop)).some((s) => "item" in s && s.item === "sword")).toBe(
      open,
    );
  },
);
it("gives honest captains a chance to talk and prevents inflated demands", () => {
  const g = beach();
  answer(g);
  const b = foe(g, "patrol");
  g.rng.s = 7;
  confront(g, b);
  expect(g.meeting?.toll).toBeNull();
  const real = demandOdds(g);
  g.seas.Tena = { ...blankSea(), facts: { ending: "conquered" } };
  expect(demandOdds(g)).toBe(real);
});
it("backs off or calls the bluff and delays only the opening volley", () => {
  const g = beach();
  battle(g);
  const b = foe(g);
  g.meeting = { boat: b.id, by: "them", toll: 10, demanded: false, talked: false };
  const other = structuredClone(g);
  g.rng.s = 7;
  part(g);
  expect(g.battle).toBeNull();
  other.rng.s = 1;
  part(other);
  const fight = other.battle;
  if (!fight?.fighters[0] || !fight.fighters[1]) throw Error("no fight");
  fight.fighters[0].at = { q: 0, r: 0 };
  fight.fighters[1].at = { q: 1, r: 0 };
  expect(volleyFor(other, 0, 1, "ship")).toEqual([]);
  fight.round++;
  expect(volleyFor(other, 0, 1, "ship").length).toBeGreaterThan(0);
});
it("lets a ship wait for the guards or bow and pass", () => {
  const g = begin();
  const region = g.world.regions.find((r) => r.id === g.region);
  if (!region) throw Error("no stopover");
  Object.assign(g.ship, { x: region.x, y: region.y, sail: 1 });
  step(g, []);
  expect(card(g).card.choices[0]?.says).toBe("Bow first");
  const other = save(g);
  answer(g);
  step(g, []);
  expect(claimCards(g)).toEqual([]);
  for (let i = 0; i < 120; i++) step(other, []);
  expect(card(other).card.choices[0]?.says).toBe("Bow first");
  other.ship.sail = 0;
  for (let i = 0; i < 120; i++) step(other, []);
  expect(claimCards(other)).toEqual([]);
});
it("keeps the later talks separate, including the light and melon, Clara and Nib", () => {
  const g = beach();
  battle(g);
  talk(g, atSea(g));
  land(g, "Prompt");
  obey(g, { type: "anchor", down: true });
  expect(talk(g, atSea(g))).toContain("Dwarf");
  expect(talk(g, atSea(g))).toContain("dawn on the ninth");
  expect(talk(g, atSea(g), 0)).toContain("bread knife");
  expect(save(g).seas[sea]?.letter).toBe(0);
  const between = g.world.islands.find((i) => i.name === "Between");
  if (!between) throw Error("missing neighbours");
  for (const island of g.world.islands)
    if (island.region === between.region && island.id !== between.id)
      takeIsland(g, island.id, "agreement");
  answer(g);
  land(g, "Breath");
  expect(talk(g, atLanding(g))).toContain("Only him.");
  land(g, "No Offence");
  expect(talk(g, atLanding(g))).toContain("light's on");
  land(g, "Offence");
  expect(talk(g, atLanding(g))).toContain("cold");
  land(g, "No Offence");
  expect(talk(g, "visit")).toContain("melon");
  expect(contactOn(g, land(g, "Offence"))?.line).toContain("handwriting");
});
it("renames an older stopover in place, keeping earlier holdings and their claim routes", () => {
  const g = begin();
  const id = land(g, "Breath");
  takeIsland(g, id, "agreement");
  const region = g.world.regions.find((r) => r.id === g.region);
  if (!region) throw Error("missing stopover");
  region.name = "The Buried Hand";
  const grove = g.world.islands.find((i) => i.id === id);
  if (!grove) throw Error("missing grove");
  grove.name = "The Unfinished Well";
  delete g.seas[sea];
  g.claims.problems = [];
  const opened = save(g);
  expect(opened.world.islands.find((i) => i.id === id)?.name).toBe("Breath");
  expect(opened.seas[sea]?.bought).toContain(id);
  expect(holdingOn(opened, id)).toBeTruthy();
});
it("collects real money for the pot and for making amends", () => {
  const g = embark("the step");
  g.coin = 500;
  g.ship.gear = ["muskets"];
  const id = land(g, shop);
  expect(salesOn(g, id).map((s) => s.name)).toEqual(["A pot"]);
  obey(g, { type: "sea-buy", item: "pot" });
  expect(g.coin).toBe(495);
  expect(g.seas[sea]?.facts.pot).toBe(true);
  obey(g, { type: "assault" });
  expect(talk(g, atLanding(g))).toContain("written you a ticket");
  talk(g, "amends");
  expect(g.coin).toBe(445);
});
it("leaves the guards behind after moving to an island and slows a ship in a squall", () => {
  const g = begin();
  g.ship.sail = 1;
  step(g, []);
  expect(card(g).card.text).toContain("Guard boats");
  const id = land(g, shop);
  obey(g, { type: "anchor", down: true });
  expect(g.seas[sea]?.facts.blocked).toBeUndefined();
  expect(obey(g, { type: "test-island", island: id })[0]?.type).not.toBe("refused");
  g.tick = 35 * 30 - 1;
  g.ship.speed = 20;
  expect(step(g, [])).toContainEqual(
    expect.objectContaining({
      text: "A squall comes straight down and knocks the wind out of your sails.",
    }),
  );
  expect(g.ship.speed).toBeLessThan(12);
});
it("keeps the reason, Clara's reply, her visitors and Oribe's lost trade after opening the doors", () => {
  const g = beach();
  answer(g);
  expect(talk(g, atSea(g), 1)).toContain("wasn't yours to *give away*");
  expect(talk(g, atLanding(g))).toContain("bad backs");
  const home = g.world.islands.find((i) => i.id === g.home);
  if (!home) throw Error("missing home");
  land(g, home.name);
  obey(g, { type: "anchor", down: true });
  expect(talk(g, atSea(g), 2)).toContain("bread knife");
  expect(talk(g, atSea(g))).toContain("It was nice.");
  expect(talk(g, atSea(g))).toContain("including the gulls");
  expect(save(g).seas[sea]).toMatchObject({ reason: 1, replied: true, letter: 2 });
});
it("shows Jiro as the speaker of his second conversation and waits for a sea, not a stop", () => {
  const g = beach();
  answer(g);
  land(g, "Breath");
  const stop = g.world.islands.find((i) => i.region === 25);
  if (!stop) throw Error("missing stop");
  g.claims.conflicts.push({ island: stop.id, result: true });
  expect(atLanding(g)).toBeNull();
  g.claims.conflicts.pop();
  const between = g.world.islands.find((i) => i.name === "Between");
  if (!between) throw Error("missing neighbours");
  for (const i of g.world.islands)
    if (i.region === between.region && i.id !== between.id) takeIsland(g, i.id, "agreement");
  answer(g);
  expect(obey(g, { type: "conversation", scene: "ashore" })).toEqual([]);
  expect(conversation(save(g))?.speaker).toBe("Jiro");
});
it("rejects extra swords and a broken umpire cursor", () => {
  const g = beach();
  answer(g, 1);
  const m = g.seas[sea];
  if (!m) throw Error("no memory");
  m.facts.moment = 3;
  expect(() => save(g)).toThrow("seas");
  m.facts.moment = 0;
  m.facts.swords = 1;
  expect(() => save(g)).toThrow("seas");
});

it("sends Mrs. Oribe's note once on settling the third problem", () => {
  const g = begin();
  const log = [];
  for (const name of three) {
    land(g, name);
    for (let i = 0; i < 5 && claimCards(g).length; i++) log.push(...answer(g));
  }
  expect(
    log.filter((e) => e.type === "claim-log" && e.text.includes("Please come by the back door")),
  ).toHaveLength(1);
});
it("waits for all three claims even when all three confidences are known", () => {
  const g = begin();
  const log = [];
  for (const name of three) {
    const id = land(g, name);
    takeIsland(g, id, "agreement");
    log.push(...answer(g), ...answer(g));
    if (name === three[0]) obey(g, { type: "abandon", island: id });
  }
  land(g, shop);
  expect(g.holdings).toHaveLength(2);
  expect(claimCards(save(g)).some((c) => c.step === "conflict")).toBe(false);
  expect.soft(JSON.stringify(log)).not.toContain("Please come by the back door");
  const again = save(g);
  expect(takeIsland(again, land(again, "Offence"), "agreement")).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("Please come by the back door"),
  });
});

it.each([true, false])("Ebba quotes Jiro after a sword sale (inspected %s)", (inspect) => {
  const g = beach();
  answer(g);
  talk(g, atSea(g), 1);
  g.xp = xpFor(6);
  expect(obey(g, { type: "sea-buy", item: "sword" })[0]?.type).toBe("claim-log");
  const h = save(g);
  const id = land(h, "Highwater");
  const m = blankSea();
  h.seas["Blue Murder"] = m;
  m.arrived = true;
  if (inspect) expect(talk(h, atLanding(h))).toContain("his fucking *taxes?*");
  for (const i of h.world.islands)
    if (i.region === h.region && i.id !== id) takeIsland(h, i.id, "agreement");
  answer(h);
  while (h.memory.active)
    expect(obey(h, { type: "conversation", scene: "next" })[0]?.type).not.toBe("refused");
  const foe = h.battle?.fighters[1];
  if (!foe) throw Error("no opponent");
  foe.out = "struck";
  obey(h, { type: "battle", act: { do: "aim", target: "hold" } });
  obey(h, { type: "spoils", choose: "release", take: {} });
  const v = save(h);
  land(v, "Highwater");
  expect(contactOn(v, id)?.name).toBe("Ebba");
  expect(talkFor(v, "ashore")?.speech.scene).toContain("umbrellas");
  const said = talk(v, atLanding(v));
  expect(said).toContain("It wasn't mine to keep.");
});

it("lets the player tell the Lady about ticket 1,906 without a resume", () => {
  const g = beach();
  answer(g);
  const h = save(g);
  land(h, "Forty Kings");
  talk(h, atSea(h));
  const option = card(h).card.choices.find((a) => a.says.includes("1,906"));
  expect(option?.after).toBe(
    "One of my kings *pawned* his sword? What did he get for it? ...That's more than I got.",
  );
  if (!option) throw Error("missing ticket");
  answer(
    h,
    card(h).card.choices.findIndex((a) => a.says === option.says),
  );
  expect(save(h).seas["Much Obliged"]?.facts.sword).toBeUndefined();
});
