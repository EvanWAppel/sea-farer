import { describe, expect, it } from "vitest";
import { FITTED, FITTINGS } from "../../src/content/fittings";
import { GOOD_IDS, RECIPES } from "../../src/content/goods";
import { SUPPLY } from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import { PORTS } from "../../src/content/ports";
import {
  CREW,
  DAY_SECONDS,
  DISC,
  HULL,
  RIG,
  START,
  TICKS_PER_SECOND,
} from "../../src/content/tuning";
import { capacity, weightOf } from "../../src/sim/cargo";
import { type Command, type Game, newGame, obey } from "../../src/sim/game";
import { dist, polar } from "../../src/sim/geometry";
import { depotHere } from "../../src/sim/holdings";
import { loseShip } from "../../src/sim/loss";
import {
  atHome,
  canAfford,
  hireBill,
  inPort,
  owned,
  ownedEverywhere,
  portHere,
  repairBill,
  toHand,
} from "../../src/sim/port";
import { collect } from "../../src/sim/queue";
import { type Island, islandById, regionAt } from "../../src/sim/world";
import { anchorBy, anchorHome, calmWind, gameAt, openSea, run } from "../helpers/game";
import { bringAlongside, emptyIslands, gameAtHolding, hold } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";

const S = TICKS_PER_SECOND;
const DAY = DAY_SECONDS * S;
const refused = (why: string) => ({ type: "refused", why });
const order = (game: Game, command: Command) => run(game, 1, [command]);

describe("home port", () => {
  it("is where a new game starts, and only while at anchor there", () => {
    const game = newGame("home");
    expect(inPort(game)).toBe(true);
    game.ship.anchored = false;
    expect(inPort(game)).toBe(false);
    expect(order(game, { type: "craft", recipe: "planks" })).toContainEqual(refused("not-in-port"));
  });

  it("does nothing for a boat that isn't there", () => {
    const game = gameAt({ x: 0, y: 3000 }, 0, "away");
    for (const good of GOOD_IDS) game.stores[good] = 50;
    game.ship.hold.ore = 6;
    game.ship.hull = 50;
    game.trades = [{ id: "debt", until: null, to: null }];
    const before = structuredClone(game);
    const orders: Command[] = [
      { type: "store", good: "ore", amount: 1 },
      { type: "load", good: "ore", amount: 1 },
      { type: "craft", recipe: "planks" },
      { type: "repair" },
      { type: "hire" },
      { type: "settle", trade: "debt" },
    ];
    for (const o of orders) expect(obey(game, o), o.type).toEqual([refused("not-in-port")]);
    expect(game).toEqual(before);
  });

  it("can't be visited without stopping", () => {
    const game = newGame("drive-by");
    Object.assign(game.ship, { anchored: false, sail: 2, speed: 110 });
    obey(game, { type: "anchor", down: true });
    expect(game.ship).toMatchObject({ anchored: true, sail: 0, speed: 0 });
  });

  it("moves goods between hold and stores, never more than there are or will fit", () => {
    const game = newGame("stores");
    const had = game.ship.hold.provisions;
    order(game, { type: "store", good: "provisions", amount: 99 });
    expect([game.ship.hold.provisions, game.stores.provisions]).toEqual([0, had]);
    game.stores.ore = 50;
    order(game, { type: "load", good: "ore", amount: 99 });
    expect(game.ship.hold.ore).toBe(Math.floor(HULLS.skiff.hold / 3));
    expect(game.ship.hold.ore + game.stores.ore).toBe(50);
    expect(weightOf(game.ship.hold)).toBeLessThanOrEqual(capacity(game));
  });

  it("goods can be thrown overboard anywhere", () => {
    const game = gameAt({ x: 0, y: 3000 });
    game.ship.hold.ore = 5;
    order(game, { type: "jettison", good: "ore", amount: 2 });
    expect(game.ship.hold.ore).toBe(3);
    order(game, { type: "jettison", good: "ore", amount: 99 });
    expect(game.ship.hold.ore).toBe(0);
  });
});

