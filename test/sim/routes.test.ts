import { describe, expect, it } from "vitest";
import { CAPTAINS, HABITS, LOYALTY, PATROL, RAIDING, SUPPLY } from "../../src/content/captains";
import { GOODS, RECIPES } from "../../src/content/goods";
import { GUARD, RAIDS } from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import { CREWED } from "../../src/content/standing";
import { CREW, DAY_SECONDS } from "../../src/content/tuning";
import { captainRoom, captainStrength } from "../../src/sim/captains";
import { cargoWeight, noGoods } from "../../src/sim/cargo";
import { sailDays } from "../../src/sim/convoy";
import { playersMight } from "../../src/sim/dealings";
import { wayTo } from "../../src/sim/fleets";
import { type Game, type GameEvent, newGame, obey, step } from "../../src/sim/game";
import { leastHands } from "../../src/sim/handling";
import { depotOn, holdingOn } from "../../src/sim/holdings";
import { defenceOf, holdOdds, passRaids, raidChance, raidOdds } from "../../src/sim/raids";
import { regionOf } from "../../src/sim/regions";
import { mealsFor, patrolOver, sailOn, wearPatrols } from "../../src/sim/routes";
import { parseSave, writeSave } from "../../src/sim/save";
import { appetiteOf, daysLeft, passHoldings } from "../../src/sim/stability";
import { type Captain, type Holding, type Order, ticksIn } from "../../src/sim/state";
import { effectsAboard } from "../../src/sim/trades";
import { acrossRim } from "../helpers/deeps";
import { ofType } from "../helpers/game";
import { emptyRealm } from "../helpers/powers";
import { allGoods, another, archipelago, commission, HOUR, passFor } from "../helpers/routes";
import { hold, islandsOut } from "../helpers/upkeep";

const order = (game: Game, { id }: Captain, to: Order | null): GameEvent[] =>
  obey(game, { type: "order-captain", id, order: to });
const refused = (why: string) => [{ type: "refused", why }];

/** Home with plenty of everything, an island with a hand or two, and a captain at home to serve it. */
function run(some: Partial<Holding> = {}, ship: Partial<Captain["ship"]> = {}) {
  const { game, islands, holdings } = archipelago(1, some);
  const [to] = islands as [number];
  const [holding] = holdings as [Holding];
  game.industry.push({ island: game.home, warehouses: 8, collectors: [] });
  Object.assign(game.stores, noGoods({ provisions: 500, timber: 200, fibre: 200, ore: 200 }));
  const captain = commission(game, game.home, {}, ship);
  order(game, captain, { kind: "supply", from: game.home, to });
  return { game, to, holding, captain };
}

/** Let time pass until they have set out, if they haven't, and got there. Returns the days it took. */
function toPort(game: Game, captain: Captain): number {
  const since = game.tick;
  const wait = (test: () => boolean) => {
    while (test()) {
      passFor(game, 1 / ticksIn(1));
      if (game.tick - since > ticksIn(20)) throw new Error("they never got there");
    }
  };
  wait(() => !captain.leg);
  wait(() => captain.leg !== null);
  return (game.tick - since) / ticksIn(1);
}

describe("an order", () => {
  it("can be given from anywhere, and taken back", () => {
    const { game, captain, to } = run();
    Object.assign(game.ship, { x: 0, y: 5000, anchored: false });
    const back: Order = { kind: "supply", from: to, to: game.home };
    expect(order(game, captain, back)).toEqual([]);
    expect(captain.order).toEqual(back);
    // Theirs to keep, whatever the page does with its own.
    back.to = -1;
    expect(captain.order).toEqual({ ...back, to: game.home });
    expect(order(game, captain, null)).toEqual([]);
    expect(captain.order).toBeNull();
  });

  it("is refused if it can't be done", () => {
    const { game, captain, to } = run();
    const { home } = game;
    const elsewhere = islandsOut(game, "hard")[0] as number;
    const before = structuredClone(game);
    const cases: [Order, string][] = [
      [{ kind: "supply", from: home, to: elsewhere }, "not-yours"],
      [{ kind: "supply", from: elsewhere, to: home }, "not-yours"],
      [{ kind: "supply", from: -1, to: home }, "not-yours"],
      [{ kind: "supply", from: to, to }, "not-now"],
      [{ kind: "patrol", region: regionOf(game, elsewhere) }, "not-yours"],
      [{ kind: "patrol", region: 999 }, "not-yours"],
      [{ kind: "raid", on: "bureau" }, "not-now"],
    ];
    for (const [wrong, why] of cases) expect(order(game, captain, wrong)).toEqual(refused(why));
    expect(obey(game, { type: "order-captain", id: 99, order: null })).toEqual(refused("not-now"));
    expect(game).toEqual(before);
    expect(order(game, captain, { kind: "patrol", region: regionOf(game, home) })).toEqual([]);
    expect(order(game, captain, { kind: "escort" })).toEqual([]);
    Object.assign(game.powers[0] ?? {}, { terms: { kind: "war", until: null, tribute: null } });
    expect(order(game, captain, { kind: "raid", on: "bureau" })).toEqual([]);
  });

  it("waits for the next harbour if they are at sea", () => {
    const { game, captain, to } = run();
    passFor(game, HOUR);
    const { leg } = structuredClone(captain);
    expect(leg).not.toBeNull();
    order(game, captain, { kind: "patrol", region: regionOf(game, game.home) });
    expect(captain.leg).toEqual(leg);
    expect(captain.island).toBe(to);
    toPort(game, captain);
    expect(captain.island).toBe(to);
    passFor(game, CAPTAINS.turnround + 0.05);
    expect(captain.island).toBe(game.home);
  });

  it("taken back leaves them where they get to", () => {
    const { game, captain, to } = run();
    passFor(game, HOUR);
    order(game, captain, null);
    passFor(game, 6);
    expect(captain).toMatchObject({ island: to, leg: null });
  });
});

