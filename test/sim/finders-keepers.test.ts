import { expect, it } from "vitest";
import { askAshore, contactOn, faceForSpeaker } from "../../src/app/contact";
import { canLand, offersHere } from "../../src/app/empire";
import { testSeas } from "../../src/app/testing";
import { DEEP } from "../../src/content/deep";
import { GOOD_IDS } from "../../src/content/goods";
import { findersKeepers } from "../../src/content/seas";
import { terms } from "../../src/content/seas/finders-words";
import { T } from "../../src/content/seas/tena";
import { confront } from "../../src/sim/boats";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { embark, embarkInSea, type Game, obey } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { barred } from "../../src/sim/inner";
import { loseShip } from "../../src/sim/loss";
import { passRaids, raidChance } from "../../src/sim/raids";
import { holdsRegion, regionOf } from "../../src/sim/regions";
import { parseSave, writeSave } from "../../src/sim/save";
import { perksOf } from "../../src/sim/sea-memory";
import { finishTalk, talkFor } from "../../src/sim/sea-talk";
import { seaTools } from "../../src/sim/sea-tools";
import { shelter } from "../../src/sim/seas/finders-flight";
import { layout } from "../../src/sim/seas/finders-keepers";
import { ticksIn } from "../../src/sim/state";
import { choose, show } from "../../src/sim/tales";
import { regionAt } from "../../src/sim/world";
import { addBoat } from "../helpers/battle";
import { command } from "../helpers/captains";
import { beforeFinders } from "../helpers/finders-keepers";
import { anchorBy, clearTheSky } from "../helpers/game";
import { seasoned } from "../helpers/queue";
import { required } from "../helpers/the-united";

const sea = "Finders Keepers";
it("puts the moving port at the Company's inner seat and offers it after the rim", () => {
  const g = embark("rust");
  const seat = g.powers.find((p) => p.id === "salvage")?.seat;
  const island = g.world.islands.find((i) => i.id === seat);
  const region = g.world.regions.find((r) => r.id === island?.region);
  expect([
    region?.ring,
    region?.name,
    island?.name,
    g.world.islands
      .filter((i) => i.region === region?.id)
      .map((i) => i.name)
      .sort(),
  ]).toEqual([
    "inner",
    sea,
    "Going Concern",
    [
      "Going Concern",
      "Hold This",
      "Blink",
      "No Parking",
      "Going Going",
      "Dry",
      "Ow",
      "Pile-Up",
      "Back in Five",
    ].sort(),
  ]);
  expect(testSeas().slice(11)).toContainEqual(expect.objectContaining({ name: sea }));
});