describe("the workshop", () => {
  it("takes the goods, needs days, and hands over only when you are back", () => {
    const game = newGame("workshop");
    game.stores.timber = 4;
    game.ship.hold.timber = 3;
    order(game, { type: "craft", recipe: "planks" });
    expect([game.stores.timber, game.ship.hold.timber]).toEqual([0, 1]);
    // The order was given a tick ago, and it has been in hand since.
    expect(game.jobs).toEqual([{ recipe: "planks", ticks: RECIPES.planks.days * DAY - 1 }]);
    run(game, Math.round(RECIPES.planks.days * DAY) - S);
    expect(game.stores.planks).toBe(0);

    Object.assign(game.ship, { anchored: false, x: 0, y: 4000 });
    run(game, S * 5);
    expect(game.stores.planks).toBe(0);
    anchorHome(game);
    expect(run(game, 1)).toContainEqual({ type: "job-done", recipe: "planks" });
    expect(game.stores.planks).toBe(RECIPES.planks.makes.amount);
    expect(game.jobs).toEqual([]);
  });

  it("hands over on dropping anchor, even with time stopped", () => {
    const game = newGame("paused");
    game.jobs = [{ recipe: "planks", ticks: 0 }];
    game.ship.anchored = false;
    expect(obey(game, { type: "anchor", down: true })).toContainEqual({
      type: "job-done",
      recipe: "planks",
    });
    expect(game.jobs).toEqual([]);
  });

  it("queues the same thing as often as there are goods for it, and nothing without them", () => {
    const game = newGame("busy");
    expect(order(game, { type: "craft", recipe: "metal" })).toContainEqual(refused("short"));
    game.stores.ore = 12;
    expect(order(game, { type: "craft", recipe: "metal" })).toEqual([]);
    expect(order(game, { type: "craft", recipe: "metal" })).toEqual([]);
    expect(order(game, { type: "craft", recipe: "metal" })).toContainEqual(refused("short"));
    expect(game.stores.ore).toBe(2);
    expect(game.jobs.map((job) => "recipe" in job && job.recipe)).toEqual(["metal", "metal"]);
  });

  const make = (game: Game, recipe: keyof typeof RECIPES) => {
    for (const [good, n] of Object.entries(RECIPES[recipe].needs))
      game.stores[good as keyof Game["stores"]] = n;
    order(game, { type: "craft", recipe });
    return run(game, Math.round(RECIPES[recipe].days * DAY) + 2);
  };

  it("fits gear to the ship, and puts what there is no slot for in the locker", () => {
    const game = newGame("gear");
    const room = capacity(game);
    make(game, "hold");
    expect(capacity(game)).toBe(room + FITTED.room);
    make(game, "muskets");
    expect(game.ship.gear).toEqual(["hold", "muskets"]);
    expect(make(game, "hold")).toContainEqual({ type: "job-done", recipe: "hold" });
    expect([game.ship.gear, game.locker]).toEqual([["hold", "muskets"], ["hold"]]);
  });

  it("better sails are faster", () => {
    const speed = (gear: Game["ship"]["gear"]) => {
      const game = calmWind(openSea(gameAt({ x: 0, y: 0 }, 0.4)));
      game.ship.gear = gear;
      run(game, S * 12, [{ type: "sail", set: 2 }]);
      return game.ship.speed;
    };
    expect(speed(["sails"]) / speed([])).toBeCloseTo(FITTINGS.sails.effects.speed, 1);
  });
});