describe("a crossing", () => {
  it("goes by the hull, and by who has it", () => {
    const { game, captain, to } = run();
    const way = wayTo(game, game.home, to);
    const usual = way / (HULLS.sloop.speed * CAPTAINS.pace * DAY_SECONDS);
    expect(sailDays(game, captain, to)).toBeCloseTo(usual / HABITS.early.pace, 9);
    captain.habit = "duels";
    expect(sailDays(game, captain, to)).toBeCloseTo(usual, 9);
    // Fewer hands than it needs, torn sails and no dinner are as slow for them as for anybody.
    for (const worse of [{ hands: 1 }, { rig: 20 }, { hungry: true }]) {
      const slow = { ...captain, ship: { ...captain.ship, ...worse } };
      expect(sailDays(game, slow, to)).toBeGreaterThan(usual * 1.2);
    }
  });

  it("takes as long as it said, and then some time in port", () => {
    const { game, captain } = run();
    passFor(game, HOUR);
    const { left, lands } = captain.leg as NonNullable<Captain["leg"]>;
    expect(left).toBe(game.tick);
    toPort(game, captain);
    expect(game.tick - lands).toBeLessThan(ticksIn(HOUR));
    expect(captain.ready - game.tick).toBe(ticksIn(CAPTAINS.turnround));
    const since = game.tick;
    while (!captain.leg) passFor(game, HOUR);
    const stayed = (game.tick - since) / ticksIn(1);
    expect(stayed).toBeGreaterThanOrEqual(CAPTAINS.turnround - 0.01);
    expect(stayed).toBeLessThan(CAPTAINS.turnround + 2 * HOUR);
  });
});

