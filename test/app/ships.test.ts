import { describe, expect, it } from "vitest";
import { areUnpaid, crewReport } from "../../src/app/crew";
import { noteFor } from "../../src/app/pages";
import { officialName } from "../../src/app/places";
import {
  changing,
  compare,
  crewStanding,
  fittable,
  fittingDoes,
  fleetHere,
  fleetOf,
  haveWords,
  ownFigures,
  sendingOf,
  slotsOf,
  waits,
} from "../../src/app/ships";
import { barTo, barWords } from "../../src/app/trial";
import { ROLE_IDS } from "../../src/content/crew";
import { BARS, CREW_WORDS, WATER, YARD } from "../../src/content/fleet-words";
import { type Gear, GOOD_IDS } from "../../src/content/goods";
import { HULLS, type HullId } from "../../src/content/hulls";
import { QUEUE_BARS } from "../../src/content/levels";
import { STANDINGS } from "../../src/content/standing";
import { NOTICE } from "../../src/content/text";
import { noGoods, weightOf } from "../../src/sim/cargo";
import { type Command, type Game, obey } from "../../src/sim/game";
import { barToQueue } from "../../src/sim/queue";
import { writeSave } from "../../src/sim/save";
import { type Person, ticksIn } from "../../src/sim/state";
import { command } from "../helpers/captains";
import { goAbroad } from "../helpers/deeps";
import { addBoat, joinBattle } from "../helpers/fight";
import { gameAtHome, gameAtYard, layDown, layUp } from "../helpers/fleet";
import { hold } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";

const rich = (game: Game): Game => {
  for (const good of GOOD_IDS) game.stores[good] = 500;
  return game;
};
const ada = (more: Partial<Person> = {}): Person => ({
  name: "Ada Quill",
  role: "bosun",
  trait: "tidy",
  owed: 0,
  ...more,
});

