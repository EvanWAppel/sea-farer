import { describe, expect, it } from "vitest";
import { FITTING_IDS, FITTINGS, type Fitting, GADGETS } from "../../src/content/fittings";
import {
  type Gear,
  GOOD_IDS,
  GOODS,
  type Good,
  type Goods,
  RECIPE_IDS,
  RECIPES,
  type Recipe,
} from "../../src/content/goods";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { FLEET, LANDING } from "../../src/content/tuning";
import { noGoods, weightOf } from "../../src/sim/cargo";
import { xpFor } from "../../src/sim/experience";
import { findFault } from "../../src/sim/faults";
import { barToFit, mostHands, roomIn } from "../../src/sim/fittings";
import { offerFor, sendHome } from "../../src/sim/fleet";
import { type Command, type Game, type GameEvent, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { loseShip } from "../../src/sim/loss";
import { passHoldings } from "../../src/sim/stability";
import { type Person, type Refusal, ticksIn } from "../../src/sim/state";
import { coastRadius, type Island, islandById } from "../../src/sim/world";
import { addBoat } from "../helpers/fight";
import { gameAtHome, gameAtYard, layDown, layUp } from "../helpers/fleet";
import { anchorBy, ofType, run } from "../helpers/game";
import { emptyIslands, hold } from "../helpers/holdings";
import { finishWork } from "../helpers/queue";

const refusal = (why: Refusal): GameEvent[] => [{ type: "refused", why }];

/** An order that must be refused, and change nothing. */
function expectRefusal(game: Game, order: Command, why: Refusal): void {
  const before = structuredClone(game);
  expect(obey(game, order)).toEqual(refusal(why));
  expect(game).toEqual(before);
}

/** An order that must be carried out without a word. */
const expectDone = (game: Game, order: Command) => expect(obey(game, order)).toEqual([]);

const crew = (...roles: Person["role"][]): Person[] =>
  roles.map((role, i) => ({ name: `Ada ${i}`, role, trait: "hums", owed: 0 }));

const DAY = ticksIn(1);

describe("building a ship", () => {
  const build = (hull: (typeof HULL_IDS)[number]): Command => ({ type: "build-ship", hull });

  it.each(HULL_IDS)(
    "%s: costs its goods, from the stores and the hold, and takes its days",
    (id) => {
      const { game, holding } = gameAtYard();
      const needs = noGoods(HULLS[id].needs);
      for (const good of GOOD_IDS) {
        const stored = Math.floor(needs[good] / 2);
        holding.stores[good] = stored;
        game.ship.hold[good] = needs[good] - stored + 1;
      }
      expectDone(game, build(id));
      expect(holding.stores).toEqual(noGoods());
      expect(Object.values(game.ship.hold)).toEqual(GOOD_IDS.map(() => 1));

      // It is on that island's queue (T-W04), and isn't a ship until the work is done.
      expect(game.laidUp).toEqual([]);
      expect(holding.jobs).toEqual([
        { hull: id, called: expect.any(String), ticks: ticksIn(HULLS[id].days) },
      ]);
      expect(findFault(game)).toBeNull();
      finishWork(game);
      expect(holding.jobs).toEqual([]);
      expect(game.laidUp).toEqual([
        expect.objectContaining({
          island: holding.island,
          how: "kept",
          ship: expect.objectContaining({ kind: id, hull: 100, rig: 100, hands: 0, gear: [] }),
        }),
      ]);
      expect(game.laidUp[0]?.ship.hold).toEqual(noGoods());
      expect(findFault(game)).toBeNull();
    },
  );

  it("is launched when its time is up, once, wherever the player is", () => {
    const game = gameAtHome();
    game.stores = noGoods(HULLS.cutter.needs);
    expectDone(game, build("cutter"));
    const [job] = game.jobs;
    if (!job || !("hull" in job)) throw new Error("nothing was laid down");
    game.ship.x += 3000;
    job.ticks = 20;
    expect(ofType(run(game, 19), "launched")).toEqual([]);
    expect(game.laidUp).toEqual([]);
    const { called } = job;
    expect(ofType(run(game, 30), "launched")).toEqual([
      { type: "launched", called, hull: "cutter", island: game.home },
    ]);
    expect(game.laidUp).toMatchObject([{ called, how: "kept", island: game.home }]);
    expect(game.jobs).toEqual([]);
    expect(ofType(run(game, 60), "launched")).toEqual([]);
  });

  it("can be done at home for the small ones, and needs a yard for the rest", () => {
    for (const id of HULL_IDS) {
      const home = gameAtHome();
      home.stores = noGoods(HULLS[id].needs);
      const { game: away, holding } = gameAtYard(["harbour"]);
      holding.stores = noGoods(HULLS[id].needs);
      for (const game of [home, away])
        if (HULLS[id].home) expectDone(game, build(id));
        else expectRefusal(game, build(id), "no-yard");
    }
    expect(HULL_IDS.filter((id) => !HULLS[id].home)).toEqual(["brig", "frigate", "leviathan"]);
  });

  it("needs a harbour of yours to be at", () => {
    const { game, holding } = gameAtYard(["yard"]);
    holding.stores = noGoods(HULLS.skiff.needs);
    expectRefusal(game, build("skiff"), "not-in-port");
    holding.buildings.push("harbour");
    game.ship.anchored = false;
    expectRefusal(game, build("skiff"), "not-in-port");
  });

  it("needs all of the goods", () => {
    const game = gameAtHome();
    game.stores = noGoods({ ...HULLS.skiff.needs, canvas: HULLS.skiff.needs.canvas - 1 });
    expectRefusal(game, build("skiff"), "short");
  });

  it("waits its turn behind whatever is on the queue there, and is built one at a time", () => {
    const { game, holding } = gameAtYard();
    holding.stores = noGoods({ planks: 99, canvas: 99 });
    layDown(game, "skiff", 1);
    expectDone(game, build("skiff"));
    expectDone(game, build("skiff"));
    const days = ticksIn(HULLS.skiff.days);
    run(game, 30);
    // The one at home is nothing to do with this island's queue.
    expect(holding.jobs.map((job) => job.ticks)).toEqual([days - 30, days]);
    expect(game.jobs.map((job) => job.ticks)).toEqual([DAY - 30]);
  });

  it("isn't built by somebody who hasn't the experience for that hull", () => {
    for (const id of HULL_IDS) {
      const { game, holding } = gameAtYard();
      holding.stores = noGoods(HULLS[id].needs);
      game.xp = xpFor(HULLS[id].level) - 1;
      if (HULLS[id].level > 1) expectRefusal(game, build(id), "level");
      game.xp = xpFor(HULLS[id].level);
      expectDone(game, build(id));
    }
  });

  it.each(["home", "away"] as const)("stops when there is no room left %s", (where) => {
    const { game, holding } = gameAtYard();
    if (where === "home") anchorBy(game, islandById(game.world, game.home));
    const island = where === "home" ? game.home : holding.island;
    game.stores = noGoods({ planks: 99, canvas: 99 });
    holding.stores = noGoods({ planks: 99, canvas: 99 });
    // One due there takes up a place as well, and any number elsewhere take none.
    layUp(game, "skiff", {}, { island, how: "coming", ready: DAY });
    for (let i = 2; i < FLEET[where]; i++) layUp(game, "skiff", {}, { island });
    for (let i = 0; i < 5; i++) layUp(game, "skiff", {}, { island: -1 });
    expectDone(game, build("skiff"));
    for (const ship of game.laidUp) ship.how = "kept";
    expectRefusal(game, build("skiff"), "no-room");
  });

  it("gives each a name none of the others has", () => {
    const game = gameAtHome();
    const names = new Set([game.called]);
    for (let i = 0; i < 60; i++) {
      game.stores = noGoods(HULLS.skiff.needs);
      expectDone(game, build("skiff"));
      finishWork(game);
      const ship = game.laidUp.at(-1);
      Object.assign(ship ?? {}, { island: -1 });
      names.add(ship?.called ?? "");
    }
    expect(names.size).toBe(61);
  });
});

describe("changing ships", () => {
  const take = (which = 0): Command => ({ type: "take-ship", which });

  it("leaves the old one where the other was, with its own fittings and name", () => {
    const game = gameAtHome();
    game.called = "Old Kettle";
    game.ship.gear = ["muskets", "sails"];
    Object.assign(game.ship, { hull: 61, rig: 44 });
    layUp(game, "skiff");
    layUp(game, "cutter", { gear: ["guns"], hull: 80 }, { called: "New Kettle" });
    expectDone(game, take(1));
    expect(game.called).toBe("New Kettle");
    expect(game.ship).toMatchObject({ kind: "cutter", gear: ["guns"], hull: 80, hands: 3 });
    expect(game.laidUp).toHaveLength(2);
    expect(game.laidUp[1]).toMatchObject({
      called: "Old Kettle",
      island: game.home,
      how: "kept",
      ship: { kind: "skiff", gear: ["muskets", "sails"], hull: 61, rig: 44, hands: 0 },
    });
    expect(findFault(game)).toBeNull();
  });

  it("brings the hands there are berths for, with those already aboard, and leaves the rest", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "cutter", hands: 9 });
    layUp(game, "skiff", { hands: 2 });
    expectDone(game, take());
    expect(game.ship.hands).toBe(HULLS.skiff.maxHands);
    expect(game.laidUp[0]?.ship.hands).toBe(11 - HULLS.skiff.maxHands);
    expectDone(game, take());
    expect(game.ship).toMatchObject({ kind: "cutter", hands: 10 });
    expect(game.laidUp[0]?.ship.hands).toBe(1);
  });

  it("needs a berth for everybody with a name, and somebody to sail it", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "cutter", hands: 8 });
    layUp(game, "skiff", { hands: 1 });
    game.people = crew("cook", "gunner", "pilot", "bosun", "surgeon", "forager");
    expectRefusal(game, take(), "no-hands");
    game.people.pop();
    expectDone(game, take());
    expect(game.ship.hands).toBe(5);
    expect(game.people).toHaveLength(5);

    const empty = gameAtHome();
    empty.ship.hands = 0;
    layUp(empty, "brig");
    expectRefusal(empty, take(), "no-hands");
  });

  it("brings the cargo there is room for, food first, on top of what is there", () => {
    const game = gameAtHome();
    game.ship.kind = "brig";
    game.ship.hold = noGoods({ timber: 40, provisions: 25, ore: 5 });
    layUp(game, "skiff", { hold: noGoods({ glow: 5 }) });
    expectDone(game, take());
    expect(game.ship.hold).toEqual(noGoods({ glow: 5, provisions: 25, timber: 14 }));
    expect(game.laidUp[0]?.ship.hold).toEqual(noGoods({ timber: 26, ore: 5 }));
  });

  it("counts the room that fittings, trades and people give or take there", () => {
    const game = gameAtHome();
    game.ship.kind = "brig";
    game.ship.hold.planks = 200;
    game.trades = [{ id: "debt", until: null, to: null }];
    layUp(game, "skiff", { gear: ["hold"] });
    expectDone(game, take());
    expect(game.ship.hold.planks).toBe(40 + 20 + 10);
    expect(game.trades).toHaveLength(1);

    // And never less than nothing, for one that is too full already.
    const full = gameAtHome();
    full.ship.hold.planks = 3;
    layUp(full, "skiff", { hold: noGoods({ planks: 40 }), gear: ["pump"] });
    expectDone(full, take());
    expect(full.ship.hold).toEqual(noGoods({ planks: 40 }));
    expect(full.laidUp[0]?.ship.hold).toEqual(noGoods({ planks: 3 }));
  });

  it.each(HULL_IDS)("puts a %s at anchor there, clear of the coast and still in reach", (kind) => {
    const game = gameAtHome();
    const home = islandById(game.world, game.home);
    for (const angle of [0, 1, 2, 3, 4, 5]) {
      anchorBy(game, home, angle);
      const { x, y } = home;
      // As close in as a skiff can get.
      const near = coastRadius(home, angle) + HULLS.skiff.radius;
      game.ship.x = x + Math.cos(angle) * near;
      game.ship.y = y + Math.sin(angle) * near;
      layUp(game, kind);
      expectDone(game, take());
      const off = dist(game.ship, home) - coastRadius(home, angle);
      expect(Math.atan2(game.ship.y - y, game.ship.x - x)).toBeCloseTo(
        Math.atan2(Math.sin(angle), Math.cos(angle)),
      );
      expect(off).toBeGreaterThan(HULLS[kind].radius);
      expect(off).toBeLessThan(LANDING);
      expect(game.ship).toMatchObject({ anchored: true, speed: 0, sail: 0, aground: null });
      // Setting off is not running aground.
      expect(ofType(run(game, 1, [{ type: "anchor", down: false }]), "aground")).toEqual([]);
      Object.assign(game.ship, { kind: "skiff", anchored: true });
      game.laidUp = [];
    }
  });

  it("stays where it was if that is clear, and stops the work", () => {
    const game = gameAtHome();
    const home = islandById(game.world, game.home);
    game.ship.x = home.x + coastRadius(home, 0) + 150;
    game.ship.y = home.y;
    game.ship.heading = 2;
    game.work = { site: 0, progress: 0.5 };
    const { x, y } = game.ship;
    layUp(game, "brig", { x: 0, y: 0, heading: 1, sail: 2 });
    expectDone(game, take());
    expect(game.ship).toMatchObject({ x, y, heading: 2, sail: 0 });
    expect(game.work).toBeNull();
  });

  it("only takes one that is here, and finished", () => {
    const { game, holding } = gameAtYard();
    layUp(game, "brig");
    layDown(game, "brig", 1, holding.island);
    layUp(game, "brig", {}, { island: holding.island, how: "coming", ready: DAY });
    for (const which of [0, 1, 2, 3, -1]) expectRefusal(game, take(which), "not-now");
    layUp(game, "brig", {}, { island: holding.island });
    game.ship.anchored = false;
    expectRefusal(game, take(2), "not-in-port");
    game.ship.anchored = true;
    expectDone(game, take(2));
  });
});