describe("a supply run", () => {
  it("brings an island food up to the days it is meant to have, and goes back for more", () => {
    const { game, captain, holding, to } = run();
    const { perDay, grows } = appetiteOf(game, holding);
    const wants = Math.ceil((perDay - grows) * SUPPLY.fills);
    expect(wants).toBeGreaterThan(10);
    toPort(game, captain);
    expect(captain.island).toBe(to);
    // The crew's dinner is reckoned generously, and whatever they left of it goes ashore too.
    expect(holding.stores.provisions).toBeGreaterThanOrEqual(wants);
    const dinner = mealsFor(captain.ship, sailDays(game, captain, game.home));
    const ration = Math.ceil(dinner * SUPPLY.spare);
    expect(holding.stores.provisions).toBeLessThanOrEqual(wants + ration - Math.floor(dinner));
    // Nothing but their own dinner is left aboard.
    expect(captain.ship.hold.provisions).toBe(ration);
    passFor(game, CAPTAINS.turnround + 0.05);
    expect(captain).toMatchObject({ island: game.home, leg: { from: to } });
    toPort(game, captain);
    passFor(game, CAPTAINS.turnround + 0.05);
    expect(captain).toMatchObject({ island: to, leg: { from: game.home } });
  });

  it("goes to where it begins first, from anywhere else", () => {
    const { game, islands } = archipelago(3);
    const [from, to, off] = islands as [number, number, number];
    const captain = commission(game, off);
    order(game, captain, { kind: "supply", from, to });
    passFor(game, HOUR);
    expect(captain).toMatchObject({ island: from, leg: { from: off } });
  });

  it("leaves days of food where it loads, and brings what is over", () => {
    const { game, islands, holdings } = archipelago(2);
    const [from, to] = islands as [number, number];
    const [garden, bare] = holdings as [Holding, Holding];
    const keeps = Math.ceil(appetiteOf(game, garden).perDay * SUPPLY.keeps);
    garden.stores.provisions = keeps + 8;
    const captain = commission(game, from, { order: { kind: "supply", from, to } });
    passFor(game, HOUR);
    expect(garden.stores.provisions).toBe(keeps);
    expect(captain.ship.hold.provisions).toBe(8);
    toPort(game, captain);
    expect(bare.stores.provisions).toBeGreaterThan(0);
    // With less than that there, they go without.
    garden.stores.provisions = keeps - 1;
    toPort(game, captain);
    passFor(game, CAPTAINS.turnround + 0.05);
    expect(garden.stores.provisions).toBeGreaterThanOrEqual(keeps - 1);
    expect(garden.stores.provisions).toBeLessThanOrEqual(keeps);
  });

  it("brings what the workshop there is using, after the food, and only that", () => {
    const { game, captain, holding } = run({ buildings: ["workshop"] }, { kind: "brig", hands: 9 });
    holding.jobs = [{ recipe: "planks", ticks: ticksIn(9) }];
    toPort(game, captain);
    const { timber } = RECIPES.planks.needs;
    expect(holding.stores).toMatchObject({ timber: timber * SUPPLY.batches, ore: 0, fibre: 0 });
    expect(holding.stores.provisions).toBeGreaterThan(0);
  });

  it("brings an idle workshop something of everything", () => {
    const { game, captain, holding } = run({ buildings: ["workshop"] }, { kind: "brig", hands: 9 });
    toPort(game, captain);
    const { timber, fibre, ore } = holding.stores;
    expect(Math.min(timber, fibre, ore)).toBeGreaterThan(0);
  });

  it("puts food first when there isn't room for all of it", () => {
    const { game, captain, holding } = run(
      { buildings: ["workshop"], garrison: 4 },
      { kind: "sloop" },
    );
    passFor(game, HOUR);
    const { hold: aboard } = captain.ship;
    expect(captainRoom(captain) - cargoWeight(captain.ship)).toBeLessThan(GOODS.ore.weight);
    const { perDay, grows } = appetiteOf(game, holding);
    expect(aboard.provisions).toBeGreaterThanOrEqual(
      Math.min(captainRoom(captain), Math.ceil((perDay - grows) * SUPPLY.fills)),
    );
    expect(cargoWeight(captain.ship)).toBeLessThanOrEqual(captainRoom(captain));
  });

  it("leaves a workshop at home what it could use itself", () => {
    const { game, captain } = run({ buildings: ["workshop"] }, { kind: "brig", hands: 9 });
    const own = RECIPES.planks.needs.timber * SUPPLY.batches;
    game.stores.timber = own + 2;
    passFor(game, HOUR);
    expect(game.stores.timber).toBe(own);
    expect(captain.ship.hold.timber).toBe(2);
  });

  it("puts no more ashore than there is room for, and brings the rest back", () => {
    const { game, captain, holding } = run();
    passFor(game, HOUR);
    // Somebody else got there first.
    holding.stores.provisions = 29;
    const aboard = captain.ship.hold.provisions;
    toPort(game, captain);
    expect(holding.stores.provisions).toBe(30);
    expect(captain.ship.hold.provisions).toBeGreaterThan(aboard - 5);
    const before = game.stores.provisions;
    toPort(game, captain);
    expect(captain.ship.hold.provisions).toBe(0);
    expect(game.stores.provisions).toBeGreaterThan(before + 5);
  });

  it("comes back with anything but food that home has little of", () => {
    const { game, captain, holding } = run();
    game.stores.planks = SUPPLY.stocks - 5;
    game.stores.canvas = SUPPLY.stocks;
    Object.assign(holding.stores, { planks: 20, canvas: 20, salvage: 9, provisions: 30 });
    toPort(game, captain);
    passFor(game, CAPTAINS.turnround + 0.05);
    expect(captain.ship.hold).toMatchObject({ planks: 5, canvas: 0, salvage: 9 });
    expect(holding.stores.provisions).toBe(30);
    toPort(game, captain);
    expect(game.stores).toMatchObject({ planks: SUPPLY.stocks, salvage: 9 });
  });

  it("comes back to an island only with what a workshop has made there, or its own could use", () => {
    const back = (at: Partial<Holding>, home: Partial<Holding>) => {
      const { game, islands, holdings } = archipelago(2);
      const [from, to] = islands as [number, number];
      const [a, b] = holdings as [Holding, Holding];
      Object.assign(a, home);
      Object.assign(b, at);
      Object.assign(b.stores, { planks: 30, metal: 2, salvage: 30, timber: 30 });
      commission(game, to, { order: { kind: "supply", from, to } });
      passFor(game, HOUR);
      const { planks, metal, salvage, timber } = game.captains[0]?.ship.hold ?? noGoods();
      return { planks, metal, salvage, timber };
    };
    const none = { planks: 0, metal: 0, salvage: 0, timber: 0 };
    expect(back({}, {})).toEqual(none);
    expect(back({ buildings: ["workshop"] }, {})).toEqual({ ...none, planks: 24, metal: 2 });
    const { timber } = RECIPES.planks.needs;
    const wants = { ...none, timber: timber * SUPPLY.batches };
    expect(back({}, { buildings: ["workshop"] })).toEqual(wants);
  });

  it("feeds the crew from the hold at sea, and goes slower without", () => {
    const { game, captain, to } = run({}, { hands: 8 });
    passFor(game, HOUR);
    const days = sailDays(game, { ...captain, island: game.home }, to);
    const before = captain.ship.hold.provisions;
    Object.assign(captain, { order: null });
    toPort(game, captain);
    const eaten = before - captain.ship.hold.provisions + captain.ship.meal;
    expect(eaten).toBeCloseTo(8 * CREW.eats * days, 1);
    expect(captain.ship.hungry).toBe(false);

    const poor = run({}, { hands: 8 });
    poor.game.stores.provisions = 0;
    toPort(poor.game, poor.captain);
    expect(poor.captain.ship.hungry).toBe(true);
    const slow = sailDays(poor.game, poor.captain, poor.game.home);
    poor.captain.ship.hungry = false;
    expect(slow).toBeCloseTo(sailDays(poor.game, poor.captain, poor.game.home) / CREW.hungry, 6);
  });

  it("feeds them the same whatever they are told on the way", () => {
    const orders: (Order | null)[] = [
      { kind: "supply", from: 0, to: 0 },
      { kind: "escort" },
      { kind: "raid", on: "bureau" },
      null,
    ];
    for (const first of orders)
      for (const then of orders) {
        const { game } = archipelago(1);
        const far = islandsOut(game, "hard")[0] as number;
        const hold = noGoods({ provisions: 60 });
        const captain = commission(game, game.home, { order: first }, { hands: 8, hold });
        captain.leg = { from: far, left: game.tick, lands: game.tick + ticksIn(4) };
        passFor(game, 2 - HOUR);
        captain.order = then;
        passFor(game, 2 - HOUR);
        const eaten = 60 - captain.ship.hold.provisions + captain.ship.meal;
        expect(eaten, `${first?.kind} ${then?.kind}`).toBeCloseTo(
          8 * CREW.eats * (4 - 2 * HOUR),
          1,
        );
      }
  });

  it("puts ashore what is left of a cargo once that isn't the job any more", () => {
    const { game, captain, holding } = run();
    const hold = noGoods({ provisions: 9, ore: 6 });
    captain.ship.hold = { ...hold };
    captain.order = null;
    captain.leg = { from: game.home, left: game.tick, lands: game.tick + 30 };
    captain.island = holding.island;
    const { ore } = holding.stores;
    passFor(game, HOUR);
    expect(captain.ship.hold.ore).toBe(0);
    expect(captain.ship.hold.provisions).toBeGreaterThan(6);
    expect(holding.stores.ore).toBe(ore + 6);
  });

  it("makes nothing out of nothing: goods are only moved, or eaten", () => {
    const { game, captain, holding } = run({ buildings: ["workshop"] });
    Object.assign(holding.stores, { planks: 25, metal: 14, glow: 3 });
    const before = allGoods(game);
    let eaten = before.provisions;
    passFor(game, 12, () => {
      const now = allGoods(game);
      expect({ ...now, provisions: 0 }).toEqual({ ...before, provisions: 0 });
      expect(now.provisions).toBeLessThanOrEqual(eaten);
      eaten = now.provisions;
    });
    expect(captain.ship.hold.provisions).toBeGreaterThanOrEqual(0);
    expect(before.provisions - eaten).toBeGreaterThan(4);
  });

  it("counts as part of a visit", () => {
    const { game, captain, holding } = run();
    const ago = ticksIn(4);
    holding.visited = game.tick - ago;
    const days = toPort(game, captain);
    const late = 4 + days;
    const since = (game.tick - holding.visited) / ticksIn(1);
    expect(since).toBeCloseTo(late * (1 - SUPPLY.visit), 2);
  });
});

