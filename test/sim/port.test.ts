import { describe, expect, it } from "vitest";
import { GOOD_IDS, RECIPES } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { CREW, DAY_SECONDS, GEAR, HULL, START, TICKS_PER_SECOND } from "../../src/content/tuning";
import { capacity, weightOf } from "../../src/sim/cargo";
import { type Command, type Game, newGame, obey } from "../../src/sim/game";
import { inPort } from "../../src/sim/port";
import { anchorHome, calmWind, gameAt, openSea, run } from "../helpers/game";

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
    expect(game.job?.recipe).toBe("planks");
    run(game, Math.round(RECIPES.planks.days * DAY) - S);
    expect(game.stores.planks).toBe(0);

    Object.assign(game.ship, { anchored: false, x: 0, y: 4000 });
    run(game, S * 5);
    expect(game.stores.planks).toBe(0);
    anchorHome(game);
    expect(run(game, 1)).toContainEqual({ type: "job-done", recipe: "planks" });
    expect(game.stores.planks).toBe(RECIPES.planks.makes.amount);
    expect(game.job).toBeNull();
  });

  it("hands over on dropping anchor, even with time stopped", () => {
    const game = newGame("paused");
    Object.assign(game, { job: { recipe: "planks", ready: 0 } });
    game.ship.anchored = false;
    expect(obey(game, { type: "anchor", down: true })).toContainEqual({
      type: "job-done",
      recipe: "planks",
    });
    expect(game.job).toBeNull();
  });

  it("does one job at a time, and none without the goods", () => {
    const game = newGame("busy");
    expect(order(game, { type: "craft", recipe: "metal" })).toContainEqual(refused("short"));
    game.stores.ore = 20;
    order(game, { type: "craft", recipe: "metal" });
    expect(order(game, { type: "craft", recipe: "metal" })).toContainEqual(refused("busy"));
    expect(game.stores.ore).toBe(15);
  });

  const make = (game: Game, recipe: keyof typeof RECIPES) => {
    for (const [good, n] of Object.entries(RECIPES[recipe].needs))
      game.stores[good as keyof Game["stores"]] = n;
    order(game, { type: "craft", recipe });
    return run(game, Math.round(RECIPES[recipe].days * DAY) + 2);
  };

  it("fits gear to the ship, once", () => {
    const game = newGame("gear");
    const room = capacity(game);
    make(game, "hold");
    expect(capacity(game)).toBe(room + GEAR.holdRoom);
    make(game, "muskets");
    expect(game.ship.gear).toEqual(["hold", "muskets"]);
    expect(make(game, "hold")).not.toContainEqual({ type: "job-done", recipe: "hold" });
    expect(game.job).toBeNull();
  });

  it("better sails are faster", () => {
    const speed = (gear: Game["ship"]["gear"]) => {
      const game = calmWind(openSea(gameAt({ x: 0, y: 0 }, 0.4)));
      game.ship.gear = gear;
      run(game, S * 12, [{ type: "sail", set: 2 }]);
      return game.ship.speed;
    };
    expect(speed(["sails"]) / speed([])).toBeCloseTo(GEAR.sailSpeed, 1);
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