describe("selling a ship", () => {
  const sell: Command = { type: "sell-ship", which: 0 };

  it("fetches a share of its worth by its condition, and of what its fittings took", () => {
    const game = gameAtHome();
    game.coin = 7;
    const berthed = layUp(game, "brig", { hull: 50, rig: 70, gear: ["sails", "engine"] });
    const { canvas, planks } = RECIPES.sails.needs;
    const fittings = canvas * GOODS.canvas.value + planks * GOODS.planks.value + GADGETS.worth;
    const due = Math.floor(FLEET.sells * (HULLS.brig.worth * 0.6 + fittings));
    expect(offerFor(berthed)).toBe(due);
    expectDone(game, sell);
    expect(game.coin).toBe(7 + due);
    expect(game.laidUp).toEqual([]);
  });

  it("needs it here, finished, and with nothing and nobody in it", () => {
    const { game, holding } = gameAtYard();
    const { island } = holding;
    const berthed = layUp(game, "brig");
    expectRefusal(game, sell, "not-now");
    Object.assign(berthed, { island, how: "building", ready: DAY });
    expectRefusal(game, sell, "not-now");
    berthed.how = "kept";
    berthed.ship.hands = 1;
    expectRefusal(game, sell, "not-now");
    berthed.ship.hands = 0;
    berthed.ship.hold.glow = 1;
    expectRefusal(game, sell, "not-now");
    berthed.ship.hold.glow = 0;
    game.ship.anchored = false;
    expectRefusal(game, sell, "not-in-port");
    game.ship.anchored = true;
    expectDone(game, sell);
  });

  it("never pays for building one to sell, or for anything put in it", () => {
    const worthOf = (needs: Partial<Goods>) =>
      (Object.entries(needs) as [Good, number][]).reduce(
        (sum, [g, n]) => sum + GOODS[g].value * n,
        0,
      );
    const game = gameAtHome();
    for (const id of HULL_IDS)
      expect(offerFor(layUp(game, id))).toBeLessThan(worthOf(HULLS[id].needs) * 0.75);
    for (const id of RECIPE_IDS) {
      const { needs, makes }: Recipe = RECIPES[id];
      if (!("gear" in makes)) continue;
      const more = offerFor(layUp(game, "leviathan", { gear: [makes.gear] }));
      expect(more - offerFor(layUp(game, "leviathan"))).toBeLessThanOrEqual(worthOf(needs) / 2);
    }
  });
});

