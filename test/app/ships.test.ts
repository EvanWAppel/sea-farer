import { describe, expect, it } from "vitest";
import { areUnpaid, crewReport } from "../../src/app/crew";
import { noteFor } from "../../src/app/pages";
import {
  buildBar,
  canBuild,
  compare,
  fleetHere,
  fleetOf,
  haveWords,
  sendingOf,
  slotsOf,
  waits,
} from "../../src/app/ships";
import { barTo, barWords } from "../../src/app/trial";
import { BARS, YARD } from "../../src/content/fleet-words";
import { type Gear, GOOD_IDS } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { REFUSED } from "../../src/content/text";
import { type Command, type Game, obey } from "../../src/sim/game";
import { writeSave } from "../../src/sim/save";
import { type Person, ticksIn } from "../../src/sim/state";
import { addBoat, joinBattle } from "../helpers/fight";
import { gameAtHome, gameAtYard, layUp } from "../helpers/fleet";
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

  it("fits the words to the order: a slip that is busy is not a workshop that is", () => {
    const game = rich(gameAtHome());
    layUp(game, "skiff", {}, { how: "building", ready: ticksIn(1) });
    expect(barWords(game, { type: "build-ship", hull: "skiff" })).toBe(BARS["build-ship"].busy);
    game.job = { recipe: "planks", ready: ticksIn(1) };
    expect(barWords(game, { type: "craft", recipe: "planks" })).toBe(REFUSED.busy);
    expect(BARS["build-ship"].busy).not.toBe(REFUSED.busy);
  });
});

describe("the shipyard", () => {
  it("says what is short, down to the last plank", () => {
    const game = gameAtHome();
    Object.assign(game.stores, { planks: 14, canvas: 8, metal: 1 });
    expect(buildBar(game, "cutter")).toBe(YARD.short("2 planks and 2 metal"));
    Object.assign(game.stores, { planks: 16, metal: 3 });
    expect(buildBar(game, "cutter")).toBeNull();
    expect(canBuild(game)).toBe("cutter");
  });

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

  it("counts whoever is aboard in what a ship would need", () => {
    const game = gameAtHome();
    const least = () => compare(game, { kind: "frigate", gear: [] })[3]?.theirs;
    expect(least()).toBe(`${HULLS.frigate.minHands}`);
    game.people = [ada()];
    expect(least()).toBe("12");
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

describe("fitting out", () => {
  it("counts the places of each kind, and keeps to one order whatever is fitted", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "frigate", gear: ["guns", "guns", "sails"] });
    game.locker = ["guns", "storm"];
    const [arms, sails] = slotsOf(game);
    expect(arms).toMatchObject({ filled: "2 of 4 filled", free: 2 });
    expect(arms?.items).toEqual([{ id: "guns", aboard: 2, locker: 1 }]);
    const order = sails?.items.map((i) => i.id);
    obey(game, { type: "fit", gear: "storm" });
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
});

describe("a look along the tabs", () => {
  it("says what is worth doing", () => {
    const game = gameAtHome();
    const look = () => [noteFor(game, "ship"), noteFor(game, "crew"), noteFor(game, "yard")];
    expect(look()).toEqual(["sound", "3 hands", "nothing yet"]);
    game.locker = ["storm"];
    rich(game);
    expect(look()).toEqual(["1 to fit", "3 hands", "could build a sloop"]);
    layUp(game, "sloop", {}, { how: "building", ready: game.tick + ticksIn(3) });
    game.ship.hull = 50;
    game.people = [ada({ owed: 30 })];
    expect(look()).toEqual(["wants mending", "owed pay", "sloop in 3 days"]);
    layUp(game, "cutter");
    game.ship.kind = "brig";
    game.people = [];
    expect(look().slice(1)).toEqual(["short of hands", "a ship waits"]);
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
