import { describe, expect, it } from "vitest";
import { GOODS, type Good } from "../../src/content/goods";
import { BUILDINGS, OFFICE, REGION, STABILITY, SUPPLY } from "../../src/content/holdings";
import { ANSWERS, type AnswerId } from "../../src/content/hub";
import { DAY_SECONDS } from "../../src/content/tuning";
import { noGoods } from "../../src/sim/cargo";
import { type Game, newGame, obey } from "../../src/sim/game";
import { depotOn } from "../../src/sim/holdings";
import { officeBill, officeIn, officePay, payLasts, whyShut } from "../../src/sim/offices";
import { powerOf } from "../../src/sim/powers";
import { passRaids } from "../../src/sim/raids";
import { controls, regionOf } from "../../src/sim/regions";
import { seedRng } from "../../src/sim/rng";
import { shortOf } from "../../src/sim/routes";
import {
  appetiteOf,
  daysLeft,
  forcesOn,
  isHungry,
  strainOn,
  tithesOf,
} from "../../src/sim/stability";
import { type Command, type Holding, ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { anchorBy, anchorHome, noPowers, ofType } from "../helpers/game";
import { idle, region, tended } from "../helpers/offices";
import { commission } from "../helpers/routes";
import { addSite, bareGame, hold, islandsIn, islandsOut, pass } from "../helpers/upkeep";

const ORDER: Command = { type: "build", building: "office" };
const forces = (game: Game, holding: Holding) =>
  Object.fromEntries(forcesOn(game, holding).map((f) => [f.what, f.by]));
const refusal = (game: Game) => {
  const [event] = obey(game, ORDER);
  return event?.type === "refused" ? event.why : null;
};

/** As if the machine had been asked and told, a moment ago. */
const settle = (game: Game, answer: AnswerId) =>
  Object.assign(game.hub, { stage: "settled", answer, settled: game.tick });

describe("building an office", () => {
  /** At anchor beside the first of so many islands held in one region, with the goods for an office. */
  function ready(count: number) {
    const game = bareGame();
    const islands = islandsOut(game, "easy");
    const holdings = islands.slice(0, count).map((id) => hold(game, id));
    const [first] = holdings as [Holding];
    anchorBy(game, islandById(game.world, first.island));
    Object.assign(first.stores, BUILDINGS.office.needs);
    return { game, holdings, first };
  }

  it("takes control of the region, which an island in unrest doesn't count toward", () => {
    expect(refusal(ready(REGION.hold - 1).game)).toBe("not-ruled");
    const { game, first, holdings } = ready(REGION.hold);
    Object.assign(holdings[1] as Holding, { stage: "unrest" });
    expect(refusal(game)).toBe("not-ruled");
    Object.assign(holdings[1] as Holding, { stage: "calm" });
    expect(refusal(game)).toBeNull();
    expect(first.building?.id).toBe("office");
    expect(first.stores).toEqual(noGoods());
  });

  it("is once to a region, counting one that isn't finished", () => {
    const { game, first, holdings } = ready(REGION.hold);
    const [, second] = holdings as [Holding, Holding];
    second.building = { id: "office", ready: ticksIn(1) };
    expect(refusal(game)).toBe("served");
    Object.assign(second, { building: null, buildings: ["office"] });
    expect(refusal(game)).toBe("served");
    Object.assign(second, { buildings: [] });
    first.buildings = ["office"];
    expect(refusal(game)).toBe("built");
  });

  it("costs more than any other building", () => {
    const worth = (needs: Partial<Record<Good, number>>) =>
      Object.entries(needs).reduce((sum, [good, n]) => sum + GOODS[good as Good].value * n, 0);
    const { office, ...rest } = BUILDINGS;
    for (const { needs } of Object.values(rest))
      expect(worth(office.needs)).toBeGreaterThan(worth(needs));
  });

  it("can be done at home, for home's region, and nothing else can", () => {
    const game = bareGame();
    anchorHome(game);
    Object.assign(game.stores, BUILDINGS.office.needs);
    const home = regionOf(game, game.home);
    expect(refusal(game)).toBe("not-ruled");
    const near = islandsIn(game, home).slice(0, REGION.hold - 1);
    const holdings = near.map((id) => hold(game, id, { visited: ticksIn(1), garrison: 2 }));
    for (const { stores } of holdings) stores.provisions = 9;
    expect(obey(game, { type: "build", building: "fort" })).toMatchObject([{ why: "not-yours" }]);
    game.stores.planks--;
    expect(refusal(game)).toBe("short");
    game.stores.planks++;
    expect(refusal(game)).toBeNull();
    expect(game.stores).toEqual(noGoods());
    expect(refusal(game)).toBe("served");
    game.coin = 500;
    const early = pass(game, BUILDINGS.office.days - 0.1);
    expect([early, game.offices.open]).toEqual([[], []]);
    expect(pass(game, 0.2)).toEqual([
      { type: "built", island: game.home, building: "office" },
      { type: "office-open", region: home },
    ]);
    expect(isHungry(holdings[0] as Holding)).toBe(false);
    Object.assign(game.stores, BUILDINGS.office.needs);
    expect(refusal(game)).toBe("built");
  });
});

describe("a region with an open office", () => {
  it("feeds every island in it, and takes nothing from their stores", () => {
    const { game, holdings } = tended();
    (holdings[1] as Holding).stores.provisions = 7;
    const events = pass(game, 12);
    expect(events).toEqual([]);
    expect(holdings.map((h) => h.stores.provisions)).toEqual([0, 7, 0]);
    for (const held of holdings) {
      expect(isHungry(held)).toBe(false);
      expect(forces(game, held)).toMatchObject({ fed: STABILITY.fed });
      expect(appetiteOf(game, held)).toMatchObject({ lasts: Number.POSITIVE_INFINITY, grows: 0 });
      expect(appetiteOf(game, held).given).toBe(appetiteOf(game, held).perDay);
    }
  });

  it("counts as visiting them all", () => {
    const { game, holdings } = tended();
    pass(game, STABILITY.lately * 3);
    for (const held of holdings) {
      expect(held.visited).toBe(game.tick);
      expect(forces(game, held)).toMatchObject({ visited: STABILITY.visited });
    }
  });

  it("does nothing for an island anywhere else", () => {
    const { game } = tended();
    const far = islandsOut(game, "middling")
      .slice(0, REGION.hold)
      .map((id) => hold(game, id));
    pass(game, STABILITY.lately + 1);
    for (const held of far) {
      expect(isHungry(held)).toBe(true);
      expect(held.visited).toBeLessThan(game.tick);
    }
  });

  it("feeds an island that was starving when it opened", () => {
    const { game, others } = region();
    Object.assign(others[0], { meal: 1, visited: -ticksIn(20) });
    expect(isHungry(others[0])).toBe(true);
    pass(game, 0.01);
    expect(isHungry(others[0])).toBe(false);
    expect(Object.values(forces(game, others[0])).every((by) => by > 0)).toBe(true);
  });

  it("leaves gardens to grow what they did, for the islands they are on first", () => {
    const kept = (coin: number) => {
      const { game, others } = region(coin, { garrison: 0 });
      addSite(game, others[0].island, "garden");
      const { perDay } = appetiteOf(game, others[0]);
      pass(game, 5);
      return [others[0].stores.provisions, Math.floor(5 * (SUPPLY.makes - perDay))];
    };
    const [open, spare] = kept(1000);
    expect(open).toBe(spare);
    expect(kept(0)[0]).toBe(open);
  });

  it("changes nothing about hands, walls and resentment", () => {
    const { game, others } = tended(1000, { garrison: 0, how: "force" });
    expect(forces(game, others[0])).toMatchObject({
      bare: STABILITY.bare,
      resentful: STABILITY.resentful,
    });
  });

  it("is still raided, and taken by powers", () => {
    const { game, others } = tended();
    noPowers(game);
    const [robbed, taken] = others as [Holding, Holding];
    robbed.stores.ore = 20;
    robbed.raid = { lands: game.tick, strength: 500 };
    taken.raid = { lands: game.tick, strength: 500, by: "salvage" };
    const calm = robbed.stability;
    // Hopeless, but for luck.
    game.rng = seedRng("hopeless");
    const events = passRaids(game, 0.001);
    expect(ofType(events, "raid")).toMatchObject([{ held: false, lost: { ore: 10 } }]);
    expect(robbed.stability).toBeLessThan(calm);
    expect(game.domains).toMatchObject([{ island: taken.island, by: "salvage" }]);
  });

  it("wants no supplies brought", () => {
    const { game, others } = tended();
    const short = () => {
      const depot = depotOn(game, others[0].island);
      return depot && shortOf(game, depot, "provisions");
    };
    expect(short()).toBeLessThanOrEqual(0);
    game.offices.open = [];
    expect(short()).toBeGreaterThan(0);
  });
});

describe("paying for an office", () => {
  it("costs what it says each day, for each, in whole coins", () => {
    const { game } = tended(1000, idle);
    const before = game.coin;
    pass(game, 10);
    expect(before - game.coin).toBe(10 * OFFICE.coin);
    expect(officeBill(game)).toBe(OFFICE.coin);
  });

  it("comes out of what its islands send, which is as much for each that is working", () => {
    const { game, others } = tended(1000);
    const made = (days: number) => {
      const before = game.coin;
      pass(game, days);
      return (game.coin - before) / days;
    };
    expect(made(10)).toBe(REGION.hold * OFFICE.dues - OFFICE.coin);
    expect(tithesOf(game)).toBe(REGION.hold * OFFICE.dues);
    Object.assign(others[0], { ...idle, since: game.tick });
    expect(made(2)).toBe((REGION.hold - 1) * OFFICE.dues - OFFICE.coin);
    expect(tithesOf(game)).toBe((REGION.hold - 1) * OFFICE.dues);
    // Nobody anywhere else sends a thing, and nor does anybody once it is shut.
    game.offices.open = [];
    game.coin = 0;
    expect([made(1), tithesOf(game)]).toEqual([0, 0]);
  });

  it("never shuts for want of coin while they send enough", () => {
    const { game, id } = tended();
    game.coin = 0;
    expect(ofType(pass(game, 3), "office-shut")).toEqual([]);
    expect(game.offices.open).toEqual([id]);
    expect(payLasts(game)).toBe(Number.POSITIVE_INFINITY);
  });

  it("costs nothing before it opens, which takes a day's pay in hand", () => {
    const { game, id } = region(OFFICE.coin - 1);
    pass(game, 1);
    expect([game.coin, game.offices.open]).toEqual([OFFICE.coin - 1, []]);
    expect(whyShut(game, id)).toBe("coin");
    game.coin++;
    expect(ofType(pass(game, 0.01), "office-open")).toEqual([{ type: "office-open", region: id }]);
    expect(whyShut(game, id)).toBeNull();
  });

  it("a second one takes a day's pay for both", () => {
    const { game } = tended(1000, idle);
    const far = islandsOut(game, "middling")
      .slice(0, REGION.hold)
      .map((i) => hold(game, i));
    (far[0] as Holding).buildings.push("office");
    game.coin = 2 * OFFICE.coin - 1;
    pass(game, 0.01);
    expect(game.offices.open).toHaveLength(1);
    game.coin = 2 * OFFICE.coin;
    pass(game, 0.01);
    expect(game.offices.open).toHaveLength(2);
  });

  it("says once a day that it is running out, from days before it does", () => {
    const { game, id } = tended(8 * OFFICE.coin, idle);
    const said: number[] = [];
    let shut = 0;
    while (shut === 0 && game.tick < ticksIn(20)) {
      const events = pass(game, 0.05);
      const at = game.tick / ticksIn(1);
      for (const { days } of ofType(events, "office-pay")) {
        said.push(at);
        expect(days).toBeLessThan(OFFICE.warns);
      }
      const [end] = ofType(events, "office-shut");
      if (!end) continue;
      expect(end).toEqual({ type: "office-shut", region: id, why: "coin" });
      shut = at;
    }
    expect(shut).toBeCloseTo(8, 0);
    expect(shut - (said[0] as number)).toBeGreaterThan(OFFICE.warns - 1);
    expect(said.length).toBeGreaterThanOrEqual(OFFICE.warns - 1);
    expect(said.length).toBeLessThanOrEqual(OFFICE.warns + 1);
    // Once it has shut there is nothing to run out of, though there still isn't the coin to open it.
    expect(officeBill(game)).toBe(OFFICE.coin);
    expect(officePay(game)).toBe(0);
    expect(ofType(pass(game, 3), "office-pay")).toEqual([]);
  });

  it("says nothing of it while there is plenty", () => {
    const { game } = tended((OFFICE.warns + 5) * OFFICE.coin, idle);
    expect(pass(game, 4)).toEqual([]);
  });

  it("knows how long there is coin for, wages and tithes and all", () => {
    const { game } = tended(300, idle);
    expect(payLasts(game)).toBeCloseTo(300 / OFFICE.coin);
    commission(game, game.home);
    const paid = payLasts(game);
    expect(paid).toBeLessThan(300 / OFFICE.coin);
    game.captains = [];
    const [island] = islandsOut(game, "hard");
    hold(game, island as number);
    game.world.ports = newGame("upkeep").world.ports.slice(0, 1);
    Object.assign(game.world.ports[0] ?? {}, { island });
    expect(payLasts(game)).toBeCloseTo(300 / (OFFICE.coin - SUPPLY.tithe));
  });

  it("counts tribute, and what the machine pays", () => {
    const { game } = tended(300, idle);
    const { terms } = powerOf(game, "bureau");
    terms.tribute = { by: "you", coin: 6, until: ticksIn(10) };
    expect(payLasts(game)).toBeCloseTo(300 / (OFFICE.coin + 6));
    terms.tribute = { by: "them", coin: 1, until: ticksIn(10) };
    expect(payLasts(game)).toBeCloseTo(300 / (OFFICE.coin - 1));
    terms.tribute = null;
    settle(game, "slow");
    expect(tithesOf(game)).toBe(0);
    settle(game, "keep");
    expect(tithesOf(game)).toBe(ANSWERS.keep.coin);
    expect(payLasts(game)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("an office that stops", () => {
  const ways: [string, (at: ReturnType<typeof tended>) => void][] = [
    [
      "coin",
      ({ game, holdings }) => {
        game.coin = 0;
        for (const h of holdings) Object.assign(h, { ...idle, since: game.tick });
      },
    ],
    ["unrest", ({ seat }) => Object.assign(seat, { stage: "unrest", stability: 10 })],
    [
      "region",
      ({ others }) => {
        for (const h of others) Object.assign(h, { stage: "unrest", stability: 10 });
      },
    ],
    ["lost", ({ game, seat }) => obey(game, { type: "abandon", island: seat.island })],
  ];

  it.each(ways)("says so at once, and why: %s", (why, stop) => {
    // One more than it takes, so that losing one doesn't lose the region.
    const at = tended(1000, { garrison: 2 }, REGION.hold + 1);
    const { game, id, others } = at;
    pass(game, 40);
    if (why === "region") expect(controls(game, id)).toBe(true);
    stop(at);
    // Long enough for a coin to come due.
    const soon = 1.1 / OFFICE.coin;
    const events = pass(game, soon);
    expect(ofType(events, "office-shut")).toEqual([{ type: "office-shut", region: id, why }]);
    expect(game.offices.open).toEqual([]);
    expect(whyShut(game, id)).toBe(why);
    // It counts from now: nobody has been away for forty days.
    for (const h of others) expect(game.tick - h.visited).toBeLessThanOrEqual(ticksIn(soon));
  });

  it("opens again when it can", () => {
    const { game, seat, id } = tended();
    Object.assign(seat, { stage: "unrest", stability: 10 });
    expect(ofType(pass(game, 0.01), "office-shut")).toHaveLength(1);
    Object.assign(seat, { stage: "calm", stability: 80 });
    expect(ofType(pass(game, 0.01), "office-open")).toEqual([{ type: "office-open", region: id }]);
  });

  it("leaves its islands as if the player had fed and visited them all a moment ago", () => {
    const { game, seat, others } = tended();
    pass(game, 60);
    const [left] = others;
    obey(game, { type: "abandon", island: seat.island });
    pass(game, 0.2);
    const from = game.tick;
    // Beside it, one that the player has really just left, with as much to eat.
    const twin = hold(game, islandsOut(game, "easy")[REGION.hold] as number, {
      ...{ garrison: left.garrison, stability: left.stability, visited: left.visited },
      ...{ meal: left.meal, since: left.since, warned: left.warned },
    });
    const ends = new Map<number, number>();
    const hungry = new Map<number, number>();
    for (let i = 0; i < 400 && ends.size < 2; i++) {
      const days = (game.tick - from) / ticksIn(1);
      for (const e of pass(game, 0.05)) {
        if (e.type === "holding-hungry" && !hungry.has(e.island)) hungry.set(e.island, days);
        if (e.type === "holding-lost" && [left.island, twin.island].includes(e.island))
          ends.set(e.island, days);
      }
    }
    const [end, other] = [ends.get(left.island) ?? 0, ends.get(twin.island) ?? 0];
    expect(end).toBeCloseTo(other, 1);
    // Told that it is hungry within a day or so, and days to do something about it.
    expect(hungry.get(left.island)).toBeGreaterThan(0.3);
    expect(end - (hungry.get(left.island) ?? 0)).toBeGreaterThan(6);
  });
});

describe("the moment an office opens or shuts", () => {
  /** What one step does to an island elsewhere, with as many held as can be minded with ease, and more. */
  const stepWith = (at: ReturnType<typeof region>) => {
    const { game, id } = at;
    const free = game.world.islands.filter(
      (i) => i.id !== game.home && i.region !== id && i.region !== 0,
    );
    const [held] = free.slice(0, 6).map((i) => hold(game, i.id, { meal: 1 })) as [Holding];
    const { stretched: _, ...rest } = forces(game, held);
    const net = Object.values(rest).reduce((sum, by) => sum + by, 0);
    expect(net).toBeLessThan(0);
    const was = held.stability;
    const events = pass(game, 0.5 / DAY_SECONDS);
    return { events, share: (held.stability - was) / ((net * 0.5) / DAY_SECONDS) };
  };

  it("eases the others at once, or strains them at once", () => {
    const opens = region();
    const { events, share } = stepWith(opens);
    expect(ofType(events, "office-open")).toHaveLength(1);
    expect(share).toBeCloseTo(1, 4);

    const shuts = tended();
    Object.assign(shuts.seat, { stage: "unrest", stability: 10 });
    const shut = stepWith(shuts);
    expect(ofType(shut.events, "office-shut")).toHaveLength(1);
    expect(strainOn(shuts.game)).toBeGreaterThan(0);
    expect(shut.share).toBeCloseTo(1 + strainOn(shuts.game), 4);
  });
});

describe("looking ahead with an office", () => {
  it("sees nothing coming while there is always pay", () => {
    const { game, others } = tended(1e6);
    expect(daysLeft(game, others[0])).toBeNull();
  });

  it.each([
    ["when the pay runs out", 5 * OFFICE.coin, idle],
    ["soon after that, in unhappier places", 2 * OFFICE.coin, { ...idle, stability: 19 }],
  ])("is right about losing it %s", (_, coin, some) => {
    const { game, others } = tended(coin, { garrison: 2, stability: 70, ...some });
    const seen = daysLeft(game, others[0]);
    const before = game.tick;
    while (game.holdings.includes(others[0]) && game.tick - before < ticksIn(60)) pass(game, 0.1);
    const days = (game.tick - before) / ticksIn(1);
    expect(Math.abs((seen ?? 0) - days)).toBeLessThan(0.6);
  });

  it("counts the islands that it looked after as the player's to mind once it closes", () => {
    const seen = (elsewhere: number) => {
      const at = tended(2 * OFFICE.coin, { ...idle, garrison: 2 }, 5);
      const { game, id } = at;
      const free = game.world.islands.filter(
        (i) => i.id !== game.home && i.region !== id && i.region !== 0,
      );
      for (const { id } of free.slice(0, elsewhere)) hold(game, id, { garrison: 9 });
      return { ...at, days: daysLeft(game, at.others[0]) as number };
    };
    // As many as can be minded with ease, while the office has the rest.
    const [alone, six] = [seen(0), seen(6)];
    expect(strainOn(six.game)).toBe(0);
    expect(six.days).toBeLessThan(alone.days - 0.2);
    const { game, others, days } = six;
    const from = game.tick;
    while (game.holdings.includes(others[0]) && game.tick - from < ticksIn(60)) pass(game, 0.1);
    expect(Math.abs((game.tick - from) / ticksIn(1) - days)).toBeLessThan(0.3);
  });

  it("sees the office go with the island it is on", () => {
    const { game, seat } = tended(1e6, {
      garrison: 0,
      how: "force",
      stability: 20,
      stage: "raids",
    });
    // Everything but the office is against it.
    seat.since = game.tick;
    const events = daysLeft(game, seat);
    expect(events).toBeNull();
    seat.stage = "unrest";
    expect(daysLeft(game, seat)).not.toBeNull();
  });

  it("says no more than the truth about an office that has just gone", () => {
    const { game, seat, others } = tended(1000, { garrison: 2 }, REGION.hold + 1);
    expect(forces(game, others[0]).fed).toBe(STABILITY.fed);
    others[0].meal = 1;
    obey(game, { type: "abandon", island: seat.island });
    expect(officeIn(game, regionOf(game, seat.island))).toBeNull();
    expect(forces(game, others[0]).hungry).toBe(STABILITY.hungry);
  });
});