describe("refitting", () => {
  const mount = (gear: Gear): Command => ({ type: "fit", gear });
  const stow = (gear: Gear): Command => ({ type: "unfit", gear });

  it("moves a fitting between the locker and the ship, one at a time", () => {
    const { game } = gameAtYard(["harbour"]);
    game.ship.kind = "frigate";
    game.locker = ["hold", "guns", "guns"];
    expectDone(game, mount("guns"));
    expect(game).toMatchObject({ locker: ["hold", "guns"], ship: { gear: ["guns"] } });
    expectDone(game, mount("guns"));
    expectDone(game, stow("guns"));
    expect(game).toMatchObject({ locker: ["hold", "guns"], ship: { gear: ["guns"] } });
  });

  // A part of something else is never fitted to anything.
  const whole = FITTING_IDS.filter((id) => !(FITTINGS[id] as Fitting).part);
  it.each(whole)("%s: on and off again", (id) => {
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "leviathan", hands: 30 });
    game.locker = [id];
    expectDone(game, mount(id));
    expect(game).toMatchObject({ locker: [], ship: { gear: [id] } });
    expectDone(game, stow(id));
    expect(game).toMatchObject({ locker: [id], ship: { gear: [] } });
  });

  it("says why something doesn't fit, or isn't there", () => {
    const game = gameAtHome();
    game.ship.gear = ["muskets"];
    game.locker = ["guns", "muskets", "grapnels"];
    expectRefusal(game, mount("guns"), "too-small");
    expectRefusal(game, mount("muskets"), "fitted");
    expectRefusal(game, mount("grapnels"), "no-slot");
    expectRefusal(game, mount("sails"), "short");
    expectRefusal(game, stow("sails"), "short");
  });

  it("is done in a harbour of yours", () => {
    const { game, holding } = gameAtYard([]);
    game.ship.gear = ["muskets"];
    game.locker = ["sails"];
    expectRefusal(game, mount("sails"), "not-in-port");
    expectRefusal(game, stow("muskets"), "not-in-port");
    holding.buildings.push("harbour");
    expectDone(game, mount("sails"));
    expectDone(game, stow("muskets"));
  });

  it("keeps a hold that is needed for what is in it", () => {
    const game = gameAtHome();
    game.ship.gear = ["hold"];
    game.ship.hold.planks = 41;
    expectRefusal(game, stow("hold"), "too-heavy");
    game.ship.hold.planks = 40;
    expectDone(game, stow("hold"));

    // The pump takes room up, so it is the other way about.
    game.locker = ["pump"];
    expectRefusal(game, mount("pump"), "too-heavy");
    game.ship.hold.planks = 30;
    expectDone(game, mount("pump"));
  });

  it("doesn't mind an overfull hold when the change has nothing to do with it", () => {
    const game = gameAtHome();
    game.ship.gear = ["muskets", "pump"];
    game.ship.hold.planks = 45;
    expectDone(game, stow("muskets"));
    expectDone(game, stow("pump"));
  });

  it("keeps bunks that somebody is asleep in", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { kind: "cutter", gear: ["bunks"], hands: 11 });
    expectRefusal(game, stow("bunks"), "crew-full");
    game.ship.hands = 10;
    expectDone(game, stow("bunks"));
  });
});