describe("trying an order out", () => {
  it("shows the effect of fittings and names the crossing on refused orders", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "cutter", drive: "steam", gear: ["strakes"] });
    expect(ownFigures(game)).toContainEqual({ name: "Rim crossings", says: "1 to 3" });
    expect(compare(game, { kind: "sloop", gear: [] })).toContainEqual({
      name: "Rim crossings",
      yours: "1 to 3",
      theirs: "1 to 2",
      is: "worse",
    });
    const far = game.world.islands.find((i) => game.world.regions[i.region]?.difficulty === 3);
    if (!far) throw Error("no third crossing");
    hold(game, far.id);
    const captain = command(game, { kind: "cutter", gear: [], drive: "sail" });
    const id = captain.id;
    const ocean = game.world.islands.find((i) => game.world.regions[i.region]?.ring === "deep");
    if (!ocean) throw Error("no deep sea");
    hold(game, ocean.id);
    expect(
      barWords(game, {
        type: "order-captain",
        id,
        order: { kind: "supply", from: game.home, to: ocean.id },
      }),
    ).toBe("The ocean is too deep. Needs a frigate.");
    const needs = "Crossing 3. Needs a brig, or a sloop with an engine or iron strakes.";
    for (const order of [
      { kind: "supply", from: game.home, to: far.id },
      { kind: "patrol", region: far.region },
    ] as const)
      expect(barWords(game, { type: "order-captain", id, order })).toBe(needs);
    expect(barWords(game, { type: "course", id, to: far, speed: 1 })).toBe(needs);
    Object.assign(game.ship, { x: far.x, y: far.y });
    const nation = game.powers[0];
    if (!nation) throw Error("no power");
    nation.terms.kind = "war";
    game.domains = [{ island: far.id, by: nation.id, strength: 5, since: 0 }];
    const raid = { type: "order-captain", id, order: { kind: "raid", on: nation.id } } as const;
    expect(barWords(game, raid)).toBe(needs);
    const escort = { type: "order-captain", id, order: { kind: "escort" } } as const;
    expect(barWords(game, escort)).toBe(needs);
    captain.ship.gear.push("strakes");
    expect(barWords(game, escort)).toBeNull();
    expect(barWords(game, raid)).toBeNull();
  });
  it("says what the simulation would, and changes nothing", () => {
    const game = rich(gameAtHome());
    game.locker = ["storm", "lateen"];
    layUp(game, "cutter", { hands: 1 });
    const orders: Command[] = [
      { type: "build-ship", hull: "sloop" },
      { type: "build-ship", hull: "brig" },
      { type: "take-ship", which: 0 },
      { type: "sell-ship", which: 0 },
      { type: "fit", gear: "storm" },
      { type: "unfit", gear: "storm" },
      { type: "dismiss", role: null },
      { type: "sign-on" },
    ];
    const before = writeSave(game);
    const bars = orders.map((order) => barTo(game, order));
    expect(writeSave(game)).toBe(before);
    expect(bars).toEqual([null, "no-yard", null, "not-now", null, "short", null, "not-in-port"]);
    // And then the order itself is answered in the same way.
    orders.forEach((order, i) => {
      const copy = structuredClone(game);
      const refused = obey(copy, order).find((e) => e.type === "refused");
      expect(refused?.why ?? null).toBe(bars[i]);
    });
  });

  it("fits the words to the order: a yard that is short is not a workshop that is", () => {
    const game = gameAtHome();
    expect(barWords(game, { type: "build-ship", hull: "skiff" })).toBe(BARS["build-ship"].short);
    expect(barWords(game, { type: "craft", recipe: "planks" })).toBe(BARS.craft.short);
    expect(BARS["build-ship"].short).not.toBe(BARS.craft.short);
  });

  it("says that the queue is full, or that it takes more experience, in the same words anywhere", () => {
    const game = rich(gameAtHome());
    game.xp = 0;
    expect(barWords(game, { type: "build-ship", hull: "cutter" })).toBe(QUEUE_BARS.level);
    while (barToQueue(game, game, { recipe: "planks" }) === null)
      game.jobs.push({ recipe: "planks", ticks: 9 });
    expect(barWords(game, { type: "build-ship", hull: "skiff" })).toBe(QUEUE_BARS["queue-full"]);
    expect(barWords(game, { type: "craft", recipe: "planks" })).toBe(QUEUE_BARS["queue-full"]);
  });

  it("says that a beaten ship is too small for everybody with a name, not that hands are short", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "cutter", hands: 8 });
    game.people = ROLE_IDS.slice(0, 6).map((role) => ada({ role }));
    const boat = addBoat(game, "trader", { hands: 1 });
    joinBattle(game, boat, {}, { out: "struck" }, { stage: "spoils" });
    const bar = (choose: "commandeer" | "send") =>
      barWords(game, { type: "spoils", choose, take: {} });
    expect(bar("commandeer")).toContain("hasn't berths for everyone");
    game.ship.hands = 6;
    expect(bar("send")).toContain("can't spare the hands");
    game.people.pop();
    expect(bar("commandeer")).toBeNull();
  });
});