describe("repairs and crew", () => {
  it("mends the hull for timber, as far as the timber goes", () => {
    const game = newGame("repairs");
    game.ship.hull = 50;
    expect(order(game, { type: "repair" })).toContainEqual(refused("short"));
    game.stores.timber = 2;
    order(game, { type: "repair" });
    expect(game.ship.hull).toBe(50 + 2 * HULL.perTimber);
    game.stores.timber = 20;
    order(game, { type: "repair" });
    expect(game.ship.hull).toBe(HULL.max);
    expect(game.stores.timber).toBe(20 - Math.ceil((HULL.max - 66) / HULL.perTimber));
  });

  it("mends the sails for canvas, after the hull, each as far as its goods go", () => {
    const game = newGame("rigging");
    Object.assign(game.ship, { hull: 80, rig: 40 });
    expect(repairBill(game)).toEqual({ timber: 3, canvas: 5 });
    game.stores.canvas = 2;
    expect(order(game, { type: "repair" })).toEqual([]);
    expect(game.ship).toMatchObject({ hull: 80, rig: 40 + 2 * RIG.per.canvas });
    Object.assign(game.stores, { canvas: 1, timber: 9 });
    game.ship.hold.canvas = 9;
    order(game, { type: "repair" });
    expect(game.ship).toMatchObject({ hull: HULL.max, rig: RIG.max });
    expect([game.stores.canvas, game.ship.hold.canvas, game.stores.timber]).toEqual([0, 7, 6]);
    expect(repairBill(game)).toEqual({ timber: 0, canvas: 0 });
    expect(order(game, { type: "repair" })).toContainEqual(refused("sound-enough"));
  });

  it("signs on hands for provisions, up to what the boat can take", () => {
    const game = newGame("crew");
    game.stores.provisions = 100;
    for (let i = 0; i < 9; i++) order(game, { type: "hire" });
    expect(game.ship.hands).toBe(HULLS.skiff.maxHands);
    const hired = HULLS.skiff.maxHands - START.hands;
    expect(game.stores.provisions).toBe(100 - hired * CREW.signOn);
    expect(order(game, { type: "hire" })).toContainEqual(refused("crew-full"));
  });
});

describe("an independent port", () => {
  it("is a port, but not home", () => {
    const { game, port } = gameInPort();
    expect([inPort(game), atHome(game), portHere(game)]).toEqual([true, false, port]);
    game.ship.anchored = false;
    expect([inPort(game), portHere(game)]).toEqual([false, null]);
  });

  it("has no stores and no workshop of yours", () => {
    const { game } = gameInPort();
    Object.assign(game.stores, { timber: 50, ore: 50 });
    game.ship.hold.ore = 6;
    const before = structuredClone(game);
    for (const o of [
      { type: "store", good: "ore", amount: 1 },
      { type: "load", good: "ore", amount: 1 },
      { type: "craft", recipe: "planks" },
    ] as Command[])
      expect(obey(game, o), o.type).toEqual([refused("not-in-port")]);
    expect(game).toEqual(before);
    expect(toHand(game, "ore")).toBe(6);
    expect(canAfford(game, { ore: 7 })).toBe(false);
    anchorHome(game);
    expect(toHand(game, "ore")).toBe(56);
    expect(canAfford(game, { ore: 56 })).toBe(true);
  });

  it("charges nothing at home, even with somebody else's harbour in reach", () => {
    const game = newGame("two harbours");
    const port = game.world.ports[0];
    if (!port) throw new Error("no ports");
    Object.assign(port, { island: game.home });
    game.ship.hull = 50;
    expect(portHere(game)).toBe(port);
    expect("coin" in repairBill(game)).toBe(false);
  });

  it("mends for coin and not for goods, hull first, as far as the coin goes", () => {
    const { game } = gameInPort();
    Object.assign(game.ship, { hull: 51, rig: 60 });
    Object.assign(game.ship.hold, { timber: 9, canvas: 9 });
    game.coin = 0;
    expect(obey(game, { type: "repair" })).toEqual([refused("no-coin")]);
    const [hull, rig] = [Math.ceil(49 / PORTS.perCoin), 40 / PORTS.perCoin];
    expect(repairBill(game)).toEqual({ coin: hull + rig });

    game.coin = 5;
    obey(game, { type: "repair" });
    expect(game).toMatchObject({ coin: 0, ship: { hull: 51 + 5 * PORTS.perCoin, rig: 60 } });
    game.ship.hull = 51;
    game.coin = hull + 3;
    obey(game, { type: "repair" });
    expect(game).toMatchObject({ coin: 0, ship: { hull: 100, rig: 60 + 3 * PORTS.perCoin } });
    game.coin = 100;
    const { coin } = repairBill(game) as { coin: number };
    obey(game, { type: "repair" });
    expect(game).toMatchObject({ coin: 100 - coin, ship: { hull: HULL.max, rig: RIG.max } });
    expect(obey(game, { type: "repair" })).toEqual([refused("sound-enough")]);
    expect(game.ship.hold).toMatchObject({ timber: 9, canvas: 9 });
  });

  it("signs on hands for coin and not for provisions", () => {
    const { game } = gameInPort();
    game.ship.hold.provisions = 20;
    expect(hireBill(game)).toEqual({ coin: PORTS.signOn });
    game.coin = PORTS.signOn - 1;
    expect(obey(game, { type: "hire" })).toEqual([refused("no-coin")]);
    game.coin = PORTS.signOn + 2;
    expect(obey(game, { type: "hire" })).toEqual([]);
    expect(game).toMatchObject({ coin: 2, ship: { hands: START.hands + 1 } });
    expect(game.ship.hold.provisions).toBe(20);
    Object.assign(game, { coin: 999 });
    game.ship.hands = HULLS.skiff.maxHands;
    expect(obey(game, { type: "hire" })).toEqual([refused("crew-full")]);
    expect(hireBill(newGame("harbour"))).toEqual({ provisions: CREW.signOn });
  });

  it("takes payment for a strange trade, from the hold only", () => {
    const { game } = gameInPort();
    game.trades = [{ id: "debt", until: null, to: null }];
    game.stores.ore = 20;
    game.ship.hold.ore = 5;
    expect(obey(game, { type: "settle", trade: "debt" })).toEqual([refused("short")]);
    game.ship.hold.ore = 7;
    expect(obey(game, { type: "settle", trade: "debt" })).toEqual([
      { type: "trade-over", trade: "debt" },
    ]);
    expect([game.stores.ore, game.ship.hold.ore, game.trades]).toEqual([20, 1, []]);
  });
});