describe("sending a prize home", () => {
  /** At sea with a big enough crew, and a beaten brig close by. */
  function withPrize(hands = 12) {
    const { game, holding, island } = gameAtYard(["harbour"]);
    Object.assign(game.ship, { kind: "brig", hands, anchored: false });
    const boat = addBoat(game, "trader", {
      kind: "brig",
      hands: 2,
      hull: 40,
      gear: ["guns", "engine"],
      hold: noGoods({ glow: 9 }),
    });
    return { game, boat, holding, island };
  }
  const PRIZE = Math.ceil(HULLS.brig.minHands * FLEET.prize);

  it("sends it to the nearest harbour of yours, as it is, with half a crew of yours", () => {
    const { game, boat, holding, island } = withPrize();
    game.coin = 3;
    expect(sendHome(game, boat)).toBeNull();
    const away = dist(boat.ship, island) / (HULLS.brig.speed * FLEET.pace);
    const [prize] = game.laidUp;
    expect(prize).toMatchObject({ called: boat.name, island: holding.island, how: "coming" });
    expect(prize?.ship).toMatchObject({
      kind: "brig",
      hands: PRIZE,
      hull: 40,
      gear: ["guns", "engine"],
      hold: noGoods({ glow: 9 }),
      sail: 0,
      anchored: true,
    });
    expect((prize?.ready ?? 0) - game.tick).toBe(Math.round(away * 30));
    expect(game.ship.hands).toBe(12 - PRIZE);
    expect([game.coin, boat.coin]).toEqual([3 + 24, 0]);
    // It is the player's now, and nobody else's.
    expect(game.boats).toEqual([]);
    expect(findFault(game)).toBeNull();
  });

  it("is brought in when it gets there, once", () => {
    const { game, boat, holding } = withPrize();
    sendHome(game, boat);
    const ready = game.laidUp[0]?.ready ?? 0;
    // The harbour is next door, so this is soon.
    game.tick = ready - 20;
    const early = run(game, 15);
    const events = run(game, 30);
    expect(ofType(early, "brought-in")).toEqual([]);
    expect(ofType(events, "brought-in")).toEqual([
      { type: "brought-in", called: boat.name, hull: "brig", island: holding.island },
    ]);
    expect(game.laidUp[0]?.how).toBe("kept");
    expect(ofType(run(game, 30), "brought-in")).toEqual([]);
  });

  it("goes to the next nearest when that is full, and home first when it is a tie", () => {
    const { game, boat, holding } = withPrize();
    const { island } = holding;
    layUp(game, "skiff", {}, { island });
    // One on the queue there has a berth waiting for it.
    layDown(game, "skiff", 1, island);
    expect(sendHome(game, boat)).toBeNull();
    expect(game.laidUp.at(-1)?.island).toBe(game.home);

    const tied = withPrize();
    const [home, other] = [tied.game.home, tied.holding.island].map((i) =>
      islandById(tied.game.world, i),
    );
    Object.assign(tied.boat.ship, { x: 0, y: 0 });
    Object.assign(home ?? {}, { x: 5000, y: 0 });
    Object.assign(other ?? {}, { x: 0, y: 5000 });
    sendHome(tied.game, tied.boat);
    expect(tied.game.laidUp[0]?.island).toBe(tied.game.home);
  });

  it("only goes where there is a harbour, which any port of yours has", () => {
    const { game, boat, holding } = withPrize();
    holding.buildings = ["yard", "storehouse"];
    sendHome(game, boat);
    expect(game.laidUp[0]?.island).toBe(game.home);

    const other = withPrize();
    other.holding.buildings = [];
    const [port] = other.game.world.ports;
    hold(other.game, port?.island ?? -1);
    Object.assign(
      other.boat.ship,
      islandById(other.game.world, port?.island ?? -1) && {
        x: islandById(other.game.world, port?.island ?? -1).x,
        y: islandById(other.game.world, port?.island ?? -1).y,
      },
    );
    sendHome(other.game, other.boat);
    expect(other.game.laidUp[0]?.island).toBe(port?.island);
  });

  it("can't be done with nowhere to put it", () => {
    const { game, boat, holding } = withPrize();
    for (let i = 0; i < FLEET.home; i++) layUp(game, "skiff");
    for (let i = 0; i < FLEET.away; i++) layUp(game, "skiff", {}, { island: holding.island });
    const before = structuredClone(game);
    expect(sendHome(game, boat)).toBe("no-room");
    expect(game).toEqual(before);
  });

  it("leaves at least one hand, and everybody with a name", () => {
    const { game, boat } = withPrize(PRIZE);
    const before = structuredClone(game);
    expect(sendHome(game, boat)).toBe("no-hands");
    expect(game).toEqual(before);

    const named = withPrize(PRIZE + 2);
    named.game.people = crew("cook", "pilot", "gunner");
    expect(sendHome(named.game, named.boat)).toBe("no-hands");
    named.game.people.pop();
    expect(sendHome(named.game, named.boat)).toBeNull();
    expect(named.game.ship.hands).toBe(2);

    const last = withPrize(PRIZE + 1);
    expect(sendHome(last.game, last.boat)).toBeNull();
    expect(last.game.ship.hands).toBe(1);
  });
});

