import { describe, expect, it } from "vitest";
import { endowRegions, keep, WANT } from "../../src/bot/campaign";
import { command, pantry, payroll, servedBy } from "../../src/bot/captains";
import { defend, mend, newLandlord, press, rule } from "../../src/bot/empire";
import { crewKept, daysBetween, dueIn, larderFor, note } from "../../src/bot/outlook";
import { ashore } from "../../src/bot/quay";
import { follow, type Progress } from "../../src/bot/reign";
import { GOOD_IDS, GOODS } from "../../src/content/goods";
import { BUILDINGS, CLAIM, OFFICE, REGION } from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import { capacity } from "../../src/sim/cargo";
import { type Game, type GameEvent, newGame, obey } from "../../src/sim/game";
import type { Port } from "../../src/sim/market";
import { controlled, regionOf } from "../../src/sim/regions";
import type { Ship } from "../../src/sim/sailing";
import { type Holding, ticksIn } from "../../src/sim/state";
import { type Island, islandById, type Region, regionAt } from "../../src/sim/world";
import { addBoat, meet } from "../helpers/fight";
import { layUp } from "../helpers/fleet";
import { anchorBy, anchorHome, noPowers, ordinaryWaters } from "../helpers/game";
import { tended } from "../helpers/offices";
import { gameInPort } from "../helpers/ports";
import { islandsWith } from "../helpers/powers";
import { commission } from "../helpers/routes";
import { addSite, bareGame, hold, islandsIn, islandsOut, pass } from "../helpers/upkeep";

/** Armed, well off and well manned, with the whole planet on the chart, in a ship that will do. */
function ready(game: Game): Game {
  Object.assign(game.ship, { kind: "sloop", gear: ["muskets", "sails", "hold"], hands: 12 });
  game.ship.hold.provisions = 30;
  for (const land of game.world.islands) land.seen = true;
  game.coin = 2000;
  return game;
}

function connect(game: Game) {
  for (const h of game.holdings)
    if (h.link === null)
      expect(obey(game, { type: "link", island: h.island, to: game.home })).toEqual([]);
}

/** What it sets out to put together next. */
function nextProject(game: Game) {
  connect(game);
  const me = newLandlord(WANT);
  rule(game, me);
  return me.project;
}

const content = { garrison: 6, stability: 90 };

/** Home's cluster takes so little to finish that it comes first. Not if nobody has seen it. */
function hideHomes(game: Game): void {
  for (const id of islandsIn(game, regionOf(game, game.home)))
    islandById(game.world, id).seen = false;
}

describe("what a campaign does next", () => {
  it("finishes the region it has most of, before any nearer island", () => {
    const game = ready(bareGame());
    hideHomes(game);
    const [first, second] = islandsOut(game, "easy") as [number, number];
    for (const id of [first, second]) hold(game, id, content).stores.provisions = 25;
    const project = nextProject(game);
    expect(project).toMatchObject({ what: "claim" });
    expect(regionOf(game, project?.island as number)).toBe(regionOf(game, first));
  });

  it("builds an office in a region as soon as it controls it, and at home for home's", () => {
    const game = ready(bareGame());
    const its = islandsOut(game, "easy").slice(0, REGION.hold);
    for (const id of its) hold(game, id, content).stores.provisions = 25;
    const project = nextProject(game);
    expect(project).toMatchObject({ what: "build", building: "office" });
    expect(its).toContain(project?.island);

    const other = ready(bareGame());
    for (const id of islandsIn(other, regionOf(other, other.home)).slice(0, REGION.hold - 1))
      hold(other, id, content).stores.provisions = 25;
    expect(nextProject(other)).toMatchObject({ building: "office", island: other.home });
  });

  it("puts off both when it couldn't pay for another", () => {
    const game = ready(bareGame());
    for (const id of islandsOut(game, "easy").slice(0, REGION.hold))
      hold(game, id, content).stores.provisions = 25;
    game.coin = OFFICE.coin;
    expect(nextProject(game)).not.toMatchObject({ building: "office" });
  });
});