const port = "Going Concern";
function start(seed = "ledger") {
  const region = testSeas().find((c) => c.name === sea);
  if (!region) throw Error(sea);
  return clearTheSky(seasoned(embarkInSea(seed, region.id)));
}
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  return i;
}
function visit(g: Game, name: string) {
  obey(g, { type: "anchor", down: false });
  anchorBy(g, land(g, name));
  obey(g, { type: "anchor", down: true });
}
const reopen = (g: Game) => parseSave(writeSave(g), g.testing);
function answer(g: Game, says: string) {
  const c = claimCards(g).find((c) => c.card.choices.some((a) => a.says === says));
  if (!c)
    throw Error(
      [says, ...claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))].join(" / "),
    );
  const choice = c.card.choices.findIndex((a) => a.says === says);
  const cmd = { type: "respond", island: c.island, step: c.step, choice } as const;
  const events = obey(g, cmd);
  if (g.claims.reply) events.push(...obey(g, cmd));
  expect(events.some((e) => e.type === "refused")).toBe(false);
  return events;
}
function around(g: Game, how: "force" | "agreement" = "agreement") {
  if (!g.seas[sea]?.arrived) {
    visit(g, "Hold This");
    finishTalk(g, "ashore", null);
    obey(g, { type: "anchor", down: false });
  }
  for (const i of g.world.islands.filter((i) => i.region === g.region && i.name !== port)) {
    expect(claimCards(g).some((c) => c.step === "conflict")).toBe(false);
    takeIsland(g, i.id, how);
  }
  expect(g.claims.things).toContain("TIE");
}
it("keeps the eight swaps on the island portraits after a reload", () => {
  const g = start();
  around(g);
  const here = g.world.islands.filter((i) => i.region === g.region);
  const contacts = required(findersKeepers.contacts);
  const before = here.map((i) => contactOn(g, i.id)?.portrait);
  expect(new Set(before).size).toBe(9);
  answer(g, "WHAT'S THAT BEHIND YOU?");
  const copy = reopen(g);
  for (const [index, i] of here.entries()) {
    const face = contactOn(copy, i.id);
    expect(face?.portrait).toBe(
      i.name === port ? before[index] : before[index]?.replace(".jpg", "-swap.jpg"),
    );
    expect(face?.description).toBeTruthy();
    const speaker = required(contacts.find((c) => c.island === i.name)).name;
    expect(faceForSpeaker(copy, speaker)?.person.portrait).toBe(face?.portrait);
  }
});
it("sells the ship back once on credit, even at Dry", () => {
  const g = start();
  visit(g, "Dry");
  g.coin = 0;
  expect(talkFor(g, "ashore")?.speech.lines.join(" ")).toContain("price tag");
  finishTalk(g, "ashore", null);
  expect(g.coin).toBe(0);
  expect(g.seas[sea]?.facts.credit).toBeGreaterThan(0);
  visit(g, "Ow");
  expect(talkFor(reopen(g), "ashore")?.kind).not.toBe("first");
});
it("holds the door, races, corks, lands under way, delivers the cloud and takes the mitten", () => {
  const g = start();
  visit(g, "Hold This");
  const tick = g.tick;
  answer(g, "Hold the door");
  answer(g, "No");
  answer(g, "No");
  answer(g, "Wait for Bartle");
  expect(g.tick).toBeGreaterThan(tick);
  visit(g, "Pile-Up");
  answer(g, "Declare a race");
  visit(g, "Ow");
  answer(g, "Cork the spikes");
  visit(g, "No Parking");
  answer(g, "Offer her the deck, while you're moving");
  expect(claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(
    "Land on deck",
  );
  Object.assign(g.ship, { anchored: false, speed: 10 });
  answer(g, "Land on deck");
  visit(g, "Dry");
  answer(g, "Go to the auction");
  visit(g, "Going Going");
  expect(claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(
    "Bid for Lot 12",
  );
  answer(g, "Going, going, fucked off!");
  answer(g, "Bid for Lot 12");
  expect(g.claims.things).toContain("Lot 12");
  visit(g, "Dry");
  answer(g, "Give Hester the cloud");
  visit(g, "Back in Five");
  answer(g, "Take the mitten and ask around");
  expect(reopen(g).holdings).toHaveLength(7);
});
it.each(["riddle", "rain", "paper", "storm"])(
  "keeps both Franks straight in %s and permits a second signature",
  (seed) => {
    const g = start(seed);
    visit(g, "Blink");
    expect(contactOn(g, land(g, "Blink").id)?.name).toBe("Frank?");
    const face = () => contactOn(g, land(g, "Blink").id)?.portrait;
    expect(face()).toBe("contacts/finders-keepers/franks.jpg");
    answer(g, "Ask the left guard");
    expect(face()).toBe("contacts/finders-keepers/left.jpg");
    answer(g, "Which door would he say has the treasure?");
    const f = g.seas[sea]?.facts;
    expect(f?.known).toBeUndefined();
    expect(f?.looked).toBe(true);
    answer(g, "Ask the right guard");
    expect(face()).toBe("contacts/finders-keepers/right.jpg");
    answer(g, "Is it raining?");
    expect(face()).toBe("contacts/finders-keepers/audit.jpg");
    expect(f?.known).toBe(true);
    const text = claimCards(g)[0]?.card.text;
    expect(text).toContain("Frank");
    answer(g, "Have Frank sign");
    expect(g.holdings).toHaveLength(0);
    answer(g, "Have the other one sign");
    expect(reopen(g).holdings).toHaveLength(1);
  },
);
it.each(["force", "agreement"] as const)(
  "opens the chase after eight by %s, stops until the choice and gives only its perk",
  (how) => {
    let g = start();
    around(g, how);
    const before = land(g, port).x;
    g.tick++;
    passClaims(g);
    expect(land(g, port).x).not.toBe(before);
    answer(g, "WHAT'S THAT BEHIND YOU?");
    g = reopen(g);
    expect(claimCards(g)[0]?.button).toBeUndefined();
    answer(g, "Not yet");
    answer(g, "Run");
    answer(g, "Outrun the escort");
    answer(g, "Pull alongside");
    answer(g, "Ram Going Concern");
    const x = land(g, port).x;
    g.tick++;
    passClaims(g);
    expect(land(g, port).x).toBe(x);
    answer(g, "Unattended");
    g = reopen(g);
    expect(g.powers.find((p) => p.id === "salvage")?.seat).toBeNull();
    expect(g.holdings.some((h) => h.island === land(g, port).id)).toBe(true);
    expect(perksOf(g)).toEqual([]);
    answer(g, how === "force" ? "Tell her" : "Say nothing, and keep the Company");
    expect(reopen(g).holdings).toHaveLength(9);
    expect(perksOf(g).map((p) => p.name)).toEqual([
      how === "force" ? "Lost and Found" : "Losers Weepers",
    ]);
    visit(g, "Back in Five");
    expect(talkFor(g, "ashore")?.speech.lines.join(" ")).toContain("horn");
    finishTalk(g, "ashore", null);
    expect(contactOn(g, land(g, "Back in Five").id)?.line).toContain(
      how === "force" ? "business" : "Any news",
    );
  },
);
it("takes off from the flagship, blocks work in flight and returns after scouting", () => {
  const g = start();
  visit(g, "No Parking");
  expect(obey(g, { type: "sea-buy", item: "gyrocopter" })[0]?.type).toBe("claim-log");
  answer(g, "Take off");
  expect(claimCards(g)[0]?.card.speaker?.portrait).toBe("contacts/finders-keepers/gyrocopter.jpg");
  expect(obey(g, { type: "sail", set: 2 })[0]?.type).toBe("refused");
  expect(obey(g, { type: "claim", how: "agreement" })[0]?.type).toBe("refused");
  answer(g, "Fly east");
  const copy = reopen(g);
  expect(copy.seas[sea]?.facts.airX).toBeGreaterThan(g.ship.x);
  answer(copy, "Return to the ship");
  expect(copy.seas[sea]?.facts.airX).toBeUndefined();
});
it("tallies a raid, writes off a jettisoned hold and leaves an empty one alone", () => {
  const g = start();
  passClaims(g);
  g.tick += ticksIn(1);
  passClaims(g);
  expect(claimCards(g)[0]?.card.text).toContain("Hold");
  expect(claimCards(g)[0]?.card.speaker?.portrait).toBe("contacts/finders-keepers/raiders.jpg");
  answer(g, "Throw the cargo overboard");
  expect(reopen(g).ship.hold.oil).toBe(0);
  expect(claimCards(g).some((c) => c.card.text.includes("Hold"))).toBe(false);
});

it("defeats a power with overseas domains and calls its fleets home", () => {
  const g = start();
  const tools = seaTools();
  expect(tools.defeat(g, "salvage")).toContainEqual({ type: "fell", power: "salvage" });
  expect(g.domains.some((d) => d.by === "salvage")).toBe(false);
  expect(g.fleets.some((d) => d.by === "salvage")).toBe(false);
  expect(reopen(g).powers.find((p) => p.id === "salvage")?.seat).toBeNull();
});
it("returns receipts at once and recovers a share of a later loss after several days", () => {
  const g = start();
  passClaims(g);
  g.tick += ticksIn(1);
  passClaims(g);
  const oil = g.ship.hold.oil;
  answer(g, "Let them board");
  const taken = oil - g.ship.hold.oil;
  expect(taken).toBeGreaterThan(0);
  around(g);
  answer(g, "Run");
  answer(g, "Outrun the escort");
  answer(g, "Pull alongside");
  answer(g, "Ram Going Concern");
  answer(g, "Unattended");
  const stored = g.stores.oil;
  answer(g, "Tell her");
  expect(g.stores.oil).toBe(stored + taken);
  loseShip(g, "sunk");
  const before = g.stores.oil;
  g.tick += ticksIn(4);
  passClaims(g);
  expect(g.stores.oil).toBeGreaterThan(before);
});
it("leaves claims attended and keeps the flagship's other business off the flight card", () => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "sea-buy", item: "gyrocopter" });
  answer(g, "Take off");
  expect(claimCards(g)).toHaveLength(1);
  answer(g, "Return to the ship");
  around(g);
  expect(passRaids(g, 100000)).toEqual([]);
});