describe("the shipyard", () => {
  it("compares any hull with the ship you have, and says which way is better", () => {
    const game = gameAtHome();
    const rows = Object.fromEntries(
      compare(game, { kind: "leviathan", gear: [] }).map((r) => [r.name, r]),
    );
    expect(rows.Speed).toMatchObject({ yours: "12.6 knots", theirs: "11.0 knots", is: "worse" });
    expect(rows.Carries).toMatchObject({ yours: "40 by weight", is: "better" });
    // More hands needed and more food eaten are no improvement.
    expect(rows["Hands it needs"]).toMatchObject({ yours: "1", theirs: "28", is: "worse" });
    expect(rows["Eats a day, with that many"]?.is).toBe("worse");
    expect(rows["Places for gadgets"]).toMatchObject({ yours: "1", theirs: "3", is: "better" });
    for (const row of compare(game, game.ship)) expect(row.is, row.name).toBeNull();
  });

  it("says in how deep water each can sail, and that deeper is better", () => {
    const water = (has: HullId, other: HullId) => {
      const game = gameAtHome();
      game.ship.kind = has;
      return rowsOf(game, { kind: other, gear: [] })[WATER.name];
    };
    const [shallow, deep, anywhere] = [WATER.says.shallow, WATER.says.deep, WATER.says.ocean];
    expect(water("skiff", "sloop")).toMatchObject({ yours: shallow, theirs: deep, is: "better" });
    expect(water("frigate", "brig")).toMatchObject({ yours: anywhere, theirs: deep, is: "worse" });
    expect(water("skiff", "cutter")).toMatchObject({ theirs: shallow, is: null });
  });

  it("counts whoever is aboard in what a ship would need", () => {
    const game = gameAtHome();
    const least = () => compare(game, { kind: "frigate", gear: [] })[3]?.theirs;
    expect(least()).toBe(`${HULLS.frigate.minHands}`);
    game.people = [ada()];
    expect(least()).toBe("12");
  });

  const rowsOf = (game: Game, ship: Parameters<typeof compare>[1]) =>
    Object.fromEntries(compare(game, ship).map((r) => [r.name, r]));

  it("counts fittings, people and the strange in how a ship turns, carries and eats", () => {
    const game = gameAtHome();
    const plain = rowsOf(game, { kind: "sloop", gear: [] });
    const fitted = rowsOf(game, { kind: "sloop", gear: ["lateen", "pump", "engine"] });
    const both = (name: string) => [plain[name]?.theirs, fitted[name]?.theirs];
    expect(both("Turning")).toEqual(["60° a second", "65° a second"]);
    expect(both("Carries")).toEqual(["95 by weight", "85 by weight"]);
    const eats = "Eats a day, with that many";
    expect(both(eats)).toEqual(["4.2 provisions", "5.5 provisions"]);
    game.people = [ada({ role: "cook" })];
    const fed = rowsOf(game, { kind: "sloop", gear: [] });
    expect(fed[eats]?.theirs).toBe("3.1 provisions");
    // Tidy people make room.
    expect(fed.Carries?.theirs).toBe("100 by weight");
  });

  it("calls nothing better or worse that reads the same", () => {
    const game = gameAtHome();
    game.ship.kind = "leviathan";
    // Slower by a hair: 10.97 knots, next to 11.
    const { Speed } = rowsOf(game, { kind: "leviathan", gear: ["strakes", "strakes", "copper"] });
    expect(Speed).toMatchObject({ yours: "11.0 knots", theirs: "11.0 knots", is: null });
  });

  it("says what that many eat right after how many that is", () => {
    const names = ownFigures(gameAtHome()).map((f) => f.name);
    expect(names.indexOf("Eats a day, with that many")).toBe(names.indexOf("Hands it needs") + 1);
  });

  it("says a full harbour is emptied by selling, not by sailing one away", () => {
    const game = rich(gameAtHome());
    for (const _ of [1, 2, 3, 4]) layUp(game, "skiff");
    const bar = barWords(game, { type: "build-ship", hull: "skiff" });
    expect(bar).toMatch(/^Every berth here is taken\. Sell/);
    expect(bar).not.toMatch(/sail/i);
    // Whichever is sailed away, the one it was changed for is in its place.
    obey(game, { type: "take-ship", which: 0 });
    expect(barTo(game, { type: "build-ship", hull: "skiff" })).toBe("no-room");
  });

  it("lists the ships of this harbour, and those of others with where they are", () => {
    const { game, island } = gameAtYard();
    layUp(game, "brig", { hands: 5, hull: 60 }, { called: "Late Ledger", island: island.id });
    layUp(game, "sloop", {}, { called: "Prudent Offer", how: "coming", ready: ticksIn(2) });
    game.laidUp[0]?.ship.gear.push("guns", "guns", "sails");
    expect(fleetHere(game).map((s) => s.called)).toEqual(["Late Ledger"]);
    const [brig, sloop] = fleetOf(game);
    expect(brig).toMatchObject({
      standing: "Ready to sail",
      aboard: "5 hands",
      fitted: "Deck guns (2) and better sails",
    });
    expect(sloop).toMatchObject({ place: "home", standing: "On its way, there in 2 days" });
  });
});