describe("how far a campaign got", () => {
  it("counts the first day with so many regions, and the day of the answer", () => {
    const progress: Progress = { regions: [], answered: null };
    const won: GameEvent = { type: "region-won", region: 1 };
    const lost: GameEvent = { type: "region-lost", region: 1 };
    let held = 1;
    for (const [day, e] of [won, won, lost, won, won].entries())
      held = follow(progress, held, e, day);
    held = follow(progress, held, { type: "won", answer: "keep" }, 9);
    expect(held).toBe(4);
    expect(progress).toEqual({ regions: [undefined, undefined, 0, 1, 4], answered: 9 });
  });

  it("is told by the first time it got there, however often it is looked at", () => {
    const all: Progress = { regions: [], answered: null };
    const first: number[] = [];
    first[1] = 10;
    first[2] = 30;
    const second: number[] = [];
    second[2] = 60;
    second[3] = 70;
    keep(all, { regions: first, answered: null });
    keep(all, { regions: second, answered: 80 });
    keep(all, { regions: [], answered: null });
    expect(all).toEqual({ regions: [undefined, 10, 30, 70], answered: 80 });
  });
});

describe("a region at the far end of a voyage", () => {
  const kit = CLAIM.outpost;
  /** Off an island it has just claimed there, with what one more takes and this much food. */
  const begun = (some: Partial<Ship["hold"]> = {}, had = 1) => {
    const game = ready(bareGame());
    const its = islandsOut(game, "middling");
    for (const id of its.slice(0, had)) hold(game, id, content);
    anchorBy(game, islandById(game.world, its[0] as number));
    game.region = regionOf(game, its[0] as number);
    Object.assign(game.ship.hold, kit, { provisions: 6 }, some);
    connect(game);
    return { game, me: newLandlord(WANT), its };
  };

  it("is finished while what that takes is aboard, whatever else there is to do", () => {
    const { game, me, its } = begun();
    rule(game, me);
    expect(me.errand?.why).toBe("claim");
    expect(its.slice(1)).toContain(me.errand?.island);
    expect(me.project).toMatchObject({ how: "outpost", island: me.errand?.island });
  });

  it("isn't once it is held, or without the planks, or the hands to leave one", () => {
    const goes = ({ game, me }: ReturnType<typeof begun>, hands = 12) => {
      game.ship.hands = hands;
      return press(game, me) !== null;
    };
    expect(goes(begun())).toBe(true);
    expect(goes(begun({ planks: 5 }))).toBe(false);
    expect(goes(begun({}, REGION.hold))).toBe(false);
    expect(goes(begun({}, 0))).toBe(false);
    expect(goes(begun(), HULLS.sloop.minHands)).toBe(false);
  });

  it("isn't set out for without food for the way and for everybody left there", () => {
    const sets = (provisions: number, upwind = false) => {
      const game = ready(bareGame());
      // Nobody gets hungry, or has anything to say.
      noPowers(game);
      const all = { planks: 18, canvas: 9, provisions: 12 };
      if (upwind) ordinaryWaters(game.world);
      // On the new disc the same stores cover the nearer voyage, but
      // beating upwind can take the full ration the crew plans to buy.
      const way = (at: Island) => daysBetween(game, game.ship, at);
      const near = islandsWith(game, "easy", false).sort((a, b) => way(a) - way(b))[0];
      if (!near) throw Error("missing neighbouring island");
      const island = upwind ? (islandsOut(game, "easy")[0] as number) : near.id;
      Object.assign(game.ship.hold, { ...all, provisions });
      Object.assign(game.ship, { hands: 14 });
      layUp(game, "sloop");
      game.coin = 1000;
      game.stores.provisions = 60;
      const me = newLandlord(WANT);
      me.project = { what: "claim", how: "outpost", island, needs: all };
      rule(game, me);
      return me.errand;
    };
    expect(sets(20)).toMatchObject({ why: "food" });
    expect(sets(50)).toMatchObject({ why: "claim" });
    expect(sets(50, true)).toMatchObject({ why: "food" });
    expect(sets(52, true)).toMatchObject({ why: "claim" });
  });
});