it("survives a speech save before charging and carries a stopped port through a save", () => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "conversation", scene: "ashore" });
  obey(g, { type: "conversation", scene: "next" });
  expect(reopen(g).memory.active?.turn).toBe(1);
});
it("loses the chase, keeps the sunk barge and jams the engines on the next try", () => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "sea-buy", item: "gyrocopter" });
  around(g);
  answer(g, "Run");
  for (let i = 0; i < 3; i++) answer(g, "Fire a broadside");
  answer(g, "Let them board");
  const copy = reopen(g);
  expect(copy.seas[sea]?.facts.sunk).toBe(1);
  answer(copy, "Run");
  answer(copy, "Outrun the escort");
  answer(copy, "Pull alongside");
  const hull = copy.ship.hull;
  answer(copy, "Jam the engines by gyrocopter");
  expect(copy.ship.hull).toBe(hull);
  answer(reopen(copy), "Unattended");
});
it.each([1, 2, 3])(
  "flies above all but heavy storms, sheltering through strength %i",
  (strength) => {
    const g = start();
    visit(g, "No Parking");
    obey(g, { type: "sea-buy", item: "gyrocopter" });
    g.sky.systems.push({
      x: g.ship.x,
      y: g.ship.y,
      kind: "storm",
      id: g.sky.next++,
      since: 0,
      until: g.tick + ticksIn(1),
      strength,
      reach: 1200,
      ridden: 0,
      told: true,
    });
    answer(g, "Take off");
    const f = g.seas[sea]?.facts;
    expect(g.ship.hold.oil).toBe(0);
    if (strength < 3) {
      expect(f?.shelter).toBeUndefined();
      answer(g, "Return to the ship");
      return;
    }
    expect(f?.shelter).toBe(land(g, "No Parking").id);
    const copy = reopen(g);
    answer(copy, "Stretch your legs");
    visit(copy, "Going Going");
    expect(obey(copy, { type: "sea-buy", item: "gyrocopter" })[0]?.type).toBe("claim-log");
    clearTheSky(g);
    passClaims(g);
    expect(f?.airX).toBeUndefined();
  },
);
it("cuts a tow before billing and scrapes a dry storm off the sails", () => {
  const g = start();
  passClaims(g);
  g.tick += ticksIn(0.04);
  passClaims(g);
  answer(g, "Cut the line");
  expect(g.seas[sea]?.facts.tow).toBeUndefined();
  passClaims(g);
  expect(g.seas[sea]?.facts.tow).toBeUndefined();
  g.sky.systems.push({
    x: g.ship.x,
    y: g.ship.y,
    kind: "storm",
    id: g.sky.next++,
    since: 0,
    until: g.tick + ticksIn(1),
    strength: 1,
    reach: 1200,
    ridden: 0,
    told: true,
  });
  passClaims(g);
  answer(g, "Scrape off the receipts");
  expect(g.seas[sea]?.facts.paper).toBeUndefined();
});
it.each(["Provisional Kettle", "Former Comfort"])(
  "credits an old frozen claim on %s and leaves a port to chase",
  (former) => {
    const g = start();
    beforeFinders(g);
    const id = land(g, former).id;
    takeIsland(g, id, "agreement");
    const read = reopen(g);
    expect(read.claims.problems.some((p) => p.island === id && p.claimed)).toBe(true);
    expect(land(read, port).id).not.toBe(id);
    expect(reopen(read).holdings).toEqual(g.holdings);
  },
);
it("shows no shore or purchase buttons from the seat and forecasts no raid on a claim", () => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "sea-buy", item: "gyrocopter" });
  answer(g, "Take off");
  expect(canLand(g)).toBe(false);
  expect(askAshore(g)).toBe(false);
  expect(offersHere(g)).toEqual([]);
  answer(g, "Return to the ship");
  takeIsland(g, land(g, "No Parking").id, "agreement");
  for (const h of g.holdings) expect(raidChance(g, h)).toBe(0);
});
it("gives the same wrong direction and opposite weather reports from both sides for every layout", () => {
  const seen = new Set();
  for (let i = 0; i < 20 && seen.size < 4; i++) {
    const g = start(String(i));
    visit(g, "Blink");
    const { frank, treasure } = layout(g);
    seen.add([frank, treasure].join());
    for (const left of [false, true]) {
      const copy = reopen(g);
      answer(copy, left ? "Ask the left guard" : "Ask the right guard");
      const choices = claimCards(copy)[0]?.card.choices;
      expect(choices?.[0]?.after).toContain(treasure ? "points right" : "points left");
      expect(choices?.[1]?.after).toContain(frank === left ? "No." : "Pissing down.");
    }
  }
  expect(seen.size).toBe(4);
});
it("takes a cargo loss back to harbour even without a shipwreck", () => {
  const g = start();
  around(g);
  answer(g, "Run");
  answer(g, "Outrun the escort");
  answer(g, "Pull alongside");
  answer(g, "Ram Going Concern");
  answer(g, "Unattended");
  answer(g, "Tell her");
  const stored = g.stores.oil;
  obey(g, { type: "jettison", good: "oil", amount: 20 });
  g.tick += ticksIn(4);
  passClaims(g);
  expect(g.stores.oil).toBeGreaterThan(stored);
  expect(g.stores.oil).toBeLessThan(stored + 20);
});
it("offers Maud's chair to a new captain on the first visit and points out Lot 12 at a bought auction", () => {
  const g = start();
  g.xp = 0;
  visit(g, "No Parking");
  expect(obey(g, { type: "sea-buy", item: "gyrocopter" })[0]?.type).toBe("claim-log");
  visit(g, "Dry");
  answer(g, "Go to the auction");
  visit(g, "Going Going");
  takeIsland(g, land(g, "Going Going").id, "agreement");
  expect(contactOn(g, land(g, "Going Going").id)?.opening).toContain(
    "so he points at whoever has won.",
  );
  answer(g, "Bid for Lot 12");
});
it("shows depreciation, itemizes the raid and fits new spikes at the festival", () => {
  const g = start();
  passClaims(g);
  g.tick = ticksIn(364);
  passClaims(g);
  const tally = () => claimCards(g)[0]?.card.text;
  expect(tally()).toContain("Spikes");
  answer(g, "Board");
  expect(tally()).toContain("Hands: 1");
  expect(tally()).toContain("Shots: 1");
  g.tick = ticksIn(365);
  expect(passClaims(g)).toContainEqual({
    type: "claim-log",
    text: "It's the end of the raiders' financial year. They hold a festival, and fit new spikes.",
  });
  expect(tally()).toContain("Spikes: 100%");
});
function ending(g: Game, found: boolean) {
  around(g);
  for (const choice of [
    "Run",
    "Outrun the escort",
    "Pull alongside",
    "Ram Going Concern",
    "Unattended",
    found ? "Tell her" : "Say nothing, and keep the Company",
  ])
    answer(g, choice);
}
it("lets the new owner claim an empty trader and never its crew", () => {
  const g = start();
  ending(g, false);
  const b = {
    id: g.nextBoat++,
    kind: "trader" as const,
    ship: structuredClone(g.ship),
    coin: 1,
    name: "The Barge",
    mood: "chasing" as const,
    shy: 0,
    bound: { x: g.ship.x, y: g.ship.y, island: g.home },
  };
  g.boats.push(b);
  Object.assign(b.ship, { x: g.ship.x, y: g.ship.y, hands: 1 });
  const label = `Label ${b.name}`;
  expect(claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(label);
  b.ship.hands = 0;
  expect(
    claimCards(g)
      .flatMap((c) => c.card.choices)
      .find((a) => a.says === label)?.after,
  ).toBe(label);
  answer(g, label);
  expect(reopen(g).laidUp.some((l) => l.called === b.name)).toBe(true);
});
it("returns only Lisa's dropped necklace, however often it goes overboard", () => {
  const g = start();
  const lisa = land(g, "Widow's Kettle");
  visit(g, lisa.name);
  answer(g, "Take the necklace");
  visit(g, "Blink");
  obey(g, { type: "anchor", down: false });
  answer(g, "Throw the necklace overboard");
  ending(g, true);
  expect(g.claims.things).toContain("Wet gold necklace");
  answer(g, "Throw the necklace overboard");
  expect(passClaims(g)).toContainEqual({ type: "claim-log", text: "You dropped this." });
  expect(reopen(g).claims.things.filter((t) => t === "Wet gold necklace")).toHaveLength(1);
});

it("keeps the Company's majority and shows the raiders' final balance even on a loss", () => {
  const g = start();
  expect(holdsRegion(g, "salvage", g.region)).toBe(true);
  passClaims(g);
  g.tick += ticksIn(1);
  passClaims(g);
  expect(claimCards(g)[0]?.card.speaker?.name).toBe("Final Demand");
  expect(answer(g, "Throw the cargo overboard")).toContainEqual({
    type: "claim-log",
    text: expect.stringContaining("Balance: -"),
  });
});
it("returns the hermit's stolen provisions, once, with the raiders still screaming", () => {
  const g = start();
  ending(g, true);
  const before = g.stores.provisions;
  for (let i = 0; i < 100; i++) {
    show(g, "hermit");
    if (choose(g, 1).some((e) => e.type === "told" && e.other)) break;
  }
  g.tick += ticksIn(4);
  expect(passClaims(g)).toContainEqual({ type: "claim-log", text: "ITEMIIIIIIIIIZE!" });
  expect(g.stores.provisions).toBe(before + 3);
  passClaims(g);
  expect(g.stores.provisions).toBe(before + 3);
});
it("lets the new owner take only the surplus from an unattended quay, at a price", () => {
  const g = start();
  ending(g, false);
  const port = g.world.ports.find(
    (p) =>
      g.world.regions[regionOf(g, p.island)]?.difficulty &&
      !g.domains.some((d) => d.island === p.island) &&
      !g.holdings.some((h) => h.island === p.island) &&
      p.usual.provisions,
  );
  if (!port) throw Error("quay");
  const quay = g.world.islands.find((i) => i.id === port.island);
  if (!quay) throw Error("port");
  g.region = quay.region;
  visit(g, quay.name);
  const before = port.goodwill;
  port.stock.provisions = port.usual.provisions + 2;
  const label = claimCards(g)
    .flatMap((c) => c.card.choices)
    .find((a) => a.says.startsWith("Label 2 ×"));
  if (!label) throw Error("missing label");
  answer(g, label.says);
  expect(port.stock.provisions).toBe(port.usual.provisions);
  expect(port.goodwill).toBeLessThan(before);
});

it("lends only the fitting on this ship and gives the gauge its own speaker", () => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "sea-buy", item: "gyrocopter" });
  answer(g, "Take off");
  expect(claimCards(g)[0]?.card.speaker?.name).toBe("Gyrocopter");
  answer(g, "Return to the ship");
  g.called = "Spare";
  expect(claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain("Take off");
});