describe("changing ship", () => {
  it("says that nothing is left behind, when nothing is", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { hands: 5 });
    game.ship.hold.timber = 5;
    layUp(game, "cutter");
    expect(changing(game, 0)).toEqual({
      can: true,
      says: `Everyone and everything comes along. The ${game.called} stays here.`,
    });
  });

  it("says what the crew would count as there, if that isn't what it is", () => {
    const game = gameAtHome();
    layUp(game, "cutter", { xp: 300 });
    layUp(game, "cutter", { xp: 40 });
    game.ship.xp = 850;
    const stays = `The ${game.called} stays here.`;
    expect(changing(game, 0).says).toContain(
      `${stays} Your crew counts as old hands in this one, and as seasoned in that one.`,
    );
    game.ship.xp = 20;
    expect(changing(game, 0).says).toContain("as green in this one, and as seasoned in that one.");
    // Ninety-nine and none are both green.
    expect(changing(game, 1).says).toMatch(/stays here\.( It wants .*)?$/);
  });

  it("has a line on it in the table, for a ship that has been sailed and not for a new hull", () => {
    const game = gameAtHome();
    game.ship.xp = 300;
    const line = (xp?: number) =>
      compare(game, { kind: "cutter", gear: [], ...(xp === undefined ? {} : { xp }) }).find(
        ({ name }) => name === YARD.crew,
      );
    expect(line(0)).toMatchObject({ yours: "Seasoned", theirs: "Green", is: "worse" });
    expect(line(800)).toMatchObject({ yours: "Seasoned", theirs: "Old hands", is: "better" });
    expect(line(799)).toMatchObject({ theirs: "Seasoned", is: null });
    expect(line()).toBeUndefined();
  });

  it("says how many hands and how much cargo stay behind, as many as do", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "cutter", hands: 8 });
    Object.assign(game.ship.hold, { provisions: 10, timber: 25 });
    layUp(game, "skiff", { hands: 1 });
    const before = writeSave(game);
    const { says } = changing(game, 0);
    expect(says).toBe(
      `4 hands and 10 of the cargo by weight would stay here, in the ${game.called}.`,
    );
    expect(writeSave(game)).toBe(before);
    obey(game, { type: "take-ship", which: 0 });
    const old = game.laidUp[0]?.ship;
    expect([old?.hands, weightOf(old?.hold ?? noGoods())]).toEqual([4, 10]);
  });

  it("says when there would be too few hands for it, counting a bosun", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { hands: 3 });
    layUp(game, "cutter");
    expect(changing(game, 0).says).toMatch(
      /stays here\. It wants 4 hands to sail worth a damn, and would have 3\.$/,
    );
    game.people = [ada()];
    expect(changing(game, 0).says).toMatch(/stays here\.$/);
  });

  /** At anchor in a harbour of theirs this far from home, with this ship and another laid up there. */
  const abroad = (over: "deep" | "ocean", has: HullId, other: HullId) => {
    const game = gameAtHome();
    const { id } = goAbroad(game, over);
    hold(game, id, { buildings: ["harbour"] });
    Object.assign(game.ship, { kind: has, hands: HULLS[has].minHands });
    layUp(game, other, {}, { island: id });
    return game;
  };

  it("says first that home would be out of reach, if it isn't now", () => {
    const says = (...at: Parameters<typeof abroad>) => {
      const game = abroad(...at);
      const { can, says } = changing(game, 0);
      expect(can).toBe(true);
      // What stays behind comes after it.
      if (at[0] === "deep")
        expect(says).toMatch(/^She is one step short\. She will be battered\. .*\bhere\b/);
      else expect(says).toMatch(/^It can't cross [^.]*\. .*\bhere\b/);
      return [says.split(".")[0], officialName(game, game.home)];
    };
    const [cutter] = says("deep", "sloop", "cutter");
    expect(cutter).toBe("She is one step short");
    const [sloop, port] = says("ocean", "frigate", "sloop");
    expect(sloop).toBe(`It can't cross the ocean to ${port}`);
    expect(says("ocean", "frigate", "skiff")[0]).toBe(`It can't cross the deep water to ${port}`);
  });

  it("says nothing of home when it stays in reach, or is out of it already", () => {
    for (const [over, has, other] of [
      ["deep", "sloop", "brig"],
      ["deep", "frigate", "sloop"],
      ["deep", "cutter", "skiff"],
      ["ocean", "sloop", "skiff"],
      ["ocean", "sloop", "frigate"],
    ] as const)
      expect(changing(abroad(over, has, other), 0).says, has + other).not.toContain("can't cross");
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "sloop", hands: 6 });
    layUp(game, "skiff");
    expect(changing(game, 0).says).not.toContain("can't cross");
  });

  it("says why not", () => {
    const game = gameAtHome();
    layUp(game, "cutter", {}, { how: "coming", ready: ticksIn(1) });
    expect(changing(game, 0)).toEqual({ can: false, says: BARS["take-ship"]["not-now"] });
  });
});