describe("a campaign out for food", () => {
  /** Whether it is still after food, having called for some at this many places a moment ago. */
  const stillAfter = (calls: number, aboard: number) => {
    const game = ready(bareGame());
    hold(game, islandsOut(game, "easy")[0] as number, content);
    game.coin = 0;
    connect(game);
    addSite(game, game.home, "garden");
    game.stores.provisions = 0;
    game.ship.hold.provisions = aboard;
    const me = newLandlord(WANT);
    for (let i = 0; i < calls; i++) me.done[`food:${i}:-:`] = game.tick;
    rule(game, me);
    return me.errand?.why === "food";
  };

  it("gives it up after two calls, unless its own crew would go hungry", () => {
    expect(stillAfter(0, 14)).toBe(true);
    expect(stillAfter(2, 14)).toBe(false);
    expect(stillAfter(2, 2)).toBe(true);
  });
});

describe("a campaign whose linked islands want feeding", () => {
  const goesFor = (planks: number) => {
    const { game, others } = tended(1000);
    const [left, full] = others as [Holding, Holding];
    addSite(game, full.island, "garden");
    obey(game, { type: "link", island: left.island, to: game.home });
    for (const land of game.world.islands) land.seen = true;
    game.stores.provisions = 0;
    // The shared shelves are empty. The crew must gather food.
    game.offices.open = [];
    // Fit to cross to where the food is.
    Object.assign(game.ship, { kind: "sloop", hands: 8, gear: ["muskets"] });
    Object.assign(game.ship.hold, { provisions: 6, planks });
    const me = newLandlord(WANT);
    me.project = { what: "ship", hull: "brig", island: game.home, needs: { planks: 99 } };
    // Its letters go first.
    for (let i = 0; i < 20 && !me.errand; i++)
      for (const order of rule(game, me)) obey(game, order);
    return me.errand?.why;
  };

  it("goes for food, but not with a hold full of planks", () => {
    expect(goesFor(0)).toBe("food");
    expect(goesFor(80)).not.toBe("food");
  });
});

describe("a campaign running out of land it knows of", () => {
  /** Controls a region and a bit, and has seen everything within so many regions of it. */
  const looks = (seen: number, hull: "sloop" | "skiff" = "sloop") => {
    const { game } = tended(1000);
    game.stores.provisions = 60;
    game.ship.kind = hull;
    game.ship.gear = ["muskets", "sails", "hold"];
    game.ship.hands = 12;
    const shown = game.world.regions.filter((r) => r.ring === "rim").slice(0, seen);
    for (const land of game.world.islands) land.seen = shown.some((r) => r.id === land.region);
    game.ship.hold.provisions = 40;
    const me = newLandlord(WANT);
    // Its letters go first.
    for (let i = 0; i < 20 && !me.errand; i++)
      for (const order of rule(game, me)) obey(game, order);
    return {
      why: me.errand?.why,
      at: me.errand?.at,
      world: game.world,
      home: regionOf(game, game.home),
    };
  };

  it("goes to look for more before it has run out, in a ship fit for it", () => {
    expect(looks(3).why).toBe("look");
    expect(looks(12).why).not.toBe("look");
    // A skiff can only look round its own.
    const { at, home, world } = looks(3, "skiff");
    if (!at) throw Error("no destination");
    expect(regionAt(world, at).id).toBe(home);
  });
});

describe("a region with an office", () => {
  it("wants nothing brought, by the player or a captain, but hands", () => {
    const { game, others } = tended(1000, { garrison: 2 });
    const first = others[0] as Holding;
    commission(game, game.home);
    pass(game, 10);
    expect([larderFor(game, first), dueIn(game, first)]).toEqual([0, Number.POSITIVE_INFINITY]);
    expect(servedBy(game)).toEqual([]);
    first.garrison = 0;
    game.ship.hands = 5;
    expect(dueIn(game, first)).toBeLessThan(1);
    game.offices.open = [];
    expect(larderFor(game, first)).toBeGreaterThan(0);
    obey(game, { type: "link", island: first.island, to: game.home });
    expect(servedBy(game)).toContain(first);
  });

  it("has coin kept for its office", () => {
    const { game } = tended();
    expect(payroll(game)).toBeGreaterThanOrEqual(2 * OFFICE.coin);
  });

  it("shares the output of every claim", () => {
    const { game, others } = tended();
    const [less, more] = others as [Holding, Holding];
    more.stores.salvage = 9;
    less.stores.fibre = 9;
    commission(game, game.home);
    const before = { ...game.stores };
    for (let next = command(game, 0); next; next = command(game, 0))
      expect(obey(game, next)).toEqual([]);
    expect(game.stores.salvage).toBe(before.salvage + 9);
    expect(game.stores.fibre).toBe(before.fibre + 9);
  });

  it("is worth a ship for one captain, and nobody gets one before there is an office", () => {
    const laysDown = (open: boolean) => {
      const { game } = tended();
      anchorHome(game);
      if (!open) game.offices.open = [];
      for (const good of GOOD_IDS) game.stores[good] = 60;
      return doAll(game).includes("build-ship");
    };
    expect([laysDown(false), laysDown(true)]).toEqual([false, true]);
  });

  it("isn't put in the hands of a captain who has had enough", () => {
    const { game } = tended();
    connect(game);
    commission(game, game.home, { loyalty: 0 });
    expect(command(game, 0)).toBeNull();
  });
});