it("takes cargo then a fitting from a laid-up ship at a foreign harbour and always signs for it", () => {
  const g = start();
  ending(g, false);
  const quay = g.world.ports.find(
    (p) =>
      g.world.regions[regionOf(g, p.island)]?.difficulty &&
      !g.holdings.some((h) => h.island === p.island),
  );
  if (!quay) throw Error("harbour");
  const ship = structuredClone(g.ship);
  ship.gear = ["guns"];
  for (const k of GOOD_IDS) ship.hold[k] = 0;
  ship.hold.oil = 1;
  g.laidUp.push({ ship, called: "Spare", island: quay.island, ready: g.tick, how: "kept" });
  const bills: string[] = [];
  const oil = g.ship.hold.oil;
  for (let d = 1; d <= 50; d++) {
    g.tick = ticksIn(d);
    for (const e of passClaims(g))
      if (e.type === "claim-log" && e.text.includes("Spare")) bills.push(e.text);
  }
  expect(bills).toHaveLength(2);
  expect(bills[0]).toContain("1 ×");
  expect(ship.hold.oil).toBe(0);
  expect(ship.gear).toHaveLength(0);
  expect(g.ship.hold.oil).toBe(oil);
});
it("lets the escort write off an empty hold without a boarding or a shot", () => {
  const g = start();
  around(g);
  for (const k of GOOD_IDS) g.ship.hold[k] = 0;
  answer(g, "Run");
  expect(claimCards(g)[0]?.card.choices.map((a) => a.says)).toEqual(["Pull alongside"]);
});
it("refuses a saved flight over the edge", () => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "sea-buy", item: "gyrocopter" });
  answer(g, "Take off");
  const f = g.seas[sea]?.facts;
  if (!f) throw Error(sea);
  f.airX = 100000;
  expect(() => reopen(g)).toThrow();
});