describe("fitting out", () => {
  it("counts each thing in the locker once, however many of it there are", () => {
    const game = gameAtHome();
    game.locker = ["storm", "storm"];
    expect(fittable(game)).toBe(1);
  });

  it("says how many bunks there are in some bunks", () => {
    expect(fittingDoes("bunks", "brig").gains).toContain("has room for 8 more hands");
    expect(fittingDoes("bunks", "skiff").gains).toContain("has room for one more hand");
  });

  it("counts the places of each kind, and keeps to one order whatever is fitted", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "frigate", gear: ["guns", "guns", "sails"] });
    game.locker = ["guns", "storm"];
    const [arms, sails] = slotsOf(game);
    expect(arms).toMatchObject({ filled: "2 of 4 filled", free: 2 });
    expect(arms?.items).toEqual([{ id: "guns", aboard: 2, locker: 1 }]);
    const order = sails?.items.map((i) => i.id);
    expect(order).toEqual(["sails", "storm"]);
    obey(game, { type: "fit", gear: "storm" });
    expect(slotsOf(game)[1]?.items.map((i) => i.id)).toEqual(order);
    obey(game, { type: "unfit", gear: "sails" });
    expect(slotsOf(game)[1]?.items.map((i) => i.id)).toEqual(order);
    expect(haveWords(game, "guns")).toBe("2 aboard, in the locker");
  });

  it("warns that something about to be made will only wait in the locker", () => {
    const game = gameAtHome();
    expect(waits(game, "guns" as Gear)).toContain("too small");
    expect(waits(game, "sails")).toBeNull();
    game.ship.gear = ["sails"];
    expect(waits(game, "sails")).toContain("Will wait in the locker.");
  });
});

describe("the crew", () => {
  it("says who is aboard, what they come to a day, and what is owed", () => {
    const { game, port } = gameInPort();
    game.ship.hands = 4;
    game.people = [ada({ owed: 6.5 }), ada({ role: "cook", name: "Bo Tern", trait: "cheap" })];
    port.berth = { person: ada({ role: "pilot", name: "Cy Loom" }), until: ticksIn(5) };
    const { wages, people, seeking, least } = crewReport(game);
    expect(wages).toBeCloseTo(3 + 2 * 0.6);
    expect(least).toBe(1);
    expect(people[0]).toMatchObject({ wage: "3 coin a day", owed: "Owed 6.5 coin" });
    expect(people[0]?.late).toMatch(/^2\.2 days behind/);
    expect(people[1]).toMatchObject({ owed: "Paid up", late: null });
    expect(seeking?.fee).toBe("32 coin now, then 4 coin a day");
    expect(areUnpaid(game)).toBe(true);
  });

  it("says what they eat, with whoever cooks counted", () => {
    const { game } = gameInPort();
    game.ship.hands = 4;
    const plain = crewReport(game).eats;
    game.people = [ada({ role: "cook" })];
    expect(crewReport(game).eats).toBeCloseTo(plain * 0.75);
  });

  it("promises somebody else only where there may be somebody", () => {
    const { game, port } = gameInPort();
    port.berth = { person: null, until: ticksIn(5) };
    expect(crewReport(game).nobody).toBe(CREW_WORDS.nobody);
    expect(CREW_WORDS.nobody).not.toMatch(/will|days/);
    game.people = ROLE_IDS.map((role) => ada({ role }));
    expect(crewReport(game).nobody).toBe(CREW_WORDS.allFound);
    game.people.pop();
    expect(crewReport(game).nobody).toBe(CREW_WORDS.nobody);
    expect(crewReport(gameAtHome()).nobody).toBe(CREW_WORDS.notHere);
  });
});