describe("losing the island a ship is kept on", () => {
  function withFleet() {
    const { game, holding } = gameAtYard();
    const { island } = holding;
    layUp(game, "sloop", {}, { called: "Kept", island });
    Object.assign(layDown(game, "brig", 1, island), { called: "Half" });
    layUp(game, "cutter", {}, { called: "Due", island, how: "coming", ready: DAY });
    layUp(game, "skiff", {}, { called: "Home" });
    return { game, holding, island };
  }

  function expectLeft(game: Game, island: number) {
    expect(game.laidUp.map((l) => l.called)).toEqual(["Due", "Home"]);
    const [due] = game.laidUp;
    expect(due).toMatchObject({ island: game.home, how: "coming" });
    const { world, home } = game;
    const way = dist(islandById(world, island), islandById(world, home));
    const seconds = way / (HULLS.cutter.speed * FLEET.pace);
    expect((due?.ready ?? 0) - DAY).toBe(Math.round(seconds * 30));
    expect(findFault(game)).toBeNull();
  }

  it("takes those kept and on the queue there, and turns those on their way for home: abandoned", () => {
    const { game, island } = withFleet();
    expect(ofType(obey(game, { type: "abandon", island }), "holding-lost")).toEqual([
      { type: "holding-lost", island, why: null, ships: ["Kept", "Half"] },
    ]);
    expectLeft(game, island);
  });

  it("does the same in a revolt", () => {
    const { game, holding, island } = withFleet();
    // Hungry, bare and forgotten, and fairly warned.
    game.tick = 20 * DAY;
    Object.assign(holding, { stability: 0, stage: "unrest", garrison: 0, meal: 1 });
    game.ship.anchored = false;
    const events = passHoldings(game, 0.001);
    expect(ofType(events, "holding-lost")).toEqual([
      { type: "holding-lost", island, why: "revolt", ships: ["Kept", "Half"] },
    ]);
    expectLeft(game, island);
  });
});