describe("an order through water too deep for the ship", () => {
  it("is dropped, however they came by it, and they stay where they are and say so", () => {
    const { game } = archipelago(1);
    const place = game.world.islands.find((i) => game.world.regions[i.region]?.difficulty === 2);
    if (!place) throw Error("missing second sea");
    const to = place.id;
    hold(game, to);
    const captain = commission(game, game.home, {}, { kind: "skiff" });
    const supply: Order = { kind: "supply", from: game.home, to };
    expect(order(game, captain, supply)).toEqual(refused("too-deep"));
    // As one is left with who had a bigger ship when it was given.
    captain.order = supply;
    const events = passFor(game, 2 * HOUR);
    expect(events).toContainEqual({ type: "captain-idle", id: captain.id, why: "deep" });
    expect(captain).toMatchObject({ order: null, leg: null, island: game.home });
  });
});

describe("loading for a supply run", () => {
  it("puts an old cargo ashore first, to have the room", () => {
    const { game, captain } = run();
    captain.ship.hold.glow = 9;
    passFor(game, 2 * HOUR);
    expect(captain.leg).not.toBeNull();
    expect([captain.ship.hold.glow, game.stores.glow]).toEqual([0, 9]);
    expect(captain.ship.hold.provisions).toBeGreaterThan(0);
  });

  it("feeds a crew that got there hungry, so that it leaves at its usual pace", () => {
    const lands = [true, false].map((hungry) => {
      const { game, islands, holdings } = archipelago(1);
      const [from] = islands as [number];
      const [holding] = holdings as [Holding];
      holding.stores.provisions = 200;
      const captain = commission(game, from, {}, { hungry, meal: hungry ? 1 : 0 });
      captain.order = { kind: "supply", from, to: game.home };
      passFor(game, 2 * HOUR);
      expect(captain.ship.hold.provisions).toBeGreaterThan(0);
      return captain.leg?.lands;
    });
    expect(lands[0]).toBeGreaterThan(0);
    expect(lands[0]).toBe(lands[1]);
  });
});