describe("an island you hold", () => {
  it("stores and loads with nothing built, but makes, mends and hires nothing", () => {
    const { game, holding } = gameAtHolding();
    game.ship.hold.ore = 9;
    Object.assign(game.ship, { hull: 50 });
    Object.assign(holding.stores, { timber: 20, provisions: 20 });
    game.trades = [{ id: "debt", until: null, to: null }];
    expect(obey(game, { type: "store", good: "ore", amount: 6 })).toEqual([]);
    expect([game.ship.hold.ore, holding.stores.ore, game.stores.ore]).toEqual([3, 6, 0]);
    expect(obey(game, { type: "load", good: "ore", amount: 2 })).toEqual([]);
    expect([game.ship.hold.ore, holding.stores.ore]).toEqual([5, 4]);
    expect(toHand(game, "ore")).toBe(9);
    expect(inPort(game)).toBe(false);
    for (const o of [
      { type: "craft", recipe: "planks" },
      { type: "repair" },
      { type: "hire" },
      { type: "settle", trade: "debt" },
    ] as Command[])
      expect(obey(game, o), o.type).toEqual([refused("not-in-port")]);
  });

  it("stores only what fits, and says so when nothing does", () => {
    const { game, holding } = gameAtHolding();
    game.ship.hold.fibre = 40;
    expect(obey(game, { type: "store", good: "fibre", amount: 99 })).toEqual([]);
    expect([game.ship.hold.fibre, holding.stores.fibre]).toEqual([40 - SUPPLY.room, SUPPLY.room]);
    expect(obey(game, { type: "store", good: "fibre", amount: 1 })).toEqual([refused("no-room")]);
    expect(game.ship.hold.fibre).toBe(40 - SUPPLY.room);
    holding.buildings = ["storehouse"];
    expect(obey(game, { type: "store", good: "fibre", amount: 99 })).toEqual([]);
    expect([game.ship.hold.fibre, holding.stores.fibre]).toEqual([0, 40]);
    expect(obey(game, { type: "store", good: "fibre", amount: 1 })).toEqual([]);
  });

  it("with a harbour, mends and hires for goods, from its stores first", () => {
    const { game, holding } = gameAtHolding({ buildings: ["harbour"] });
    Object.assign(game.ship, { hull: HULL.max - 5 * HULL.perTimber });
    Object.assign(holding.stores, { timber: 3, provisions: CREW.signOn });
    Object.assign(game.ship.hold, { timber: 9 });
    game.stores.timber = 9;
    game.coin = 500;
    expect(inPort(game)).toBe(true);
    expect(repairBill(game)).toEqual({ timber: 5, canvas: 0 });
    expect(obey(game, { type: "repair" })).toEqual([]);
    expect(game.ship.hull).toBe(HULL.max);
    expect([holding.stores.timber, game.ship.hold.timber]).toEqual([0, 7]);
    expect(hireBill(game)).toEqual({ provisions: CREW.signOn });
    expect(obey(game, { type: "hire" })).toEqual([]);
    expect(holding.stores.provisions).toBe(0);
    game.trades = [{ id: "debt", until: null, to: null }];
    Object.assign(holding.stores, { ore: 40 });
    expect(obey(game, { type: "settle", trade: "debt" })).toHaveLength(1);
    expect(holding.stores.ore).toBeLessThan(40);
    expect([game.coin, game.stores.timber]).toEqual([500, 9]);
  });

  /** At anchor in a port that has come over to you, with a ship that needs three of each. */
  const ownPort = () => {
    const { game, port } = gameInPort();
    const { stores } = hold(game, port.island);
    Object.assign(game.ship, {
      hull: HULL.max - 3 * HULL.perTimber,
      rig: RIG.max - 3 * RIG.per.canvas,
    });
    game.coin = 500;
    return { game, port, stores, coin: (3 * HULL.perTimber + 3 * RIG.per.canvas) / PORTS.perCoin };
  };

  it("that was a port mends for goods if they are all to hand", () => {
    const { game, stores } = ownPort();
    Object.assign(stores, { timber: 2, canvas: 4 });
    game.ship.hold.timber = 1;
    expect(repairBill(game)).toEqual({ timber: 3, canvas: 3 });
    expect(obey(game, { type: "repair" })).toEqual([]);
    expect(game).toMatchObject({ coin: 500, ship: { hull: HULL.max, rig: RIG.max } });
    expect([stores.timber, stores.canvas, game.ship.hold.timber]).toEqual([0, 1, 0]);
  });

  it("that was a port mends for the usual coin if they are not", () => {
    const { game, stores, coin } = ownPort();
    Object.assign(stores, { timber: 2, canvas: 4 });
    expect(repairBill(game)).toEqual({ coin });
    expect(obey(game, { type: "repair" })).toEqual([]);
    expect(game).toMatchObject({ coin: 500 - coin, ship: { hull: HULL.max, rig: RIG.max } });
    expect([stores.timber, stores.canvas]).toEqual([2, 4]);
  });

  it("that was a port does what it can with the goods when there is no coin", () => {
    const { game, stores } = ownPort();
    game.coin = 0;
    expect("coin" in repairBill(game)).toBe(true);
    expect(obey(game, { type: "repair" })).toEqual([refused("no-coin")]);
    stores.timber = 2;
    expect(repairBill(game)).toEqual({ timber: 3, canvas: 3 });
    expect(obey(game, { type: "repair" })).toEqual([]);
    expect(game.ship.hull).toBe(HULL.max - HULL.perTimber);
    expect(stores.timber).toBe(0);
  });

  it("that was a port signs on hands for provisions, or for coin without them", () => {
    const { game, stores } = ownPort();
    stores.provisions = CREW.signOn;
    expect(hireBill(game)).toEqual({ provisions: CREW.signOn });
    expect(obey(game, { type: "hire" })).toEqual([]);
    expect([stores.provisions, game.coin]).toEqual([0, 500]);
    expect(hireBill(game)).toEqual({ coin: PORTS.signOn });
    expect(obey(game, { type: "hire" })).toEqual([]);
    expect([game.coin, game.ship.hands]).toEqual([500 - PORTS.signOn, START.hands + 2]);
    game.coin = 0;
    game.ship.hands = 1;
    expect(obey(game, { type: "hire" })).toEqual([refused("no-coin")]);
  });

  it("where a harbour was built, and home, never take coin", () => {
    const built = gameAtHolding({ buildings: ["harbour"] }).game;
    for (const game of [built, newGame("home")]) {
      for (const good of GOOD_IDS) game.ship.hold[good] = 0;
      Object.assign(game, { coin: 500 });
      game.ship.hull = 50;
      expect("timber" in repairBill(game)).toBe(true);
      expect(hireBill(game)).toEqual({ provisions: CREW.signOn });
      expect(obey(game, { type: "repair" })).toEqual([refused("short")]);
      expect(obey(game, { type: "hire" })).toEqual([refused("short")]);
    }
    // Not even with somebody else's port in reach of home.
    const game = newGame("home");
    const [port] = game.world.ports;
    bringAlongside(game, port?.island ?? -1, 60);
    expect(portHere(game)).toBe(port);
    game.ship.hull = 50;
    expect("timber" in repairBill(game)).toBe(true);
  });

  it("has its own queue, beside the one at home", () => {
    const { game, holding } = gameAtHolding({ buildings: ["workshop"] });
    Object.assign(holding.stores, { timber: 4 });
    game.ship.hold.timber = 8;
    game.jobs = [{ recipe: "metal", ticks: 10 ** 6 }];
    expect(obey(game, { type: "craft", recipe: "planks" })).toEqual([]);
    expect([holding.stores.timber, game.ship.hold.timber]).toEqual([0, 6]);
    const ticks = Math.round(RECIPES.planks.days * DAY);
    expect(holding.jobs).toEqual([{ recipe: "planks", ticks }]);
    expect(game.jobs).toEqual([{ recipe: "metal", ticks: 10 ** 6 }]);

    // It is handed over there, and nowhere else.
    holding.jobs = [{ recipe: "sails", ticks: 0 }];
    const { x, y } = game.ship;
    anchorHome(game);
    expect(collect(game)).toEqual([]);
    Object.assign(game.ship, { x, y });
    expect(collect(game)).toEqual([{ type: "job-done", recipe: "sails" }]);
    expect([game.ship.gear, holding.jobs]).toEqual([["sails"], []]);
  });

  it("keeps what it made in the workshop until there is room for it", () => {
    const { game, holding } = gameAtHolding({
      buildings: ["workshop"],
      jobs: [{ recipe: "planks", ticks: 0 }],
    });
    const { amount } = RECIPES.planks.makes;
    holding.stores.planks = SUPPLY.room - 1;
    expect(collect(game)).toEqual([]);
    expect(holding.stores.planks).toBe(SUPPLY.room);
    // What is made and waiting holds up nothing behind it.
    holding.stores.fibre = RECIPES.canvas.needs.fibre;
    expect(obey(game, { type: "craft", recipe: "canvas" })).toEqual([]);
    run(game, 30);
    expect(holding.jobs).toEqual([
      { recipe: "planks", ticks: 0, left: amount - 1 },
      { recipe: "canvas", ticks: RECIPES.canvas.days * DAY - 30 },
    ]);
    holding.jobs.pop();
    holding.stores.planks = SUPPLY.room - 1;
    expect(collect(game)).toEqual([]);
    holding.stores.planks = 0;
    expect(collect(game)).toEqual([{ type: "job-done", recipe: "planks" }]);
    expect(holding.stores.planks).toBe(amount - 2);
    expect(holding.jobs).toEqual([]);
  });

  it("fits gear to the ship that comes for it", () => {
    const { game, holding } = gameAtHolding({
      buildings: ["workshop"],
      jobs: [{ recipe: "sails", ticks: 0 }],
    });
    expect(run(game, 1)).toContainEqual({ type: "job-done", recipe: "sails" });
    expect([game.ship.gear, holding.jobs]).toEqual([["sails"], []]);
  });

  it("counts toward everything you own, but not what is at home and aboard", () => {
    const { game, holding } = gameAtHolding();
    const other = hold(game, emptyIslands(game)[1]?.id ?? -1);
    game.ship.hold.ore = 1;
    game.stores.ore = 2;
    holding.stores.ore = 4;
    other.stores.ore = 8;
    expect([owned(game, "ore"), ownedEverywhere(game, "ore")]).toEqual([3, 15]);
  });
});