/** Do everything it can think of at anchor here. */
function doAll(game: Game, me = newLandlord(WANT)): string[] {
  const did: string[] = [];
  for (let order = ashore(game, me); order; order = ashore(game, me)) {
    expect(obey(game, order).filter((e) => e.type === "refused")).toEqual([]);
    did.push(order.type);
    if (did.length > 60) throw new Error(`going in circles: ${did.slice(-8)}`);
  }
  return did;
}

describe("at a quay, on a campaign", () => {
  it("moves to a bigger ship, and takes what was fitted along", () => {
    const game = bareGame();
    anchorHome(game);
    Object.assign(game.ship, { hands: 5, gear: ["muskets"] });
    layUp(game, "sloop");
    game.stores.provisions = 60;
    doAll(game);
    expect(game.ship.kind).toBe("sloop");
    expect(game.ship.gear).toContain("muskets");
    expect(game.ship.hands).toBeGreaterThanOrEqual(5);
  });

  it("delivers an office in two loads, and leaves the first one there", () => {
    const game = bareGame();
    const its = islandsOut(game, "easy").slice(0, REGION.hold);
    const [holding] = its.map((id) => hold(game, id, content)) as [Holding];
    anchorBy(game, islandById(game.world, holding.island));
    const { needs } = BUILDINGS.office;
    const me = newLandlord(WANT);
    me.project = { what: "build", building: "office", island: holding.island, needs };
    game.coin = 0;
    game.ship.hold.planks = needs.planks;
    doAll(game, me);
    expect(holding.stores.planks).toBe(needs.planks);
    expect(holding.building).toBeNull();
    const { canvas, metal, salvage } = needs;
    Object.assign(game.ship.hold, { canvas, metal, salvage });
    doAll(game, me);
    expect(holding.building?.id).toBe("office");
  });
});

describe("a landlord with goods to trade", () => {
  it("doesn't sell what it has just bought, however full the hold is", () => {
    const { game, port } = gameInPort();
    Object.assign(game.ship, { kind: "sloop", hands: 14, gear: ["muskets", "sails", "hold"] });
    const there = game.world.ports.find(
      (p) => p !== port && regionOf(game, p.island) === regionOf(game, port.island),
    ) as Port;
    islandById(game.world, there.island).seen = true;
    const me = newLandlord(WANT);
    note(game, me, there);
    const { sells, usual } = me.notes[there.island] as NonNullable<(typeof me.notes)[number]>;
    for (const good of GOOD_IDS) sells[good] = usual[good] = 0;
    sells.metal = usual.metal = 20;
    port.stock.metal = 8;
    // So much ore about that nobody wants more, and the hold stays nearly full.
    port.stock.ore = 900;
    game.ship.hold.provisions = 30;
    game.ship.hold.ore = (capacity(game) * 0.7 - 30) / GOODS.ore.weight;
    game.coin = 500;
    const did = doAll(game, me);
    expect(did).toContain("buy");
    expect(did).not.toContain("sell");
  });

  it("gives up on somewhere it can't get to, and doesn't go back for another look", () => {
    const game = ready(bareGame());
    // Fit to cross the ocean, or it wouldn't try.
    Object.assign(game.ship, { kind: "frigate", hands: 30 });
    const me = newLandlord({ ...WANT, ways: [] });
    const region = game.world.regions.find((r) => r.ring === "inner") as Region;
    const errand = { why: "look", island: null, site: null, at: region } as const;
    me.errand = errand;
    rule(game, me);
    expect(me.errand).toBe(errand);
    game.tick += ticksIn(3);
    rule(game, me);
    expect(me.errand).toBeNull();
    expect(me.searched).toContain(region.id);
  });
});