describe("losing an island", () => {
  it("ends the orders about it, and no others", () => {
    const { game, islands } = archipelago(3);
    const [a, b, c] = islands as [number, number, number];
    const region = regionOf(game, a);
    const from = commission(game, b, { order: { kind: "supply", from: a, to: b } });
    const to = commission(game, b, { order: { kind: "supply", from: b, to: a } });
    const other = commission(game, b, { order: { kind: "supply", from: b, to: c } });
    const patrol = commission(game, b, { order: { kind: "patrol", region } });
    const escort = commission(game, b, { order: { kind: "escort" } });
    const events = obey(game, { type: "abandon", island: a });
    expect(events.map((e) => e.type)).not.toContain("captain-mood");
    expect(ofType(events, "captain-idle")).toEqual(
      [from, to].map(({ id }) => ({ type: "captain-idle", id, why: "island" })),
    );
    expect([from.order, to.order]).toEqual([null, null]);
    expect([other.order, patrol.order, escort.order]).not.toContain(null);
    obey(game, { type: "abandon", island: b });
    expect(patrol.order).not.toBeNull();
    const last = obey(game, { type: "abandon", island: c });
    expect(patrol.order).toBeNull();
    // Whoever had nothing to do already isn't news.
    expect(other.order).toBeNull();
    const idle = { type: "captain-idle", id: patrol.id, why: "island" };
    expect(ofType(last, "captain-idle")).toEqual([idle]);
  });

  it("is told of however it was lost", () => {
    const losses: ((game: Game, holding: Holding) => GameEvent[])[] = [
      (game, holding) => {
        holding.raid = { lands: game.tick, strength: 500, by: "bureau" };
        return passRaids(game, HOUR);
      },
      (game, holding) => {
        Object.assign(holding, {
          stability: 0,
          stage: "unrest",
          warned: 0,
          stores: noGoods(),
          meal: 1,
        });
        return passHoldings(game, HOUR);
      },
    ];
    for (const lose of losses) {
      const { game, islands, holdings } = archipelago(1, { garrison: 0 });
      const [to] = islands as [number];
      const order: Order = { kind: "supply", from: game.home, to };
      const { id } = commission(game, game.home, { order });
      const events = lose(game, holdings[0] as Holding);
      expect(ofType(events, "holding-lost")).toHaveLength(1);
      expect(ofType(events, "captain-idle")).toEqual([{ type: "captain-idle", id, why: "island" }]);
    }
  });

  it("sends whoever was bound for it, or in it, to the nearest harbour that is left", () => {
    const { game, islands, holdings } = archipelago(2);
    const [lost, near] = islands as [number, number];
    Object.assign(holdings[1] ?? {}, { buildings: ["harbour"] });
    // From home, which is far enough off that they are still on the way when it goes.
    const order: Order = { kind: "supply", from: game.home, to: lost };
    const bound = commission(game, game.home, { order }, { kind: "sloop" });
    const there = commission(game, lost);
    passFor(game, HOUR);
    expect(bound.island).toBe(lost);
    obey(game, { type: "abandon", island: lost });
    passFor(game, HOUR);
    expect(there).toMatchObject({ island: near, leg: { from: lost } });
    toPort(game, bound);
    passFor(game, HOUR);
    expect(bound).toMatchObject({ island: near, leg: { from: lost } });
    toPort(game, bound);
    expect(bound).toMatchObject({ island: near, leg: null });
  });
});