describe("losing the ship you are in", () => {
  it("leaves the others where they are, one of them at the port you wash up at", () => {
    // At one a skiff could get home from.
    const { game } = gameAtYard();
    const { region } = islandById(game.world, game.home);
    const { id: island } = emptyIslands(game).find(
      (i) => i.region === region && !game.holdings.some((h) => h.island === i.id),
    ) as Island;
    hold(game, island, { buildings: ["harbour", "yard"] });
    anchorBy(game, islandById(game.world, island));
    game.people = crew("cook", "pilot");
    layUp(game, "brig", { gear: ["guns"] }, { called: "Spare", island });
    loseShip(game, "lost-over-rim");
    expect(game.ship).toMatchObject({ kind: "skiff", gear: [], hands: 3 });
    expect(game.people).toEqual([]);
    expect(findFault(game)).toBeNull();
    expectDone(game, { type: "take-ship", which: 0 });
    expect(game).toMatchObject({ called: "Spare", ship: { kind: "brig", hands: 3 } });
  });
});

describe("a laid up ship", () => {
  it("eats nothing, and doesn't wear, even with a hole in it", () => {
    const game = gameAtHome();
    layUp(game, "brig", {
      hands: 9,
      hull: 20,
      rig: 30,
      meal: 0.5,
      hold: noGoods({ provisions: 4 }),
    });
    layUp(game, "brig", { hands: 5, hull: 20 }, { how: "coming", ready: 10 * DAY });
    const before = structuredClone(game.laidUp);
    game.ship.x += 5000;
    run(game, 900);
    expect(game.laidUp).toEqual(before);
  });
});