describe("regions to be given at the start", () => {
  it("are controlled, and have an office each", () => {
    const game = newGame("campaign-0");
    endowRegions(game, 5, 1000);
    expect(controlled(game).filter(Boolean)).toHaveLength(5);
    pass(game, 0.01);
    expect(game.offices.open).toHaveLength(5);
    expect(game.holdings.every((h) => h.garrison >= 2)).toBe(true);
    expect(game.tick).toBeLessThan(ticksIn(1));
  });
});

describe("what a campaign keeps by it", () => {
  it("fetches what every outpost in a region takes in one load", () => {
    const game = ready(bareGame());
    hideHomes(game);
    const [first] = islandsOut(game, "easy") as [number];
    hold(game, first, content).stores.provisions = 25;
    const planks = () => nextProject(game)?.needs.planks;
    const each = CLAIM.outpost.planks as number;
    expect(planks()).toBe((REGION.hold - 1) * each);
    const next = islandsIn(game, regionOf(game, first)).find((id) => id !== first) as number;
    hold(game, next, content).stores.provisions = 25;
    expect(planks()).toBe(each);
  });

  it("feeds a full crew once it can afford to", () => {
    const game = ready(bareGame());
    const rich = crewKept(game);
    game.coin = 100;
    expect(rich).toBeGreaterThanOrEqual(HULLS.sloop.maxHands * 0.75);
    expect(crewKept(game)).toBeLessThan(rich);
    expect(crewKept(game)).toBeGreaterThan(HULLS.sloop.minHands);
  });

  it("has more food at home for its captains once there is an office", () => {
    const { game, others } = tended(1000);
    const [left] = others as [Holding];
    obey(game, { type: "link", island: left.island, to: game.home });
    const { open } = game.offices;
    game.offices.open = [];
    const before = pantry(game);
    // Another region's, so that these islands still want feeding.
    game.offices.open = [open[0] === 0 ? 1 : 0];
    expect(before).toBeGreaterThan(0);
    expect(pantry(game)).toBeGreaterThan(before);
  });
});

describe("the ship a campaign is fought from", () => {
  const outWith = (hands: number, hull = 100) => {
    const game = ready(bareGame());
    Object.assign(game.ship, { hands, hull });
    return mend(game, newLandlord(WANT))?.why;
  };

  it("doesn't go out half manned or half mended", () => {
    expect(outWith(12)).toBeUndefined();
    expect(outWith(7)).toBe("mend");
    expect(outWith(12, 60)).toBe("mend");
  });

  it("has most of its berths filled before it leaves a quay, given the coin", () => {
    const game = bareGame();
    game.coin = 1000;
    anchorHome(game);
    Object.assign(game.ship, { kind: "sloop", gear: ["muskets"], hands: 6 });
    game.stores.provisions = 200;
    doAll(game);
    expect(game.ship.hands).toBeGreaterThanOrEqual(HULLS.sloop.maxHands * 0.75);
  });

  it("isn't risked for a toll, however dear", () => {
    const game = ready(bareGame());
    game.coin = 900;
    const { x, y } = game.ship;
    const boat = addBoat(game, "pirate", { kind: "sloop", hands: 11, gear: ["muskets"], x, y });
    meet(game, boat, { toll: 360 });
    expect(rule(game, newLandlord(WANT))).toEqual([{ type: "pay-toll" }]);
    boat.ship.hands = 5;
    expect(rule(game, newLandlord(WANT))).not.toEqual([{ type: "pay-toll" }]);
  });

  it("stays out of a raid it could well lose", () => {
    const meets = (strength: number) => {
      const game = ready(bareGame());
      const holding = hold(game, islandsOut(game, "easy")[0] as number, { garrison: 0 });
      const land = islandById(game.world, holding.island);
      Object.assign(game.ship, { x: land.x + 1200, y: land.y });
      holding.raid = { lands: game.tick + ticksIn(0.2), strength };
      return defend(game, newLandlord(WANT)) !== null;
    };
    expect([meets(7), meets(9)]).toEqual([true, false]);
  });
});