/** An island about to be raided, and a captain on patrol from the one next to it. */
function patrolled(strength = 4) {
  const { game, islands, holdings } = archipelago(2, { garrison: 1 });
  const [target, base] = islands as [number, number];
  const [holding] = holdings as [Holding, Holding];
  const region = regionOf(game, target);
  const ship = { hands: 6, gear: ["muskets" as const] };
  const captain = commission(game, base, { order: { kind: "patrol", region } }, ship);
  const raid = { lands: game.tick, strength };
  holding.raid = { ...raid };
  return { game, target, base, holding, captain, region, raid };
}

describe("a patrol", () => {
  it("chooses the nearer base by the arc the patrol can sail", () => {
    const game = emptyRealm();
    const { from, near, far } = acrossRim(game);
    for (const i of [from, near, far]) hold(game, i.id);
    const order = { kind: "patrol", region: near.region } as const;
    for (const kind of ["brig", "frigate"] as const) {
      const c = commission(game, from.id, { order }, { kind, drive: "steam" });
      sailOn(game, c, 0);
      expect(c.island).toBe(kind === "brig" ? near.id : far.id);
    }
  });

  it("adds its strength to every island of the player's in the region", () => {
    const { game, holding, captain, region, raid } = patrolled();
    const [, other] = game.holdings as [Holding, Holding];
    const far = hold(game, islandsOut(game, "hard")[0] as number, { garrison: 1 });
    expect(patrolOver(game, region)).toBe(captainStrength(captain));
    const ashore = RAIDS.hand + RAIDS.islanders;
    for (const h of [holding, other])
      expect(defenceOf(game, h)).toBe(ashore + captainStrength(captain));
    expect(defenceOf(game, far)).toBe(ashore);
    // What is said beforehand is what happens.
    expect(raidOdds(game, holding, raid)).toBe(holdOdds(defenceOf(game, holding), raid.strength));
    const second = commission(game, holding.island, { order: captain.order }, captain.ship);
    expect(patrolOver(game, region)).toBe(captainStrength(captain) + captainStrength(second));
  });

  it("isn't one while at sea, elsewhere, under other orders, or badly holed", () => {
    const { game, captain, region, base } = patrolled();
    const with_ = (some: Partial<Captain>) => {
      game.captains = [{ ...captain, ...some }];
      return patrolOver(game, region);
    };
    const { tick, home } = game;
    expect(with_({})).toBeGreaterThan(0);
    expect(with_({ leg: { from: home, left: tick, lands: tick + 9 } })).toBe(0);
    expect(with_({ island: home })).toBe(0);
    expect(with_({ order: null })).toBe(0);
    expect(with_({ order: { kind: "escort" } })).toBe(0);
    expect(with_({ order: { kind: "supply", from: base, to: home } })).toBe(0);
    expect(with_({ ship: { ...captain.ship, hull: RAIDING.mend - 1 } })).toBe(0);
  });

  it("isn't one from an island that has been lost", () => {
    const { game, captain, region, base } = patrolled();
    game.holdings = game.holdings.filter((h) => h.island !== base);
    expect(captain.island).toBe(base);
    expect(patrolOver(game, region)).toBe(0);
  });

  it("isn't blamed twice by whoever has just fought the same raid beside the player", () => {
    const { game, captain, region } = patrolled();
    expect(wearPatrols(game, region, 1, false, [captain.id])).toEqual([]);
    expect(captain).toMatchObject({ loyalty: 60, ship: { hull: 100 } });
    wearPatrols(game, region, 1, false, []);
    expect(captain.loyalty).toBe(60 + LOYALTY.lost);
  });

  it("holds off raids that would have got through", () => {
    const held = (patrols: boolean) => {
      const { game } = patrolled();
      if (!patrols) game.captains = [];
      const raids = Array.from({ length: 60 }, (_, i) => passRaids(another(game, `raid ${i}`), 0));
      return ofType(raids.flat(), "raid").filter((e) => e.held).length;
    };
    expect(held(false)).toBeLessThan(10);
    expect(held(true)).toBeGreaterThan(45);
  });

  it("is seen coming in the forecast of an island a power is after", () => {
    const { game, holding, captain } = patrolled();
    captain.ship.hands = 1;
    holding.stores.provisions = 30;
    holding.raid = { lands: game.tick + ticksIn(2), strength: 6, by: "bureau" };
    expect(daysLeft(game, holding)).not.toBeNull();
    expect(daysLeft(game, holding)).toBeLessThan(2.1);
    captain.ship.hands = 10;
    const later = daysLeft(game, holding);
    expect(later === null || later > 2.1).toBe(true);
  });

  it("loses hull for it, by what it met, and thinks better or worse of the player", () => {
    const meet = (strength: number) => {
      const { game, holding, captain } = patrolled(strength);
      const share = strength / defenceOf(game, holding);
      const [raid] = ofType(passRaids(game, 0), "raid");
      const { loyalty, ship } = captain;
      return { hull: 100 - ship.hull, share, held: raid?.held, loyalty, xp: ship.xp };
    };
    const small = meet(2);
    expect(small.held).toBe(true);
    expect(small.hull).toBeCloseTo(PATROL.hurt * small.share, 9);
    expect(small.loyalty).toBe(60 + LOYALTY.won);
    // The crew learns from it, and more from winning.
    const { fought, won } = CREWED.earns;
    expect(small.xp).toBe(fought + won);
    const huge = meet(200);
    expect(huge).toMatchObject({
      hull: PATROL.hurt,
      held: false,
      loyalty: 60 + LOYALTY.lost,
      xp: fought,
    });
    // Nobody can be sunk by a raid they were fit to meet.
    expect(PATROL.hurt).toBeLessThan(RAIDING.mend);
  });

  it("makes raiders think twice, by the same sum as hands ashore", () => {
    const { game, holding, captain } = patrolled();
    const bare = { ...holding, garrison: 0 };
    captain.ship = { ...captain.ship, hands: 1, gear: [] };
    const share = captainStrength(captain) / GUARD.easy;
    expect(share).toBeLessThan(1);
    expect(raidChance(game, bare)).toBeCloseTo(RAIDS.chance.calm + RAIDS.tempting * (1 - share), 9);
    captain.ship.hands = 10;
    expect(raidChance(game, bare)).toBeCloseTo(RAIDS.chance.calm, 9);
  });

  it("is tried less often than an empty wall is, as often as that sum says", () => {
    const tried = (patrols: boolean) => {
      const { game, holding } = patrolled();
      for (const h of game.holdings) Object.assign(h, { raid: null, rested: game.tick + 1 });
      Object.assign(holding, { rested: 0, garrison: 0 });
      if (!patrols) game.captains = [];
      const days = Array.from({ length: 400 }, (_, i) => passRaids(another(game, `day ${i}`), 1));
      const share = days.filter((events) => events.length > 0).length / days.length;
      return { share, chance: raidChance(game, holding) };
    };
    const [bare, watched] = [tried(false), tried(true)];
    expect(bare.chance).toBeGreaterThan(watched.chance * 2);
    expect(Math.abs(bare.share - bare.chance)).toBeLessThan(0.07);
    expect(Math.abs(watched.share - watched.chance)).toBeLessThan(0.05);
  });

  it("counts once in the player's might, however many islands it sails round", () => {
    const { game, captain } = patrolled();
    const all = playersMight(game);
    game.captains = [];
    expect(all - playersMight(game)).toBeCloseTo(captainStrength(captain), 9);
  });

  it("goes to where it is wanted, and somewhere to be mended when it has to", () => {
    const { game, base, captain, region, target } = patrolled();
    for (const h of game.holdings) h.raid = null;
    captain.island = game.home;
    passFor(game, HOUR);
    expect([base, target]).toContain(captain.island);
    toPort(game, captain);
    expect(captain.leg).toBeNull();
    passFor(game, 1);
    expect(captain).toMatchObject({ leg: null, ship: { hull: 100 } });
    expect(regionOf(game, captain.island)).toBe(region);

    captain.ship.hull = RAIDING.mend - 5;
    passFor(game, HOUR);
    expect(captain.leg).not.toBeNull();
    // There is no harbour in that region.
    expect(captain.island).toBe(game.home);
    const away = toPort(game, captain);
    expect(captain.ship.hull).toBeLessThan(RAIDING.mend - 4);
    passFor(game, 1);
    expect(captain.ship.hull).toBeCloseTo(RAIDING.mend - 5 + RAIDING.mends, 0);
    expect(captain.island).toBe(game.home);
    passFor(game, 60 / RAIDING.mends + away + 0.1);
    expect(captain.ship.hull).toBe(100);
    expect(regionOf(game, captain.island)).toBe(region);
  });
});

