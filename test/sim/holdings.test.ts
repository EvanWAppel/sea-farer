import { describe, expect, it } from "vitest";
import { GOOD_IDS, type Good } from "../../src/content/goods";
import {
  BUILDING_IDS,
  BUILDINGS,
  type BuildingId,
  CLAIM,
  REGION,
  STABILITY,
  SUPPLY,
} from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import { noGoods } from "../../src/sim/cargo";
import { type Command, type Game, type GameEvent, newGame, obey } from "../../src/sim/game";
import {
  askingPrice,
  claimsHere,
  depotHere,
  holdingOn,
  shelve,
  takeIsland,
} from "../../src/sim/holdings";
import { type Holding, ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { anchorBy, anchorHome, gameAt } from "../helpers/game";
import {
  bringAlongside,
  emptyIslands,
  gameAtHolding,
  gameByEmptyIsland,
  hold,
} from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";
import { seasoned } from "../helpers/queue";

const refused = (why: string) => ({ type: "refused", why });
const agree: Command = { type: "claim", how: "agreement" };
const settleIn: Command = { type: "claim", how: "outpost" };
const barTo = (game: Game, how: string) => claimsHere(game).find((c) => c.how === how)?.bar;

/** Do something that should be refused, and change nothing. */
function expectRefusal(game: Game, command: Command, why: string): void {
  const before = structuredClone(game);
  expect(obey(game, command)).toEqual([refused(why)]);
  expect(game).toEqual(before);
}

/** In a port that would come over to you, with exactly the coin for it. */
function welcome(goodwill: number = CLAIM.goodwill) {
  const { game, port } = gameInPort();
  port.goodwill = goodwill;
  game.coin = askingPrice(goodwill);
  return { game, port };
}

/** Beside an empty island, with what an outpost takes aboard. */
function ready() {
  const { game, island } = gameByEmptyIsland();
  Object.assign(game.ship.hold, CLAIM.outpost);
  return { game, island };
}

describe("a depot", () => {
  it("is home, with everything, while the ship is at anchor there", () => {
    const game = newGame("depot");
    const depot = depotHere(game);
    expect(depot).toMatchObject({
      island: game.home,
      holding: null,
      workshop: true,
      harbour: true,
      room: SUPPLY.storehouse,
    });
    expect(depot?.stores).toBe(game.stores);
    game.ship.anchored = false;
    expect(depotHere(game)).toBeNull();
    expect(depotHere(gameAt({ x: 0, y: 3000 }))).toBeNull();
  });

  it("is an island you hold, with only what has been built", () => {
    const { game, island, holding } = gameAtHolding();
    const bare = { island: island.id, workshop: false, harbour: false, room: SUPPLY.room };
    expect(depotHere(game)).toMatchObject(bare);
    expect(depotHere(game)?.stores).toBe(holding.stores);
    holding.buildings = ["fort", "hall"];
    expect(depotHere(game)).toMatchObject(bare);
    holding.buildings = ["workshop"];
    expect(depotHere(game)).toMatchObject({ ...bare, workshop: true });
    holding.buildings = ["harbour"];
    expect(depotHere(game)).toMatchObject({ ...bare, harbour: true });
    holding.buildings = ["storehouse"];
    expect(depotHere(game)).toMatchObject({ ...bare, room: SUPPLY.storehouse });
    game.holdings = [];
    expect(depotHere(game)).toBeNull();
  });

  it("has a harbour if there was a port there already", () => {
    const { game, port } = gameInPort();
    expect(depotHere(game)).toBeNull();
    hold(game, port.island);
    expect(depotHere(game)).toMatchObject({ island: port.island, harbour: true, workshop: false });
  });

  it("is home first with two in reach, then whichever is nearer", () => {
    const game = newGame("channel");
    const [a, b] = emptyIslands(game);
    if (!a || !b) throw new Error("too few islands");
    hold(game, a.id);
    hold(game, b.id);
    anchorHome(game);
    bringAlongside(game, a.id, 10);
    expect(depotHere(game)?.island).toBe(game.home);
    game.ship.x += 5000;
    bringAlongside(game, a.id, 120);
    bringAlongside(game, b.id, 60);
    expect(depotHere(game)?.island).toBe(b.id);
    bringAlongside(game, a.id, 20);
    expect(depotHere(game)?.island).toBe(a.id);
  });

  it("takes only what there is room for, and gives only what there is", () => {
    const { game, holding } = gameAtHolding();
    const depot = depotHere(game);
    if (!depot) throw new Error("no depot");
    expect(shelve(depot, "ore", SUPPLY.room - 2)).toBe(SUPPLY.room - 2);
    expect(shelve(depot, "ore", 5)).toBe(2);
    expect(shelve(depot, "ore", 5)).toBe(0);
    // The room is for each good, not for all of them.
    expect(shelve(depot, "timber", 5)).toBe(5);
    expect(shelve(depot, "timber", -3)).toBe(-3);
    expect(shelve(depot, "timber", -9)).toBe(-2);
    expect(holding.stores).toEqual(noGoods({ ore: SUPPLY.room }));
  });
});

describe("ways to claim an island", () => {
  const ways = (game: Game) => claimsHere(game).map((c) => c.how);

  it("include force alongside an agreement or an outpost", () => {
    expect(ways(gameInPort().game)).toEqual(["agreement", "force"]);
    const { game, island } = gameByEmptyIsland();
    expect(ways(game)).toEqual(["outpost", "force"]);
    game.ship.gear = [];
    expectRefusal(game, { type: "assault" }, "unarmed");
    game.ship.gear = ["muskets"];
    const port = game.world.ports.find(
      (p) => islandById(game.world, p.island).region === island.region,
    );
    if (!port) throw Error("no neighbour");
    port.goodwill = 90;
    expect(obey(game, { type: "assault" })).toContainEqual({
      type: "claimed",
      island: island.id,
      how: "force",
    });
    expect(port.goodwill).toBe(90 + CLAIM.force);
    expect(holdingOn(game, island.id)).toMatchObject({
      garrison: 0,
      stability: STABILITY.start.force,
    });
    expect(game.battle).toBeNull();
  });

  it("are none at sea, under way, at home, at the hub, or where it is yours already", () => {
    expect(ways(gameAt({ x: 0, y: 3000 }))).toEqual([]);
    const { game } = gameInPort();
    game.ship.anchored = false;
    expect(ways(game)).toEqual([]);
    const home = newGame("home");
    expect(ways(home)).toEqual([]);
    const hub = home.world.islands.find((i) => i.region === 0);
    if (!hub) throw new Error("no hub");
    anchorBy(home, hub);
    expect(ways(home)).toEqual([]);
    expect(ways(gameAtHolding().game)).toEqual([]);
    for (const g of [home, gameAtHolding().game]) {
      expectRefusal(g, agree, "not-now");
      expectRefusal(g, settleIn, "not-now");
    }
  });

  it("don't offer the wrong one", () => {
    const port = welcome();
    Object.assign(port.game.ship.hold, CLAIM.outpost);
    expectRefusal(port.game, settleIn, "not-now");
    const empty = ready();
    empty.game.coin = 1000;
    expectRefusal(empty.game, agree, "not-now");
  });

  it("by force need muskets", () => {
    const { game } = gameInPort();
    expect(barTo(game, "force")).toBe("unarmed");
    game.ship.gear = ["muskets"];
    expect(barTo(game, "force")).toBeNull();
  });

  it("with two islands in reach, go to the nearer", () => {
    const { game, island } = ready();
    const other = emptyIslands(game)[1];
    if (!other) throw new Error("too few islands");
    bringAlongside(game, other.id, 100);
    expect(claimsHere(game).map(({ island, how }) => [island, how])).toEqual([
      [island.id, "outpost"],
      [island.id, "force"],
      [other.id, "outpost"],
    ]);
    bringAlongside(game, other.id, 10);
    obey(game, settleIn);
    expect(game.holdings.map((h) => h.island)).toEqual([other.id]);
  });
});

describe("by agreement", () => {
  it("takes goodwill first, then coin, and pays exactly the asking price", () => {
    const { game, port } = welcome();
    port.goodwill = CLAIM.goodwill - 0.1;
    game.coin = 0;
    expect(barTo(game, "agreement")).toBe("goodwill");
    expectRefusal(game, agree, "goodwill");
    port.goodwill = CLAIM.goodwill;
    game.coin = CLAIM.coin - 1;
    expect(barTo(game, "agreement")).toBe("no-coin");
    expectRefusal(game, agree, "no-coin");
    game.coin = CLAIM.coin + 7;
    expect(barTo(game, "agreement")).toBeNull();
    expect(obey(game, agree)).toEqual([{ type: "claimed", island: port.island, how: "agreement" }]);
    expect(game.coin).toBe(7);
    expect(game.ship.hands).toBe(newGame("harbour").ship.hands);
    expect(port.goodwill).toBe(CLAIM.goodwill);
  });

  it("costs less the better they like you, never under a quarter, in whole coins", () => {
    expect(askingPrice(CLAIM.goodwill)).toBe(CLAIM.coin);
    const prices = [60, 65.5, 70, 80, 90, 100].map(askingPrice);
    expect(prices).toEqual(prices.toSorted((a, b) => b - a));
    expect(new Set(prices).size).toBe(prices.length);
    expect(prices.every(Number.isInteger)).toBe(true);
    expect(askingPrice(100)).toBe(Math.ceil(CLAIM.coin / 4));
  });

  it("the port hands over a little of its stock, and keeps the rest", () => {
    const { game, port } = welcome();
    port.stock.ore = 0;
    const { stock, usual } = structuredClone(port);
    obey(game, agree);
    const { stores } = game.holdings[0] ?? { stores: noGoods() };
    expect(stores.provisions).toBeGreaterThan(0);
    expect(stores.ore).toBe(0);
    for (const good of GOOD_IDS) {
      expect(stores[good] + port.stock[good]).toBe(stock[good]);
      expect(stores[good]).toBeLessThanOrEqual(usual[good] / 4);
    }
  });

  it("the market carries on, beside the stores", () => {
    const { game } = welcome();
    obey(game, agree);
    game.ship.hold.timber = 5;
    game.coin = 50;
    expect(obey(game, { type: "sell", good: "timber", amount: 2 })).toMatchObject([
      { type: "sold", amount: 2 },
    ]);
    expect(obey(game, { type: "buy", good: "canvas", amount: 1 })).toMatchObject([
      { type: "bought", amount: 1 },
    ]);
    const had = depotHere(game)?.stores.timber ?? 0;
    expect(obey(game, { type: "store", good: "timber", amount: 3 })).toEqual([]);
    expect(depotHere(game)?.stores.timber).toBe(had + 3);
  });
});

describe("an outpost", () => {
  it("takes goods from the hold and one hand, who stays", () => {
    const { game, island } = ready();
    game.ship.hold.planks += 2;
    game.tick = 900;
    const { hands } = game.ship;
    expect(obey(game, settleIn)).toEqual([{ type: "claimed", island: island.id, how: "outpost" }]);
    expect(game.ship.hold).toEqual(noGoods({ planks: 2 }));
    expect(game.ship.hands).toBe(hands - CLAIM.hands);
    expect(game.holdings).toEqual([
      {
        island: island.id,
        link: null,
        linkedAt: null,
        how: "outpost",
        since: 900,
        stores: noGoods(),
        jobs: [],
        stability: STABILITY.start.outpost,
        stage: "calm",
        warned: 900,
        garrison: CLAIM.hands,
        buildings: [],
        building: null,
        visited: 900,
        meal: 0,
        making: 0,
        saidHungry: false,
        quiet: 0,
        raid: null,
        rested: 900,
      },
    ]);
  });

  it("isn't started without the goods, or with nobody left to sail", () => {
    for (const good of Object.keys(CLAIM.outpost) as Good[]) {
      const { game } = ready();
      game.ship.hold[good]--;
      game.stores[good] = 0;
      expectRefusal(game, settleIn, "short");
    }
    const { game } = ready();
    game.ship.hands = CLAIM.hands;
    expect(barTo(game, "outpost")).toBe("no-hands");
    expectRefusal(game, settleIn, "no-hands");
    game.ship.hands = CLAIM.hands + 1;
    expect(obey(game, settleIn)).toHaveLength(1);
    expect(game.ship.hands).toBe(1);
  });
});

describe("taking an island", () => {
  it("starts it by how it was taken", () => {
    for (const how of ["agreement", "outpost", "force"] as const) {
      const { game, port } = gameInPort();
      takeIsland(game, port.island, how);
      const holding = holdingOn(game, port.island);
      expect(holding?.stability).toBe(STABILITY.start[how]);
      // Not yet a change of stage, so not one to announce later either.
      const { falls } = STABILITY;
      expect(holding?.stage).toBe(
        STABILITY.start[how] >= falls.grumbling
          ? "calm"
          : STABILITY.start[how] >= falls.raids
            ? "grumbling"
            : "raids",
      );
      expect(holding?.garrison).toBe(how === "outpost" ? CLAIM.hands : 0);
    }
  });

  it("by force costs no more goodwill, which went when the port was attacked", () => {
    const { game, port } = gameInPort();
    for (const p of game.world.ports) p.goodwill = 70;
    takeIsland(game, port.island, "force");
    for (const p of game.world.ports) expect(p.goodwill).toBe(70);
  });

  it("can't be done to home, the hub, or an island you hold", () => {
    const { game, island } = gameAtHolding();
    const hub = game.world.islands.find((i) => i.region === 0);
    for (const id of [game.home, hub?.id ?? -1, island.id])
      expect(() => takeIsland(game, id, "force")).toThrow();
  });

  /** Take four islands in a region and let them go again: what was said each time, after the first thing. */
  const takeAndLeave = (game: Game, region: number) => {
    const four = emptyIslands(game)
      .filter((i) => i.region === region)
      .slice(0, 4);
    const say = (events: GameEvent[]) => events.slice(1);
    return {
      won: four.map((i) => say(takeIsland(game, i.id, "force"))),
      lost: four.map((i) => say(obey(game, { type: "abandon", island: i.id }))),
    };
  };

  it("says when it wins a region, once, and letting go says when it loses it", () => {
    const game = seasoned(newGame("borders"));
    const home = islandById(game.world, game.home).region;
    const region = emptyIslands(game).find((i) => i.region !== home)?.region ?? -1;
    const won = [{ type: "region-won", region }];
    const lost = [{ type: "region-lost", region }];
    expect(REGION.hold).toBe(3);
    expect(takeAndLeave(game, region)).toEqual({
      won: [[], [], won, []],
      lost: [[], lost, [], []],
    });
  });

  it("counts home toward its own region", () => {
    const game = seasoned(newGame("borders"));
    const { region } = islandById(game.world, game.home);
    const won = [{ type: "region-won", region }];
    const lost = [{ type: "region-lost", region }];
    expect(takeAndLeave(game, region)).toEqual({
      won: [[], won, [], []],
      lost: [[], [], lost, []],
    });
  });

  it("wins nothing by letting go of an island in unrest, which counted for nothing", () => {
    const game = newGame("borders");
    const { region } = islandById(game.world, game.home);
    const [a, b, c] = emptyIslands(game).filter((i) => i.region === region);
    for (const i of [a, b, c]) takeIsland(game, i?.id ?? -1, "outpost");
    (game.holdings[0] as Holding).stage = "unrest";
    expect(obey(game, { type: "abandon", island: a?.id ?? -1 })).toHaveLength(1);
  });
});

describe("letting an island go", () => {
  it("works from anywhere, and leaves behind what is there", () => {
    const { game, island, holding } = gameAtHolding({ garrison: 2 });
    holding.stores.ore = 9;
    const kept = hold(game, emptyIslands(game).at(-1)?.id ?? -1);
    anchorHome(game);
    const { stores, ship } = structuredClone(game);
    expect(obey(game, { type: "abandon", island: island.id })).toEqual([
      { type: "holding-lost", island: island.id, why: null },
    ]);
    expect(game.holdings).toEqual([kept]);
    expect(game).toMatchObject({ stores, ship });
    expectRefusal(game, { type: "abandon", island: island.id }, "not-yours");
    expectRefusal(game, { type: "abandon", island: game.home }, "not-yours");
  });

  it("a port thinks less of you, so it can't be dropped and won back for its gifts", () => {
    const { game, port } = welcome(100);
    obey(game, agree);
    obey(game, { type: "abandon", island: port.island });
    expect(port.goodwill).toBe(100 + CLAIM.abandoned);
    Object.assign(game, { coin: 1000 });
    port.goodwill = 100;
    game.ship.gear = ["muskets"];
    expect([barTo(game, "agreement"), barTo(game, "force")]).toEqual(["on-guard", "on-guard"]);
    game.tick += ticksIn(CLAIM.wary) - 1;
    expect(barTo(game, "agreement")).toBe("on-guard");
    game.tick++;
    expect([barTo(game, "agreement"), barTo(game, "force")]).toEqual([null, null]);
  });

  it("an outpost can't be dropped and founded again to be rid of its troubles", () => {
    const { game, island } = gameAtHolding({ stability: 2, stage: "unrest" });
    game.ship.hold = noGoods(CLAIM.outpost);
    game.ship.hands = 3;
    obey(game, { type: "abandon", island: island.id });
    expectRefusal(game, { type: "claim", how: "outpost" }, "on-guard");
    game.tick += ticksIn(CLAIM.wary);
    expect(obey(game, { type: "claim", how: "outpost" })).toMatchObject([{ type: "claimed" }]);
  });

  it("each island keeps its own count, and old ones are forgotten", () => {
    const { game } = gameAtHolding();
    const [a, b, c] = emptyIslands(game)
      .slice(-4)
      .map((i) => i.id);
    for (const id of [a, b, c]) if (!holdingOn(game, id ?? -1)) hold(game, id ?? -1);
    obey(game, { type: "abandon", island: a ?? -1 });
    game.tick += ticksIn(1);
    obey(game, { type: "abandon", island: b ?? -1 });
    expect(game.wary.map((w) => w.island)).toEqual([a, b]);
    game.tick += ticksIn(CLAIM.wary - 1);
    obey(game, { type: "abandon", island: c ?? -1 });
    expect(game.wary.map((w) => w.island)).toEqual([b, c]);
  });
});

describe("hands ashore", () => {
  const station = (hands: number): Command => ({ type: "station", hands });

  it("go to the garrison and come back", () => {
    const { game, holding } = gameAtHolding();
    game.ship.hands = 4;
    expect(obey(game, station(3))).toEqual([]);
    expect([game.ship.hands, holding.garrison]).toEqual([1, 4]);
    expect(obey(game, station(-4))).toEqual([]);
    expect([game.ship.hands, holding.garrison]).toEqual([5, 0]);
  });

  it("leave somebody aboard, fit aboard, and have to be there", () => {
    const { game } = gameAtHolding({ garrison: 9 });
    game.ship.hands = 3;
    expectRefusal(game, station(3), "no-hands");
    expectRefusal(game, station(-(HULLS.skiff.maxHands - 2)), "no-hands");
    expect(obey(game, station(-(HULLS.skiff.maxHands - 3)))).toEqual([]);
    const few = gameAtHolding({ garrison: 1 }).game;
    expectRefusal(few, station(-2), "no-hands");
  });

  it("only go where the island is yours", () => {
    expectRefusal(gameInPort().game, station(1), "not-yours");
    expectRefusal(newGame("home"), station(1), "not-yours");
    const { game } = gameAtHolding();
    game.ship.anchored = false;
    expectRefusal(game, station(1), "not-yours");
  });

  it("go to an island of yours beside home, though the stores there are home's", () => {
    const game = newGame("channel");
    const [a] = emptyIslands(game);
    const holding = hold(game, a?.id ?? -1);
    anchorHome(game);
    bringAlongside(game, holding.island, 10);
    game.ship.hands = 3;
    expect(depotHere(game)?.island).toBe(game.home);
    expect(obey(game, station(1))).toEqual([]);
    expect(holding.garrison).toBe(2);
    game.ship.hold = noGoods(BUILDINGS.fort.needs);
    expect(obey(game, { type: "build", building: "fort" })).toEqual([]);
    expect(holding.building?.id).toBe("fort");
  });
});

describe("building", () => {
  const order = (building: BuildingId): Command => ({ type: "build", building });

  it.each(BUILDING_IDS)("a %s is paid for from the stores, then the hold, and takes days", (id) => {
    const had: BuildingId[] = id === "yard" ? ["harbour"] : [];
    const { game, holding, island } = gameAtHolding({ buildings: [...had] });
    // One of them is only for somebody who controls the region.
    const near = emptyIslands(game).filter((i) => i.region === island.region && i !== island);
    for (const { id: other } of near.slice(0, REGION.hold - 1)) hold(game, other);
    game.tick = 500;
    const { needs, days } = BUILDINGS[id];
    Object.assign(holding.stores, needs, { planks: 3 });
    Object.assign(game.ship.hold, { planks: needs.planks - 3 + 1 });
    expect(obey(game, order(id))).toEqual([]);
    expect(holding.stores).toEqual(noGoods());
    expect(game.ship.hold).toEqual(noGoods({ planks: 1 }));
    expect(holding.building).toEqual({ id, ready: 500 + ticksIn(days) });
    // It does nothing until it is up.
    expect(holding.buildings).toEqual(had);
  });

  it("goes one at a time, once each, with the goods, on an island of yours", () => {
    const { game, holding } = gameAtHolding({ buildings: ["fort"] });
    expectRefusal(game, order("hall"), "short");
    Object.assign(holding.stores, { planks: 30, metal: 30, canvas: 30, salvage: 30 });
    expectRefusal(game, order("fort"), "built");
    obey(game, order("hall"));
    expectRefusal(game, order("workshop"), "busy");
    expectRefusal(game, order("hall"), "busy");

    const home = newGame("home");
    Object.assign(home.stores, { planks: 30, metal: 30, canvas: 30 });
    expectRefusal(home, order("fort"), "not-yours");
    const { game: inPort } = gameInPort();
    Object.assign(inPort.ship.hold, { planks: 12, metal: 5 });
    expectRefusal(inPort, order("fort"), "not-yours");
  });

  it("a shipyard wants a harbour first", () => {
    const { game, holding } = gameAtHolding();
    game.ship.hold = noGoods(BUILDINGS.yard.needs);
    const yard: Command = { type: "build", building: "yard" };
    expectRefusal(game, yard, "no-harbour");
    holding.buildings = ["harbour"];
    expect(obey(game, yard)).toEqual([]);
  });

  it("a port has its harbour already", () => {
    const { game, port } = gameInPort();
    const { stores } = hold(game, port.island);
    Object.assign(stores, { planks: 30, metal: 30, canvas: 30 });
    expectRefusal(game, order("harbour"), "built");
    expect(obey(game, order("workshop"))).toEqual([]);
  });
});
