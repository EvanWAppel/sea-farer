import { expect, it } from "vitest";
import { contactOn, moodOn, strangerGreeting } from "../../src/app/contact";
import { offersHere } from "../../src/app/empire";
import { PORTS } from "../../src/content/ports";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { embark, type Game, obey, step } from "../../src/sim/game";
import { handlingOf } from "../../src/sim/handling";
import { holdingOn, takeIsland } from "../../src/sim/holdings";
import { invest, passCollectors } from "../../src/sim/industry";
import { loseShip } from "../../src/sim/loss";
import { marketHere, priceOf, termsFor } from "../../src/sim/market";
import { link } from "../../src/sim/network";
import { parseSave, writeSave } from "../../src/sim/save";
import { perksOf } from "../../src/sim/sea-memory";
import { plinth } from "../../src/sim/seas/reasonable";
import { appetiteOf, madeOn } from "../../src/sim/stability";
import { ticksIn } from "../../src/sim/state";
import { anchorBy } from "../helpers/game";
import { shipping } from "../helpers/shipping";

const home = "The Reasonable Sea",
  mine = "Lignite Mountain",
  birch = "Birch Landing",
  tree = "Island of the Old Man",
  monument = "Monument Island",
  widow = "Widow's Kettle";
function start() {
  const g = embark("plinth");
  g.player = "Captain Nell of a Very Long Name";
  return g;
}
function land(g: Game, name: string) {
  const i = g.world.islands.find((i) => i.name === name);
  if (!i) throw Error(name);
  return i;
}
function visit(g: Game, name: string) {
  const i = land(g, name);
  anchorBy(g, i);
  return i.id;
}
const save = (g: Game) => parseSave(writeSave(g));
function answer(g: Game, name: string, choice = 0) {
  const island = land(g, name).id;
  const card = claimCards(g).find((c) => c.island === island);
  if (!card) throw Error(`No card at ${name}`);
  const cmd = { type: "respond", island, step: card.step, choice } as const;
  const events = obey(g, cmd);
  expect(events[0]?.type).not.toBe("refused");
  if (!g.claims.reply) return events;
  expect(save(g).claims.reply).toEqual(g.claims.reply);
  const done = obey(g, cmd);
  expect(done[0]?.type).not.toBe("refused");
  return done;
}
function holdAll(g: Game) {
  for (const i of g.world.islands.filter(
    (i) => i.region === land(g, monument).region && i.id !== g.home,
  )) {
    expect(g.claims.conflicts).toEqual([]);
    takeIsland(g, i.id, "agreement");
  }
  expect(g.claims.conflicts).toEqual([{ island: land(g, monument).id, result: null }]);
}
it("surrenders once for nothing and lets the player solve all seven problems", () => {
  const g = start();
  answer(g, "Arcadia");
  expect(g.holdings).toHaveLength(0);
  expect(claimCards(g)).toHaveLength(0);
  for (const name of ["Sabot", mine]) {
    visit(g, name);
    answer(g, name);
  }
  visit(g, birch);
  answer(g, birch);
  visit(g, mine);
  answer(g, birch);
  visit(g, birch);
  answer(g, birch);
  visit(g, monument);
  answer(g, monument);
  expect(claimCards(g)[0]?.card.text).toContain("Did anything happen?");
  answer(g, monument, 1);
  visit(g, "Lesser Arcadia");
  answer(g, "Lesser Arcadia", 1);
  visit(g, tree);
  answer(g, tree);
  answer(g, tree, 1);
  expect(g.claims.conflicts).toEqual([]);
  visit(g, widow);
  answer(g, widow);
  visit(g, mine);
  g.ship.anchored = false;
  answer(g, widow);
  expect(save(g).holdings).toHaveLength(7);
  expect(g.claims.conflicts).toHaveLength(1);
});
it("keeps Gordon obtainable after taking both islands, without combat or a second claim", () => {
  const g = start();
  const george = visit(g, "Sabot");
  g.ship.gear.push("muskets");
  expect(obey(g, { type: "assault" })).toContainEqual({
    type: "claimed",
    island: george,
    how: "force",
  });
  expect(g.battle).toBeNull();
  expect(contactOn(g, george)).toHaveProperty("hurt");
  takeIsland(g, land(g, mine).id, "outpost");
  visit(g, birch);
  answer(g, birch);
  visit(g, mine);
  const cmd = { type: "respond", island: land(g, birch).id, step: 1, choice: 0 } as const;
  expect(obey(g, cmd)).toMatchObject([{ type: "refused" }]);
  visit(g, "Sabot");
  answer(g, "Sabot");
  loseShip(g, "sunk");
  visit(g, mine);
  answer(g, birch);
  visit(g, birch);
  answer(g, birch);
  expect(save(g).holdings).toHaveLength(3);
});
it.each([0, 1])("keeps the night once, including skip %i, and saves the morning", (choice) => {
  const g = start();
  const island = land(g, mine).id;
  takeIsland(g, island, "outpost");
  expect(link(g, island, g.home)).toEqual([]);
  g.stores.provisions = 1;
  visit(g, monument);
  answer(g, monument, choice);
  expect(g.tick).toBe(ticksIn(1));
  expect(save(g).stores.provisions).toBe(0);
  expect(claimCards(save(g))[0]?.card.text).toBe("Did anything happen?");
  answer(g, monument, choice);
  expect(claimCards(save(g))).toEqual([]);
});
it.each([
  [0, 1],
  [1, 1],
  [1, 0.5],
])("feeds linked islands at the statue, choice %i for %f days", (choice, elapsed) => {
  const { game, a } = shipping();
  expect(link(game, a.island, game.home)).toEqual([]);
  visit(game, monument);
  game.tick = ticksIn(1 - elapsed);
  const { perDay, grows } = appetiteOf(game, a);
  expect(perDay).toBeGreaterThan(grows);
  const before = game.stores.provisions - a.meal;
  answer(game, monument, choice);
  expect(game.tick).toBe(ticksIn(1));
  expect(game.stores.provisions - a.meal).toBeCloseTo(before - elapsed * (perDay - grows));
});
it.each([
  ["Tell it to stop", "evening"],
  ["BIG CUTHBERT", "carved"],
  ["LONG ANDERS", "carved"],
  ["CORNELIUS PENNYFATHER", "carved"],
  ["NOT TELLING", "carved"],
  ["HER HUSBAND", "carved"],
  ["THE OLD MAN", "carved"],
  ["BRIAN", "carved"],
  ["Leave it blank", "blank"],
  ["CARVE MY NAME ON IT", "carved"],
])("shows the result of %s on the reply page", (says, picture) => {
  const g = start();
  if (says === "Tell it to stop") {
    visit(g, tree);
    answer(g, tree);
  } else holdAll(g);
  const card = claimCards(g).find((c) =>
    c.card.choices.some((a) => a.says === says || a.says.startsWith(`${says} (`)),
  );
  if (!card) throw Error(says);
  const choice = card.card.choices.findIndex(
    (a) => a.says === says || a.says.startsWith(`${says} (`),
  );
  const { island, step } = card;
  obey(g, { type: "respond", island, step, choice });
  expect(g.claims.reply).toMatchObject({ island, step, choice });
  const reply = claimCards(g).find((c) => c.island === island && c.step === step);
  expect(reply?.card.choices[choice]).toMatchObject({
    after: expect.any(String),
    picture: { path: `outcomes/reasonable-sea/${picture}.jpg` },
  });
});
it.each([0, 1])("the tree after a purchase, answer %i", (choice) => {
  const g = start();
  const id = visit(g, tree);
  takeIsland(g, id, "agreement");
  const timber = g.world.sites.find((s) => s.island === id && s.kind === "timber");
  if (!timber) throw Error("missing timber");
  const stock = timber.stock;
  expect(stock).toBeGreaterThan(0);
  answer(g, tree);
  answer(g, tree, choice);
  expect(timber.stock).toBe(choice === 0 ? 0 : stock);
  expect(madeOn(g, id).includes("timber")).toBe(choice === 1);
  g.coin = 200;
  expect(invest(g, { good: "timber" })).toEqual([]);
  g.tick += ticksIn(1);
  passCollectors(g);
  expect(holdingOn(save(g), id)?.stores.timber).toBe(1);
});
it("slows the flagship, washes the necklace back in the morning and claims only from afar", () => {
  const g = start();
  visit(g, widow);
  const before = handlingOf(g).speed;
  answer(g, widow);
  expect(handlingOf(save(g)).speed).toBeLessThan(before);
  g.ship.anchored = false;
  answer(g, widow);
  expect(g.holdings).toHaveLength(0);
  expect(handlingOf(g).speed).toBe(before);
  g.tick = ticksIn(1);
  passClaims(g);
  visit(g, widow);
  answer(g, widow);
  visit(g, birch);
  g.ship.anchored = false;
  answer(g, widow);
  expect(save(g).holdings[0]?.island).toBe(land(g, widow).id);
});
it("opens an older voyage with a local holding and Bernard still mid-speech", () => {
  const g = start();
  const id = visit(g, mine);
  takeIsland(g, id, "outpost");
  g.tick = ticksIn(0.9);
  obey(g, { type: "conversation", scene: "intro" });
  const file = JSON.parse(writeSave(g));
  file.version = 31;
  const { seen, pressed, arrived, settled, facts, ...previous } = g.memory;
  expect([seen, pressed, arrived, settled, facts]).toEqual([false, false, false, null, {}]);
  file.game.memory = previous;
  delete file.game.seas;
  file.game.claims.problems = [];
  const copy = parseSave(JSON.stringify(file));
  expect(copy.memory.active?.scene).toBe("intro");
  expect(copy.memory).toEqual(g.memory);
  expect(JSON.parse(writeSave(copy)).game.seas["Ur-Gamesh"]).toEqual(g.memory);
  expect(copy.claims.problems).toContainEqual(
    expect.objectContaining({ island: id, claimed: true }),
  );
  expect(save(copy).memory).toEqual(copy.memory);
});
it("never writes history when previewing a purchase", () => {
  const g = start();
  visit(g, birch);
  const before = writeSave(g);
  offersHere(g);
  expect(writeSave(g)).toBe(before);
});
it("settles for each inscription once, with a permanent price and a short sulk", () => {
  const g = start();
  expect(plinth(g)).not.toContain("FREE FRUNKLE");
  holdAll(g);
  const copy = save(g);
  expect(plinth(copy)).not.toContain("FREE FRUNKLE");
  const choices = claimCards(copy)[0]?.card.choices;
  expect(choices).toHaveLength(9);
  for (const [choice, a] of (choices ?? []).entries()) {
    const test = save(copy);
    answer(test, monument, choice);
    expect(plinth(test)).toContain("FREE FRUNKLE");
    expect(save(test).holdings).toHaveLength(7);
    expect(test.claims.conflicts[0]?.result).toBe(a.as);
    expect(claimCards(test).some((c) => c.step === "conflict")).toBe(false);
    for (const i of test.world.islands.filter((i) => i.region === land(test, monument).region))
      expect(contactOn(test, i.id)).toHaveProperty("line");
  }
  const id = visit(g, birch);
  const market = marketHere(g);
  if (!market) throw Error("port");
  const price = priceOf(market, "ore").buy;
  answer(
    g,
    monument,
    choices?.findIndex((a) => a.says === "LONG ANDERS (Beth)"),
  );
  const other = land(g, mine).id;
  expect(moodOn(g, other)).toBe("wary");
  g.tick += ticksIn(30);
  expect(moodOn(g, other)).not.toBe("wary");
  expect(moodOn(g, id)).toBe("warm");
  expect(priceOf(marketHere(g) ?? market, "ore").buy).toBeLessThan(price);
  expect(save(g).seas[home]).toBeDefined();
});
it("uses the full name on the plinth and abroad and remembers a declined button", () => {
  const g = start();
  holdAll(g);
  const cmd = { type: "conversation", scene: "read", choice: 1 } as const;
  expect(obey(g, { type: "conversation", scene: "read" })).toEqual([]);
  expect(obey(g, cmd)).toEqual([]);
  const active = save(g);
  const index = claimCards(active)[0]?.card.choices.findIndex(
    (c) => c.says === "CARVE MY NAME ON IT",
  );
  expect(index).toBe(8);
  obey(g, { type: "conversation", scene: "close" });
  expect(claimCards(save(g))[0]?.card.choices).toHaveLength(8);
  answer(active, monument, index);
  const again = save(active);
  expect(contactOn(again, land(again, monument).id)?.opening).toContain(again.player);
  expect(contactOn(again, land(again, monument).id)?.opening).toContain("FREE FRUNKLE");
  expect(contactOn(again, land(again, "Gamesh").id)?.opening).toContain(again.player);
});