describe("a harbour of the player's", () => {
  it("makes up the least hands a ship can sail with, for coin, and no more", () => {
    const { game } = archipelago(1);
    const captain = commission(game, game.home, {}, { kind: "brig", hands: 3 });
    const least = leastHands("brig", effectsAboard(captain.ship));
    game.coin = 2 * CREW.signOn;
    passFor(game, HOUR);
    expect(captain.ship.hands).toBe(5);
    game.coin = 1000;
    captain.owed = 0;
    passFor(game, HOUR);
    expect(captain.ship.hands).toBe(least);
    expect(game.coin).toBeCloseTo(1000 - (least - 5) * CREW.signOn, -1);
    passFor(game, HOUR);
    expect(captain.ship.hands).toBe(least);
  });
});

describe("a captain in company", () => {
  it("isn't sent anywhere by anything here", () => {
    const { game } = archipelago(1);
    const elsewhere = islandsOut(game, "hard")[0] as number;
    for (const kind of ["escort", "raid"] as const)
      for (const island of [game.home, elsewhere]) {
        const task: Order = kind === "raid" ? { kind, on: "bureau" } : { kind };
        const captain = commission(game, island, { order: task, loyalty: 20 });
        passFor(game, HOUR * 2);
        expect(game.captains, kind).toContain(captain);
        expect(captain).toMatchObject({ island, leg: null, order: task });
      }
  });

  it("has nothing more to do with the player once they have had enough", () => {
    const { game } = archipelago(1);
    const elsewhere = islandsOut(game, "hard")[0] as number;
    for (const kind of ["escort", "raid"] as const) {
      const task: Order = kind === "raid" ? { kind, on: "bureau" } : { kind };
      const captain = commission(
        game,
        elsewhere,
        { order: task, loyalty: 0, owed: 40 },
        { kind: "frigate" },
      );
      game.coin = 0;
      passFor(game, HOUR * 2);
      expect(captain.order).toBeNull();
      expect(captain.leg).not.toBeNull();
      toPort(game, captain);
      const events = passFor(game, 1);
      expect(game.captains).not.toContain(captain);
      expect(events).toContainEqual(expect.objectContaining({ type: "captain-gone", ship: false }));
      expect(game.laidUp.map((l) => l.called)).toContain(captain.called);
    }
  });
});