describe("losing the ship", () => {
  /** Whether a skiff could get home from there, as from anywhere in home's own cluster. */
  const isNear = (game: Game, { region }: Island) =>
    region === islandById(game.world, game.home).region;

  /** A game about to go wrong right beside a port. */
  const doomed = (seen: boolean) => {
    const { game } = gameInPort("wreck");
    const port = game.world.ports.find((p) => isNear(game, islandById(game.world, p.island)));
    if (!port) throw new Error("no port near home");
    const island = islandById(game.world, port.island);
    anchorBy(game, island);
    for (const i of game.world.islands) i.seen = i.id === game.home;
    island.seen = seen;
    game.ship.anchored = false;
    return { game, port, island };
  };

  it("washes you up at the nearest port you have seen, at anchor there", () => {
    const { game, port } = doomed(true);
    loseShip(game, "lost-over-rim");
    expect(portHere(game)).toBe(port);
    // The region is the ship's, which is the island's unless a border runs along its coast.
    expect(game.region).toBe(regionAt(game.world, game.ship).id);
  });

  it("or at home, if that is nearer or nothing else is known", () => {
    const unknown = doomed(false);
    loseShip(unknown.game, "lost-over-rim");
    expect(atHome(unknown.game)).toBe(true);

    const { game, island } = doomed(true);
    const home = islandById(game.world, game.home);
    anchorBy(game, home);
    expect(dist(game.ship, home)).toBeLessThan(dist(game.ship, island));
    loseShip(game, "lost-over-rim");
    expect(atHome(game)).toBe(true);
  });

  it("costs the ship and what was aboard, and nothing else", () => {
    const { game } = doomed(true);
    Object.assign(game.ship, { kind: "cutter", hull: 1, rig: 5, hands: 9, gear: ["muskets"] });
    game.ship.hold.glow = 5;
    game.coin = 77;
    game.stores.metal = 4;
    game.trades = [{ id: "debt", until: null, to: null }];
    game.work = { site: 0, progress: 0.5 };
    game.jobs = [{ recipe: "planks", ticks: 40 }];
    const { stores, jobs, xp, rng, called: first } = structuredClone(game);
    const chart = game.world.islands.map((i) => i.seen);
    loseShip(game, "lost-over-rim");
    expect(game).toMatchObject({
      coin: 77,
      losses: 1,
      stores,
      jobs,
      xp,
      rng,
      trades: [],
      work: null,
    });
    expect(game.world.islands.map((i) => i.seen)).toEqual(chart);
    const fresh = { kind: "skiff", hull: HULL.max, rig: RIG.max, hands: START.hands, gear: [] };
    expect(game.ship).toMatchObject({ ...fresh, anchored: true });
    expect(game.ship.hold).toMatchObject({ glow: 0, provisions: START.washedUp });
    // The next one is called something else, each time.
    const second = game.called;
    loseShip(game, "lost-over-rim");
    expect(new Set([first, second, game.called]).size).toBe(3);
  });

  it("or at an island of yours with a harbour, if that is nearest", () => {
    const game = newGame("outpost");
    const island = emptyIslands(game).find((i) => isNear(game, i)) as Island;
    const holding = hold(game, island.id);
    anchorBy(game, island);
    for (const i of game.world.islands) i.seen = i.id === game.home;
    loseShip(game, "lost-over-rim");
    expect(atHome(game)).toBe(true);
    anchorBy(game, island);
    holding.buildings = ["harbour"];
    game.ship.hold.glow = 3;
    holding.stores.glow = 2;
    loseShip(game, "lost-over-rim");
    expect(depotHere(game)?.holding).toBe(holding);
    expect(ownedEverywhere(game, "glow")).toBe(2);
  });

  it("over the rim too", () => {
    const { game, port, island } = doomed(true);
    // Just past the edge on the port's side of home.
    const home = islandById(game.world, game.home);
    const way = Math.atan2(island.y - home.y, island.x - home.x);
    Object.assign(game.ship, polar(way, DISC.radius + 1));
    expect(dist(island, game.ship)).toBeLessThan(dist(home, game.ship));
    expect(run(game, 1)).toContainEqual({ type: "lost-over-rim" });
    expect(portHere(game)).toBe(port);
  });
});