it("can reopen a battle begun while the gyrocopter is up", () => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "sea-buy", item: "gyrocopter" });
  g.ship.x += 650;
  answer(g, "Take off");
  confront(g, addBoat(g, { x: g.ship.x + 90, anchored: false }));
  const hailed = reopen(g);
  obey(hailed, { type: "attack" });
  expect(hailed.battle).toBeTruthy();
  expect(reopen(hailed).battle).toBeTruthy();
  expect(hailed.seas[sea]?.facts.airX).toBeUndefined();
  // A save made before the fix still has the flight in progress.
  const old = hailed.seas[sea];
  if (!old) throw Error(sea);
  Object.assign(old.facts, g.seas[sea]?.facts);
  const loaded = reopen(hailed);
  expect(loaded.battle).toBeTruthy();
  expect(loaded.seas[sea]?.facts.airX).toBeUndefined();
});
it("stops at the sea boundary and leaves the cargo with the escort captain", () => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "sea-buy", item: "gyrocopter" });
  command(g);
  const oil = g.ship.hold.oil;
  expect(oil).toBeGreaterThan(0);
  while (regionAt(g.world, { x: g.ship.x + terms.leg, y: g.ship.y }).id === g.region)
    g.ship.x += terms.leg;
  answer(g, "Take off");
  expect(g.ship.hold.oil).toBe(oil);
  const choices = claimCards(g).flatMap((c) => c.card.choices.map((a) => a.says));
  expect(choices).toContain("Fly west");
  expect(choices).not.toContain("Fly east");
});
it("lowers black sails when firing at the Company", () => {
  const g = start();
  g.region = land(g, "Crape").region;
  visit(g, "Crape");
  obey(g, { type: "sea-buy", item: "black-sails" });
  expect(g.seas["Not Amused"]?.facts.raised).toBe(g.called);
  g.region = land(g, port).region;
  visit(g, "Hold This");
  finishTalk(g, "ashore", null);
  obey(g, { type: "anchor", down: false });
  passClaims(g);
  g.tick += ticksIn(1);
  passClaims(g);
  answer(g, "Fire a broadside");
  expect(g.seas["Not Amused"]?.facts.raised).toBeUndefined();
});
it("returns a share of the oil stolen by Tena's horses", () => {
  const g = start();
  ending(g, true);
  g.region = land(g, "Ordan").region;
  visit(g, "Ordan");
  obey(g, { type: "anchor", down: false });
  for (const k of GOOD_IDS) g.ship.hold[k] = 0;
  g.ship.hold.oil = 20;
  const before = g.stores.oil;
  for (let i = 1; i <= 5; i++) {
    g.tick = i * ticksIn(T.raidDays);
    passClaims(g);
  }
  expect(g.ship.hold.oil).toBe(15);
  g.tick += ticksIn(4);
  passClaims(g);
  expect(g.stores.oil).toBeGreaterThan(before);
});
it("keeps the invitation without claiming eight islands after abandoning Dry", () => {
  const g = start();
  around(g);
  obey(g, { type: "abandon", island: land(g, "Dry").id });
  expect(g.holdings.filter((h) => g.region === regionOf(g, h.island))).toHaveLength(7);
  const chase = claimCards(reopen(g)).find((c) => c.step === "conflict");
  expect(chase?.card.text).toContain("You have been declared abandoned.");
  expect(chase?.card.text).not.toContain("You have eight islands");
});