describe("a captain on the way, saved and loaded", () => {
  it("goes on exactly as they would have", () => {
    const real = newGame("mid-leg");
    // The land has to be a real planet's to be saved, so put everything on one.
    const ids = islandsOut(real, "easy").slice(0, 2);
    for (const id of ids) hold(real, id, { garrison: 2 });
    Object.assign(real, { coin: 300, tick: ticksIn(20), nextEvent: ticksIn(22) });
    real.stores.provisions = 80;
    const [from, to] = [real.home, ids[0] as number];
    commission(real, from, { order: { kind: "supply", from, to } });
    commission(real, from, { order: { kind: "patrol", region: regionOf(real, to) } });
    commission(real, from, { loyalty: 21 });
    for (let i = 0; i < 700; i++) step(real, []);
    expect(real.captains.some((c) => c.leg)).toBe(true);
    let copy = parseSave(writeSave(real));
    expect(copy).toEqual(real);
    const lands = Math.max(...real.captains.map((c) => c.leg?.lands ?? 0));
    for (let part = 0; part < 2 || real.tick <= lands; part++) {
      for (let i = 0; i < 1400; i++) expect(step(copy, [])).toEqual(step(real, []));
      expect(copy).toEqual(real);
      copy = parseSave(writeSave(copy));
    }
    expect(holdingOn(real, to)?.stores.provisions).toBeGreaterThan(5);
    expect(depotOn(real, from)?.stores.provisions).toBeLessThan(80);
  });
});