it("keeps even a leaking boat afloat on the home shelf", () => {
  const g = start();
  visit(g, mine);
  g.ship.anchored = false;
  g.ship.hull = 0.0001;
  step(g, []);
  expect(g.losses).toBe(0);
  expect(g.ship.hull).toBeGreaterThan(0);
});
it("pays presents from an island without a market and rejects contradictory memories", () => {
  const g = start();
  holdAll(g);
  answer(g, monument, 0);
  const before = g.coin;
  g.tick = ticksIn(5);
  passClaims(g);
  expect(g.coin).toBeGreaterThan(before);
  const file = JSON.parse(writeSave(g));
  file.game.seas[home].facts.inscription = "mine";
  expect(() => parseSave(JSON.stringify(file))).toThrow(/damaged/);
});
it("keeps the necklace aboard through an outright purchase", () => {
  const g = start();
  const id = visit(g, widow);
  answer(g, widow);
  takeIsland(g, id, "outpost");
  expect(save(g).claims.things).toContain("gold necklace");
  visit(g, birch);
  g.ship.anchored = false;
  answer(g, widow);
  expect(save(g).holdings).toHaveLength(1);
});

it("respects the test game's head start on errands", () => {
  const g = embark("head start", "sail", true);
  visit(g, birch);
  answer(g, birch);
  visit(g, mine);
  answer(g, birch);
  expect(g.claims.things).toContain("Gordon");
});
it("charges the advertised extra abroad after carving a name", () => {
  const g = start();
  holdAll(g);
  const market = g.world.ports.find(
    (p) => g.world.islands.find((i) => i.id === p.island)?.region !== g.region,
  );
  if (!market) throw Error("missing other market");
  const before = termsFor(g, market);
  answer(g, monument, 8);
  expect(strangerGreeting(g, market.island)).toContain(g.player);
  expect(strangerGreeting(g, g.home)).toBeUndefined();
  expect(termsFor(g, market).cut).toBeGreaterThan(before.cut ?? PORTS.cut);
  expect(perksOf(g).map((p) => p.name)).toEqual(["Household Name"]);
});