describe("a look along the tabs", () => {
  it("says what is worth doing", () => {
    const game = gameAtHome();
    const look = () => [noteFor(game, "ship"), noteFor(game, "crew"), noteFor(game, "workshop")];
    expect(look()).toEqual(["sound", "3 hands", "idle"]);
    game.locker = ["storm"];
    rich(game);
    expect(look()).toEqual(["1 to fit", "3 hands", "idle"]);
    layDown(game, "sloop", 3);
    game.ship.hull = 50;
    game.people = [ada({ owed: 30 })];
    expect(look()).toEqual(["wants mending", "owed pay", "ready in 3 days"]);
    // A ship that is ready is on the ship's page, once the one you have is sound.
    layUp(game, "cutter");
    game.ship.kind = "brig";
    game.ship.hull = 100;
    game.people = [];
    expect(look().slice(0, 2)).toEqual(["a ship waits", "short of hands"]);
  });

  it("counts the ships that wait in this harbour only, and not those on their way", () => {
    const game = gameAtHome();
    layUp(game, "brig", {}, { how: "coming", ready: game.tick + ticksIn(4) });
    expect(noteFor(game, "ship")).toBe("sound");
    layUp(game, "sloop");
    layUp(game, "cutter");
    expect(noteFor(game, "ship")).toBe("2 ships wait");
    // And looking doesn't put the list in another order: ships go by their places in it.
    expect(game.laidUp.map((l) => l.ship.kind)).toEqual(["brig", "sloop", "cutter"]);
    const { game: away } = gameAtYard();
    layUp(away, "brig");
    expect(noteFor(away, "ship")).toBe("sound");
  });
});

describe("sending a beaten ship home", () => {
  const beaten = (hands: number) => {
    const game = gameAtHome();
    game.ship.hands = hands;
    const boat = addBoat(game, "trader", { kind: "cutter", hands: 2 });
    const near = { at: { q: 1, r: -1 }, out: "struck" } as const;
    return { game: joinBattle(game, boat, {}, near, { stage: "spoils" }), boat };
  };

  it("promises what the simulation does, without doing it", () => {
    const { game, boat } = beaten(5);
    const before = writeSave(game);
    const sending = sendingOf(game, boat.id);
    expect(sending).toMatchObject({ why: null, hands: 2, left: 3, place: "your home port" });
    expect(writeSave(game)).toBe(before);
  });

  it("says why not", () => {
    const { game, boat } = beaten(1);
    expect(sendingOf(game, boat.id)).toEqual({ why: "no-hands" });
    const full = beaten(5);
    for (const _ of [1, 2, 3, 4]) layUp(full.game, "skiff");
    expect(sendingOf(full.game, full.boat.id)).toEqual({ why: "no-room" });
  });
});

describe("how good a crew is at it", () => {
  it("is said of a ship that is laid up, with the rest of its state", () => {
    const game = gameAtHome();
    layUp(game, "cutter", { xp: 300 });
    layUp(game, "sloop");
    expect(fleetOf(game).map((s) => s.condition)).toEqual([
      expect.stringMatching(/^Hull: .* Crew: seasoned\.$/),
      expect.stringMatching(/^Hull: .* Crew: green\.$/),
    ]);
  });

  it("has everything it does for the ship in words, and never says it is there before it is", () => {
    const { name, does, next } = crewStanding({ xp: 299.9 });
    expect([name, next]).toEqual(["Able", "99% of the way to seasoned"]);
    const effects = Object.keys(STANDINGS[1]?.effects ?? {});
    expect(does.split(/, | and /)).toHaveLength(effects.length);
  });
});

it("describes depth away from the rim", () => {
  expect(WATER.name).toBe("Away from the rim");
});

it("describes a loss in rough or deep water without assuming a crossing", () => {
  expect(NOTICE.deep.foundered("Arcadia")).toContain(
    "The ship came apart in water it couldn't handle.",
  );
});