describe("a finished fitting", () => {
  const FITS = RECIPE_IDS.filter((id) => "gear" in RECIPES[id].makes);

  it.each(FITS)("%s goes to the ship if it fits, and the locker if it doesn't", (id) => {
    const { game, holding } = gameAtYard(["workshop"]);
    const { makes }: Recipe = RECIPES[id];
    if (!("gear" in makes)) throw new Error("not a fitting");
    const collect = (kind: (typeof HULL_IDS)[number], gear: Gear[]) => {
      Object.assign(game.ship, { kind, gear });
      game.locker = [];
      holding.jobs = [{ recipe: id, ticks: 1 }];
      expect(ofType(step(game, []), "job-done")).toEqual([{ type: "job-done", recipe: id }]);
      expect(holding.jobs).toEqual([]);
      return [game.ship.gear, game.locker];
    };
    expect(collect("leviathan", [])).toEqual([[makes.gear], []]);
    const skiff = barToFit({ kind: "skiff", gear: [] }, makes.gear) === null;
    expect(collect("skiff", [])).toEqual(skiff ? [[makes.gear], []] : [[], [makes.gear]]);
    const full = Array.from({ length: 6 }, () => makes.gear);
    const slots = HULLS.leviathan.slots[FITTINGS[makes.gear].slot];
    const { most = 1 } = FITTINGS[makes.gear] as { most?: number };
    const aboard = full.slice(0, Math.min(slots, most));
    expect(collect("leviathan", [...aboard])).toEqual([aboard, [makes.gear]]);
  });
});

it("keeps every ship within its room and berths, whatever is changed about", () => {
  const game = gameAtHome();
  Object.assign(game.ship, { hands: 5 });
  game.ship.hold.planks = 40;
  for (const kind of HULL_IDS) layUp(game, kind, { hands: 1, gear: ["hold"] });
  for (const which of [5, 0, 3, 1, 5, 2, 4, 0, 1]) {
    expectDone(game, { type: "take-ship", which });
    for (const ship of [game.ship, ...game.laidUp.map((l) => l.ship)]) {
      expect(ship.hands).toBeLessThanOrEqual(mostHands(ship));
      expect(weightOf(ship.hold)).toBeLessThanOrEqual(roomIn(ship));
    }
  }
  const all = [game.ship, ...game.laidUp.map((l) => l.ship)];
  expect(all.reduce((sum, s) => sum + s.hands, 0)).toBe(5 + HULL_IDS.length);
  expect(all.reduce((sum, s) => sum + s.hold.planks, 0)).toBe(40);
});