it("spots the night round from Maud's gyrocopter only while it is in sight", () => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "sea-buy", item: "gyrocopter" });
  const h = reopen(g);
  h.region = land(h, "Welcome").region;
  visit(h, "Welcome");
  h.tick = ticksIn(0.95);
  answer(h, "Take off");
  expect(claimCards(h)[0]?.card.text).toContain("The night round");
  for (let i = 0; i < 4; i++) answer(h, "Fly west");
  expect(claimCards(h)[0]?.card.text).not.toContain("The night round");
});

it.each(["blockade", "deep"])("keeps the gyrocopter outside the %s line", (line) => {
  const g = start();
  visit(g, "No Parking");
  obey(g, { type: "sea-buy", item: "gyrocopter" });
  const h = reopen(g);
  h.inner.open = [];
  const side = required(h.world.regions.find((r) => r.ring === "inner" && r.x > 0));
  let x = DEEP.line;
  const y = line === "deep" ? 0 : side.y;
  if (line === "blockade") {
    x = side.x;
    while (regionAt(h.world, { x, y }).ring !== "deep") x += terms.leg / 4;
    expect(barred(h, h.ship, { x, y }, { x: x - terms.leg, y })).toBe(true);
  }
  Object.assign(h.ship, { x: x + 1, y, anchored: false });
  h.region = regionAt(h.world, h.ship).id;
  answer(h, "Take off");
  const moves = claimCards(h)[0]?.card.choices.map((a) => a.says);
  expect(moves).toContain("Fly east");
  expect(moves).not.toContain("Fly west");
  expect(h.inner.open).toEqual([]);
  if (line === "deep") {
    const island = required(h.world.islands.find((i) => i.region === h.region));
    Object.assign(island, { x: x - 1, y });
    expect(shelter(h, h.ship)?.id).not.toBe(island.id);
  }
});

