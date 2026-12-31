import { describe, expect, it } from "vitest";
import { BUILDINGS, CLAIM, GUARD, STABILITY, SUPPLY } from "../../src/content/holdings";
import { DAY_SECONDS } from "../../src/content/tuning";
import { xpFor } from "../../src/sim/experience";
import { type Game, step } from "../../src/sim/game";
import { regionOf } from "../../src/sim/regions";
import {
  appetiteOf,
  daysLeft,
  type Force,
  forcesOn,
  isHungry,
  islandsMinded,
  troubleOn,
} from "../../src/sim/stability";
import { type Holding, ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { OLD_BAND } from "../helpers/difficulty";
import { anchorBy, ofType } from "../helpers/game";
import { tended } from "../helpers/offices";
import { addSite, bareGame, firstOut, hold, islandsOut, pass } from "../helpers/upkeep";

const forceOf = (game: Game, holding: Holding, what: Force["what"]) =>
  forcesOn(game, holding).find((f) => f.what === what)?.by;
const driftOn = (game: Game, holding: Holding) =>
  forcesOn(game, holding).reduce((sum, f) => sum + f.by, 0);
/** What it needs to feel safe, and to eat for a week. */
const ready = (ring: "inner" | "middle" | "rim") => ({
  garrison: GUARD[OLD_BAND[ring]],
  food: Math.ceil(7 * (SUPPLY.island + SUPPLY.hand * GUARD[OLD_BAND[ring]])),
});

/** A game in which one island is held. */
function holding(
  some: Partial<Holding> = {},
  food = 0,
  ring: "inner" | "middle" | "rim" = "inner",
) {
  const game = bareGame();
  const held = hold(game, firstOut(game, ring), some);
  held.stores.provisions = food;
  return { game, held };
}

/** Islands to hold as well, none of them where holding them would help this one. */
const elsewhere = (game: Game, { island }: Holding) =>
  game.world.islands.filter(
    (i) => i.id !== game.home && i.region !== regionOf(game, island) && i.region !== 0,
  );

/** Days until it is lost, by running the clock. */
function lost(game: Game, held: Holding, most = 30): number | null {
  const from = game.tick;
  for (let d = 0; d < most; d += 0.25) {
    const events = pass(game, 0.25);
    if (ofType(events, "holding-lost").length === 0) continue;
    expect(game.holdings).not.toContain(held);
    return (game.tick - from) / ticksIn(1);
  }
  return null;
}

describe("what moves an island's stability", () => {
  it("is food, or the lack of it", () => {
    const { game, held } = holding({}, 1);
    expect(forceOf(game, held, "fed")).toBe(STABILITY.fed);
    held.stores.provisions = 0;
    held.meal = 1;
    expect(forceOf(game, held, "hungry")).toBe(STABILITY.hungry);
    expect(forceOf(game, held, "fed")).toBeUndefined();
  });

  it("is being visited, then being forgotten a little more every day, down to a limit", () => {
    const { game, held } = holding();
    const once = (days: number) => {
      game.tick = held.visited + ticksIn(days);
      return forceOf(game, held, "visited") ?? forceOf(game, held, "forgotten");
    };
    expect(once(STABILITY.lately)).toBe(STABILITY.visited);
    expect(once(STABILITY.lately + 0.5)).toBe(STABILITY.each);
    expect(once(STABILITY.lately + 1.5)).toBe(2 * STABILITY.each);
    expect(once(STABILITY.lately + 40)).toBe(STABILITY.forgotten);
    held.buildings = ["hall"];
    expect(once(STABILITY.lately + 40)).toBe(STABILITY.visited);
  });

  it.each(["inner", "middle", "rim"] as const)("is enough hands for the %s ring", (ring) => {
    const { game, held } = holding({ garrison: GUARD[OLD_BAND[ring]] }, 0, ring);
    expect(forceOf(game, held, "guarded")).toBe(STABILITY.guarded);
    held.garrison--;
    expect(forceOf(game, held, "bare")).toBe(STABILITY.bare);
  });

  it("counts every hand twice behind a fort", () => {
    const { game, held } = holding({ garrison: GUARD.hard / 2 }, 0, "rim");
    expect(forceOf(game, held, "bare")).toBe(STABILITY.bare);
    held.buildings = ["fort"];
    expect(forceOf(game, held, "guarded")).toBe(STABILITY.guarded);
  });

  it("is resentment, for a while, if it was taken by force", () => {
    const { game, held } = holding({ how: "force" });
    expect(forceOf(game, held, "resentful")).toBe(STABILITY.resentful);
    game.tick += ticksIn(STABILITY.resents);
    expect(forceOf(game, held, "resentful")).toBeUndefined();
    held.how = "agreement";
    held.since = game.tick;
    expect(forceOf(game, held, "resentful")).toBeUndefined();
  });

  it("adds up to what stability does in a day, within its limits", () => {
    const { game, held } = holding({ stability: 60, how: "force" }, 9);
    const drift = driftOn(game, held);
    expect(forcesOn(game, held)).toHaveLength(4);
    pass(game, 1);
    expect(held.stability).toBeCloseTo(60 + drift, 6);
    Object.assign(held, { how: "agreement", garrison: 2 });
    held.stability = STABILITY.max - 0.001;
    pass(game, 0.1);
    expect(held.stability).toBe(STABILITY.max);
  });

  it("is worse for a loss where the player holds too many, and by more for each", () => {
    const { game, held } = holding({ meal: 1 });
    const islands = elsewhere(game, held);
    const net = () => forcesOn(game, held).reduce((sum, f) => sum + f.by, 0);
    const alone = net();
    expect(alone).toBeLessThan(0);
    const holdMore = (n: number) => {
      for (const { id } of islands.splice(0, n)) hold(game, id, { garrison: 9 });
    };
    // Level 1 is good for six.
    expect(islandsMinded(game)).toEqual({ held: 1, most: 6 });
    holdMore(5);
    expect(net()).toBe(alone);
    expect(forceOf(game, held, "stretched")).toBeUndefined();
    holdMore(1);
    expect(islandsMinded(game)).toEqual({ held: 7, most: 6 });
    expect(forceOf(game, held, "stretched")).toBeCloseTo(alone * 0.03, 9);
    expect(net()).toBeCloseTo(alone * 1.03, 9);
    holdMore(1);
    expect(net()).toBeCloseTo(alone * 1.06, 9);
    // What the game does is what it says.
    const was = held.stability;
    pass(game, 0.5);
    expect(held.stability).toBeCloseTo(was + (alone * 1.06) / 2, 6);
    // A higher level has room for more of them,
    game.xp = xpFor(2);
    expect(islandsMinded(game)).toEqual({ held: 8, most: 8 });
    expect(net()).toBeCloseTo(alone, 9);
    // and there is an end to it, however many there are.
    game.xp = 0;
    holdMore(40);
    expect(net()).toBeCloseTo(alone * 1.45, 9);
  });

  it("isn't, on an island that is well kept, or that an office looks after", () => {
    const { game, held } = holding(ready("inner"), 90);
    const others = elsewhere(game, held);
    for (const { id } of others.slice(0, 20)) hold(game, id, { garrison: 9 });
    // It is gaining, and none of the others being there changes that.
    const kept = driftOn(game, held);
    expect(kept).toBeGreaterThan(0);
    expect(forceOf(game, held, "stretched")).toBeUndefined();
    Object.assign(held, { meal: 1 }).stores.provisions = 0;
    expect(forceOf(game, held, "stretched")).toBeLessThan(0);
  });

  it("doesn't count islands that an office looks after, and none of those goes downhill", () => {
    const { game, seat, others, id } = tended();
    expect(game.holdings.length).toBeGreaterThan(1);
    expect(islandsMinded(game).held).toBe(0);
    for (const { id: more } of elsewhere(game, seat).slice(0, 20)) hold(game, more);
    expect(islandsMinded(game).held).toBe(20);
    // As badly off as one can be there.
    const [worst] = others as [Holding];
    Object.assign(worst, { garrison: 0, how: "force", since: game.tick, visited: 0, meal: 0 });
    pass(game, 0.1);
    expect(driftOn(game, worst)).toBeGreaterThan(0);
    expect(forceOf(game, worst, "stretched")).toBeUndefined();
    game.offices.open = game.offices.open.filter((region) => region !== id);
    expect(islandsMinded(game).held).toBe(game.holdings.length);
  });

  it("never blames the number of islands, which only makes something else worse", () => {
    const { game, held } = holding({ how: "force", meal: 1 });
    // Long forgotten, with a garden that doesn't quite feed them.
    held.visited = game.tick - ticksIn(40);
    addSite(game, held.island, "garden");
    for (let i = 0; i < 7; i++) addSite(game, held.island, "timber");
    const others = elsewhere(game, held);
    for (const { id } of others.slice(0, 40)) hold(game, id);
    const stretched = forceOf(game, held, "stretched") ?? 0;
    const worst = Math.min(
      ...forcesOn(game, held)
        .filter((f) => f.what !== "stretched")
        .map((f) => f.by),
    );
    // It is the biggest number there, and still not the reason.
    expect(stretched).toBeLessThan(worst);
    expect(troubleOn(game, held)?.what).not.toBe("stretched");
  });

  it("is counted when looking ahead, when an office is about to close as well", () => {
    const left = (more: number) => {
      const { game, held } = holding();
      const others = elsewhere(game, held);
      for (const { id } of others.slice(0, more)) hold(game, id, { garrison: 9 });
      return { days: daysLeft(game, held) as number, game, held };
    };
    const [few, many] = [left(1), left(30)];
    expect(many.days).toBeLessThan(few.days);
    // As long as that says it is, if nothing changes.
    expect(lost(many.game, many.held)).toBeCloseTo(many.days, 0);
  });

  it("can name the worst of what is wrong", () => {
    const { game, held } = holding({ garrison: 2 }, 5);
    expect(troubleOn(game, held)).toBeNull();
    held.garrison = 0;
    expect(troubleOn(game, held)?.what).toBe("bare");
    Object.assign(held, { meal: 1 }).stores.provisions = 0;
    expect(troubleOn(game, held)?.what).toBe("hungry");
  });

  it("takes being anchored there as a visit, and sailing by as nothing", () => {
    const { game, held } = holding();
    anchorBy(game, islandById(game.world, held.island));
    pass(game, 0.1);
    expect(held.visited).toBe(game.tick);
    const left = game.tick;
    game.ship.anchored = false;
    pass(game, 0.1);
    expect(held.visited).toBe(left);
  });
});

describe("feeding an island", () => {
  it("takes what the place and its hands eat, a whole provision at a time", () => {
    const { game, held } = holding({ garrison: 4 }, 30);
    const { perDay } = appetiteOf(game, held);
    expect(perDay).toBeCloseTo(SUPPLY.island + 4 * SUPPLY.hand, 9);
    pass(game, 5);
    const eaten = 30 - held.stores.provisions;
    expect(Number.isInteger(eaten)).toBe(true);
    expect(eaten + held.meal).toBeCloseTo(5 * perDay, 6);
  });

  it("lasts as long as it says, then goes hungry and says so once", () => {
    const { game, held } = holding({ garrison: 2 }, 3);
    const { lasts } = appetiteOf(game, held);
    expect(ofType(pass(game, lasts - 0.05), "holding-hungry")).toHaveLength(0);
    const events = pass(game, 1);
    expect(ofType(events, "holding-hungry")).toEqual([
      { type: "holding-hungry", island: held.island },
    ]);
    expect(isHungry(held)).toBe(true);
    expect(appetiteOf(game, held).lasts).toBe(0);
  });

  it("stops being hungry as soon as there is food, and can run out again", () => {
    const { game, held } = holding({ meal: 1 });
    expect(isHungry(held)).toBe(true);
    held.stores.provisions = 1;
    expect(isHungry(held)).toBe(false);
    expect(ofType(pass(game, 2), "holding-hungry")).toHaveLength(1);
  });

  it("owes nothing for the time it went without", () => {
    const { game, held } = holding({ garrison: 2 });
    pass(game, 4);
    held.stores.provisions = 3;
    const { lasts } = appetiteOf(game, held);
    expect(lasts).toBeCloseTo(3 / appetiteOf(game, held).perDay, 9);
    pass(game, lasts - 0.05);
    expect(isHungry(held)).toBe(false);
  });

  it("says so at most once every two days, but doesn't let it pass in silence", () => {
    const { game, held } = holding({ garrison: 2 });
    const said: number[] = [];
    for (let i = 0; i < 480 * 5; i++) {
      // Somebody keeps bringing one, and then stops.
      if (i < 480 * 2 && isHungry(held)) held.stores.provisions = 1;
      if (ofType(pass(game, 1 / 480), "holding-hungry").length > 0) said.push(game.tick);
    }
    expect(said).toHaveLength(2);
    expect((said[1] as number) - (said[0] as number)).toBe(ticksIn(STABILITY.nags));
  });

  it("starts with what its garden grows, which goes to the stores only once all are fed", () => {
    const { game, held } = holding({ garrison: 0 });
    addSite(game, held.island, "garden");
    const spare = SUPPLY.makes - appetiteOf(game, held).perDay;
    expect(spare).toBeGreaterThan(0);
    expect(appetiteOf(game, held).lasts).toBe(Number.POSITIVE_INFINITY);
    pass(game, 4.5);
    expect(held.stores.provisions).toBe(Math.floor(4.5 * spare));
    held.garrison = 4;
    const { perDay, grows, lasts } = appetiteOf(game, held);
    expect(grows).toBe(SUPPLY.makes);
    const eaten = held.stores.provisions + 1 - held.meal;
    expect(lasts).toBeCloseTo(eaten / (perDay - SUPPLY.makes), 9);
    expect(ofType(pass(game, lasts - 0.05), "holding-hungry")).toHaveLength(0);
    expect(ofType(pass(game, 0.1), "holding-hungry")).toHaveLength(1);
  });

  it("never goes wrong where the garden is enough, even with a meal nearly due", () => {
    const { game, held } = holding({ garrison: 1, meal: 0.99, buildings: ["hall"] });
    addSite(game, held.island, "garden");
    const events = pass(game, 12);
    expect(ofType(events, "holding-hungry")).toHaveLength(0);
    expect(forceOf(game, held, "hungry")).toBeUndefined();
  });

  it("leaves it hungry only for what its garden can't cover", () => {
    const { game, held } = holding({ garrison: 3, meal: 1 });
    const alone = holding({ garrison: 3, meal: 1, stability: STABILITY.falls.raids - 1 });
    addSite(alone.game, alone.held.island, "garden");
    // Nobody tends the garden with raiders about.
    expect(forceOf(alone.game, alone.held, "hungry")).toBe(STABILITY.hungry);
    addSite(game, held.island, "garden");
    const short = 1 - SUPPLY.makes / appetiteOf(game, held).perDay;
    expect(forceOf(game, held, "hungry")).toBeCloseTo(STABILITY.hungry * short, 9);
    expect(forceOf(game, held, "fed")).toBeCloseTo(STABILITY.fed * (1 - short), 9);
    const drift = driftOn(game, held);
    // Hungry the whole time, and told once.
    expect(ofType(pass(game, 4), "holding-hungry")).toHaveLength(1);
    expect(held.stability).toBeCloseTo(75 + 4 * drift, 6);
    expect(held.stores.provisions).toBe(0);
  });

  it("takes about a skiff-load every ten days for three islands", () => {
    const { game, held } = holding({ garrison: GUARD.easy });
    const load = 3 * 10 * appetiteOf(game, held).perDay;
    expect(load).toBeGreaterThan(32);
    expect(load).toBeLessThan(48);
  });
});

describe("what an island makes", () => {
  it("is what its sites give, at a steady rate", () => {
    const { game, held } = holding({ garrison: 2 }, 10);
    addSite(game, held.island, "ore");
    pass(game, 5.1);
    expect(held.stores.ore).toBe(Math.floor(5.1 * SUPPLY.makes));
    expect(held.stores.timber).toBe(0);
  });

  it("is shared out evenly where there is more than one site", () => {
    const { game, held } = holding({ garrison: 2 }, 10);
    addSite(game, held.island, "ore");
    addSite(game, held.island, "timber");
    pass(game, 5.1);
    expect(held.stores.ore + held.stores.timber).toBe(6);
    expect(held.stores.ore).toBe(held.stores.timber);
  });

  it("goes to the stores even beside a garden that can't feed everybody, and food doesn't", () => {
    const { game, held } = holding({ garrison: 6 }, 12);
    held.stores.ore = 20;
    addSite(game, held.island, "garden");
    addSite(game, held.island, "ore");
    const { perDay, grows } = appetiteOf(game, held);
    expect(grows).toBeCloseTo(SUPPLY.makes / 2, 9);
    pass(game, 5.1);
    expect(held.stores.ore).toBe(20 + Math.floor((5.1 * SUPPLY.makes) / 2));
    expect(12 - held.stores.provisions + held.meal).toBeCloseTo(5.1 * (perDay - grows), 6);
  });

  it("stops when there is no more room, which a storehouse adds to", () => {
    const { game, held } = holding({ garrison: 2 }, 10);
    addSite(game, held.island, "ore");
    held.stores.ore = SUPPLY.room - 1;
    pass(game, 3);
    expect(held.stores.ore).toBe(SUPPLY.room);
    held.buildings = ["storehouse"];
    pass(game, 1);
    expect(held.stores.ore).toBeGreaterThan(SUPPLY.room);
    held.stores.ore = SUPPLY.storehouse;
    pass(game, 1);
    expect(held.stores.ore).toBe(SUPPLY.storehouse);
  });

  it.each([
    ["below the line", { stability: STABILITY.falls.raids - 1 }],
    ["until raids are over", { stability: STABILITY.falls.raids + 1, stage: "raids" }],
    ["in unrest", { stability: 5, stage: "unrest" }],
  ] as const)("is nothing at all %s", (_, some) => {
    const { game, held } = holding({ ...some, garrison: 1 }, 9);
    addSite(game, held.island, "ore");
    const port = { makes: [], lacks: [], stock: held.stores, usual: held.stores, goodwill: 50 };
    game.world.ports = [{ island: held.island, ...port }];
    const before = game.coin;
    pass(game, 1);
    expect(held.stores.ore).toBe(0);
    expect(game.coin).toBe(before);
  });

  it("is coin, in whole ones, if it has a port", () => {
    const { game, held } = holding({}, 9);
    const before = game.coin;
    pass(game, 2);
    expect(game.coin).toBe(before);
    const port = { makes: [], lacks: [], stock: held.stores, usual: held.stores, goodwill: 50 };
    game.world.ports = [{ island: held.island, ...port }];
    pass(game, 2);
    expect(game.coin).toBe(before + 2 * SUPPLY.tithe);
  });

  it("is buildings and workshop goods, when they are ready", () => {
    const { game, held } = holding({}, 9);
    held.building = { id: "fort", ready: game.tick + ticksIn(BUILDINGS.fort.days) };
    held.jobs = [{ recipe: "planks", ticks: ticksIn(0.4) }];
    expect(ofType(pass(game, 0.3), "made-at")).toEqual([]);
    const early = pass(game, 1);
    expect(ofType(early, "made-at")).toEqual([
      { type: "made-at", island: held.island, recipe: "planks" },
    ]);
    expect(held.stores.planks).toBe(4);
    expect(held.jobs).toEqual([]);
    expect(held.buildings).toEqual([]);
    expect(ofType(pass(game, 0.8), "built")).toEqual([
      { type: "built", island: held.island, building: "fort" },
    ]);
    expect(held.buildings).toEqual(["fort"]);
    expect(held.building).toBeNull();
  });

  it("isn't gear, which waits for a ship", () => {
    const { game, held } = holding({}, 9);
    held.jobs = [{ recipe: "sails", ticks: 1 }];
    expect(ofType(pass(game, 0.1), "made-at")).toHaveLength(0);
    expect(held.jobs).toEqual([{ recipe: "sails", ticks: 0 }]);
  });
});

describe("warnings", () => {
  it("come once for each stage on the way down, and once on the way up", () => {
    const { game, held } = holding({ garrison: 2, stability: 58 }, 30);
    pass(game, STABILITY.notice);
    held.stability = STABILITY.falls.grumbling - 1;
    expect(ofType(pass(game, 1), "stage")).toEqual([
      { type: "stage", island: held.island, stage: "grumbling", worse: true },
    ]);
    held.stability = STABILITY.falls.grumbling + STABILITY.relief - 0.5;
    expect(ofType(pass(game, 0.05), "stage")).toEqual([]);
    expect(ofType(pass(game, 1), "stage")).toEqual([
      { type: "stage", island: held.island, stage: "calm", worse: false },
    ]);
    expect(held.stage).toBe("calm");
  });

  it("are all given, a while apart, however fast it falls", () => {
    const { game, held } = holding();
    pass(game, 1);
    held.stability = 0.5; // a very bad raid
    const told: { what: string; at: number }[] = [];
    for (let i = 0; i < 2000 && game.holdings.length > 0; i++)
      for (const e of pass(game, 1 / 480)) {
        if (e.type === "stage") told.push({ what: e.stage, at: game.tick });
        if (e.type === "holding-lost") told.push({ what: "lost", at: game.tick });
      }
    expect(told.map((t) => t.what)).toEqual(["grumbling", "raids", "unrest", "lost"]);
    for (const [i, { at }] of told.slice(1).entries())
      expect(at - (told[i]?.at ?? 0)).toBeGreaterThanOrEqual(ticksIn(STABILITY.notice));
    // Long enough to sail there from the next region and do something about it.
    expect(STABILITY.notice * DAY_SECONDS).toBeGreaterThanOrEqual(150);
  });

  it("stop at the revolt, which takes the island and half the port's goodwill", () => {
    const { game, held } = holding({ stability: 0.01, stage: "unrest" });
    const port = { makes: [], lacks: [], stock: held.stores, usual: held.stores };
    const [, elsewhere] = islandsOut(game, "inner");
    game.world.ports = [
      { island: held.island, ...port, goodwill: 60 },
      { island: elsewhere as number, ...port, goodwill: 60 },
    ];
    held.meal = 1;
    expect(ofType(pass(game, 1), "holding-lost")).toEqual([
      { type: "holding-lost", island: held.island, why: "revolt" },
    ]);
    expect(game.holdings).toEqual([]);
    expect(game.world.ports.map((p) => p.goodwill)).toEqual([30, 60]);
    // Nor will they have the player straight back.
    expect(game.wary.map((w) => w.island)).toEqual([held.island]);
    expect((game.wary[0]?.until ?? 0) - game.tick).toBeGreaterThan(ticksIn(CLAIM.wary - 1));
  });

  it("don't make a port that dislikes you think better of you", () => {
    const { game, held } = holding({ stability: 0.01, stage: "unrest", meal: 1 });
    const port = { makes: [], lacks: [], stock: held.stores, usual: held.stores };
    game.world.ports = [{ island: held.island, ...port, goodwill: -40 }];
    expect(ofType(pass(game, 1), "holding-lost")).toHaveLength(1);
    expect(game.world.ports[0]?.goodwill).toBe(-40);
  });

  it("happen in the game itself, not only here", () => {
    const { game, held } = holding({ stability: 54 });
    game.tick += ticksIn(1);
    const events = Array.from({ length: 30 }, () => step(game, [])).flat();
    expect(ofType(events, "stage")).toHaveLength(1);
    expect(held.stage).toBe("grumbling");
  });
});

describe("how long an island lasts", () => {
  const RINGS = ["inner", "middle", "rim"] as const;

  it.each(RINGS)("rises slowly when looked after, in the %s ring", (ring) => {
    const { garrison, food } = ready(ring);
    const { game, held } = holding({ garrison }, food, ring);
    expect(driftOn(game, held)).toBeLessThan(6);
    for (let i = 0; i < 3; i++) {
      const before = held.stability;
      pass(game, 4.9);
      expect(held.stability).toBeGreaterThan(Math.min(before + 5, STABILITY.max - 1));
      Object.assign(held, { visited: game.tick }).stores.provisions = food;
    }
  });

  it.each(RINGS)("is 9 to 13 days with a week's food and nobody coming, in the %s ring", (ring) => {
    const { garrison, food } = ready(ring);
    const { game, held } = holding({ garrison }, food, ring);
    const days = lost(game, held);
    expect(days).toBeGreaterThan(9);
    expect(days).toBeLessThan(13);
  });

  it("is 4 to 6 days for an outpost with one hand and no food", () => {
    const start = { how: "outpost", garrison: 1, stability: STABILITY.start.outpost } as const;
    const { game, held } = holding(start);
    const days = lost(game, held);
    expect(days).toBeGreaterThan(4);
    expect(days).toBeLessThan(6);
  });

  const taken = { how: "force", stage: "raids", stability: STABILITY.start.force } as const;

  it.each([0, GUARD.easy])(
    "is 3 to 5 days if taken by force and left, with %i hands",
    (garrison) => {
      const { game, held } = holding({ ...taken, garrison });
      const days = lost(game, held);
      expect(days).toBeGreaterThan(3);
      expect(days).toBeLessThan(5);
    },
  );

  it("is for good if one taken by force is cared for", () => {
    const { garrison, food } = ready("inner");
    const { game, held } = holding({ ...taken, garrison }, food);
    pass(game, 4.9);
    held.visited = game.tick;
    pass(game, 2.1);
    expect(held.stability).toBeGreaterThan(STABILITY.start.force + 10);
  });
});

describe("seeing a loss coming", () => {
  const cases: [string, Partial<Holding>, number, (game: Game, held: Holding) => void][] = [
    ["food that runs out partway", { garrison: 2 }, 10, () => {}],
    ["no food at all", { garrison: 2 }, 0, () => {}],
    ["resentment that wears off", { how: "force", garrison: 2, stability: 80 }, 20, () => {}],
    ["a visit some time ago", { garrison: 2, visited: -ticksIn(6) }, 20, () => {}],
    ["a garden that nearly feeds it", { garrison: 4 }, 4, (g, h) => addSite(g, h.island, "garden")],
    [
      "a fort on its way",
      { building: { id: "fort", ready: ticksIn(2) }, garrison: 1 },
      9,
      () => {},
    ],
    ["warnings still to be given", { stability: 3 }, 0, () => {}],
    [
      "a region that goes with it",
      // Only the region was holding it up, and an island in unrest no longer counts toward one.
      { how: "force", stage: "raids", stability: 10, buildings: ["hall"] },
      999,
      (g, h) => {
        const others = islandsOut(g, "inner").filter((i) => i !== h.island);
        for (const id of others.slice(0, 2))
          hold(g, id, { buildings: ["hall"] }).stores.provisions = 999;
      },
    ],
  ];

  it.each(cases)("is right about %s", (_, some, food, prepare) => {
    const { game, held } = holding(some, food);
    prepare(game, held);
    const before = structuredClone(game);
    const seen = daysLeft(game, held);
    expect(game).toEqual(before);
    const days = lost(game, held);
    expect(days).not.toBeNull();
    expect(Math.abs((seen as number) - (days as number))).toBeLessThan(0.3);
  });

  it("sees nothing where nothing is coming", () => {
    const { game, held } = holding({ garrison: 2, buildings: ["hall"] }, 999);
    expect(daysLeft(game, held)).toBeNull();
    expect(lost(game, held, 60)).toBeNull();
  });

  it("thinks of the day you leave, even while you are still there", () => {
    const { game, held } = holding({ garrison: 2 }, 10);
    const seen = daysLeft(game, held);
    anchorBy(game, islandById(game.world, held.island));
    expect(daysLeft(game, held)).toBe(seen);
  });
});