it("shows the label on Going Concern, then the reunion or the books", () => {
  const g = start();
  around(g);
  g.claims.things.push("Back in five minutes.");
  for (const action of ["Run", "Outrun the escort", "Pull alongside", "Ram Going Concern"])
    answer(g, action);
  const picture = (name: string) => ({
    path: `outcomes/finders-keepers/${name}.jpg`,
    description: expect.stringMatching(/\S/),
  });
  const conflict = () => required(claimCards(g).find((c) => c.step === "conflict")).card;
  expect(conflict().choices[0]).toMatchObject({ says: "Unattended", picture: picture("label") });
  answer(g, "Unattended");
  const labelled = conflict();
  expect(labelled.speaker).toMatchObject({
    name: "The Receiver",
    portrait: picture("label").path,
    description: picture("label").description,
  });
  for (const [says, scene] of [
    ["Tell her", "bun"],
    ["Tell her and hand her the note", "bun"],
    ["Say nothing, and keep the Company", "books"],
  ] as const) {
    expect(labelled.choices.find((a) => a.says === says)).toMatchObject({
      after: expect.stringMatching(/\S/),
      picture: picture(scene),
    });
  }
});

it("carries Moll's note to the Receiver without replacing the mitten", () => {
  const g = start();
  g.region = land(g, "Tideline").region;
  visit(g, "Tideline");
  expect(talkFor(g, "inspect")?.speech).toMatchObject({ label: "Take the note" });
  expect(talkFor(g, "inspect")?.speech.lines.join(" ")).toContain("sixty-one");
  finishTalk(g, "inspect", null);
  expect(talkFor(g, "inspect")).toBeUndefined();
  const h = reopen(g);
  h.region = land(h, port).region;
  visit(h, "Blink");
  around(h);
  answer(h, "Run");
  answer(h, "Outrun the escort");
  answer(h, "Pull alongside");
  answer(h, "Ram Going Concern");
  answer(h, "Unattended");
  expect(h.claims.things).toContain("Back in five minutes.");
  const later = reopen(h);
  answer(later, "Tell her");
  const delivered = reopen(later);
  visit(delivered, port);
  answer(delivered, "Hand her the note");
  expect(reopen(delivered).claims.things).not.toContain("Back in five minutes.");
  const quiet = reopen(h);
  answer(quiet, "Say nothing, and keep the Company");
  visit(quiet, port);
  expect(claimCards(quiet).flatMap((c) => c.card.choices.map((a) => a.says))).not.toContain(
    "Hand her the note",
  );
  answer(h, "Tell her and hand her the note");
  const v = reopen(h);
  expect(v.claims.things).not.toContain("Back in five minutes.");
  expect(v.claims.things).toContain("TIE");
  expect(v.seas[sea]?.facts.end).toBe("found");
});
