import { describe, expect, it } from "vitest";
import { isBusy, isReady, mayMake, safe } from "../../src/bot/bot";
import { WANT } from "../../src/bot/campaign";
import { layDown, payroll, takeOn } from "../../src/bot/captains";
import { choose, isPointless, newLandlord, newProject, refit, rule } from "../../src/bot/empire";
import { crewFood, FLAGSHIP, type Landlord, type Project } from "../../src/bot/outlook";
import { ashore, nextRecipe } from "../../src/bot/quay";
import { GOOD_IDS, RECIPES } from "../../src/content/goods";
import { STABILITY } from "../../src/content/holdings";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { FLEET } from "../../src/content/tuning";
import { xpFor } from "../../src/sim/experience";
import { type Game, obey } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { isTended } from "../../src/sim/offices";
import { hullsOrdered, roomOn, takenOn } from "../../src/sim/queue";
import { type Holding, ticksIn } from "../../src/sim/state";
import { seaOf } from "../helpers/difficulty";
import { layUp } from "../helpers/fleet";
import { anchorHome, noPowers, run } from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";
import { realm } from "../helpers/offices";
import { gameInPort } from "../helpers/ports";
import { seasoned } from "../helpers/queue";
import { addSite, bareGame, hold, islandsOut } from "../helpers/upkeep";

/** Regions with offices, a sloop with nothing wrong with it, and the whole planet on the chart. */
function settled(regions = 2, coin = 2000): { game: Game; me: Landlord } {
  // With regions to its name, it has been at this long enough to build what it likes.
  const game = seasoned(realm(regions));
  Object.assign(game, { coin });
  Object.assign(game.ship, { kind: "sloop", hands: 12, gear: ["muskets", "sails", "hold"] });
  game.ship.hold.provisions = 40;
  for (const land of game.world.islands) land.seen = true;
  return { game, me: newLandlord(WANT) };
}

/** rule links every pending claim before choosing. Test the same choice before the links too. */
function errand(game: Game, me: Landlord, linked: boolean) {
  if (!linked) return choose(game, me);
  // A look at home can finish in the very turn it was chosen.
  for (let i = 0; i < 20 && !me.out; i++) for (const order of rule(game, me)) obey(game, order);
  expect(game.holdings.every((h) => h.link !== null)).toBe(true);
  if (!me.out) throw new Error("no errand after linking");
  return me.out.errand;
}

/** Everything it orders at home, until there is nothing left to do. */
function atHome(game: Game, me = newLandlord(WANT)): string[] {
  anchorHome(game);
  const did: string[] = [];
  for (let order = ashore(game, me); order; order = ashore(game, me)) {
    expect(obey(game, order).filter((e) => e.type === "refused")).toEqual([]);
    did.push(order.type);
    if (did.length > 60) throw new Error(`going in circles: ${did.slice(-8)}`);
  }
  return did;
}

describe("after losing a ship", () => {
  it("has a berth to build another in, however many it has lost", () => {
    const game = seasoned(bareGame());
    for (let i = 0; i < FLEET.home; i++) layUp(game, "skiff");
    for (const good of GOOD_IDS) game.stores[good] = 60;
    for (const id of islandsOut(game, "easy").slice(0, 2)) hold(game, id, { garrison: 6 });
    const me = newLandlord(WANT);
    me.project = newProject(game, me);
    expect(me.project).toMatchObject({ what: "fit" });
    game.ship.gear = ["muskets", "sails", "hold"];
    me.project = newProject(game, me);
    expect(me.project).toMatchObject({ what: "ship", hull: FLAGSHIP });
    expect(atHome(game, me)).toContain("build-ship");
    expect(hullsOrdered(game).map((job) => job.hull)).toEqual([FLAGSHIP]);
  });

  it("doesn't ask for a hull it hasn't the experience for, and isn't refused", () => {
    const game = bareGame();
    for (const good of GOOD_IDS) game.stores[good] = 60;
    for (const id of islandsOut(game, "easy").slice(0, 2)) hold(game, id, { garrison: 6 });
    game.ship.gear = ["muskets", "sails", "hold"];
    const me = newLandlord(WANT);
    me.project = newProject(game, me);
    expect(me.project).toMatchObject({ what: "ship", hull: FLAGSHIP });
    game.xp = xpFor(HULLS[FLAGSHIP].level) - 1;
    expect(atHome(game, me)).not.toContain("build-ship");
    expect(hullsOrdered(game)).toEqual([]);
    game.xp = xpFor(HULLS[FLAGSHIP].level);
    expect(atHome(game, me)).toContain("build-ship");
  });

  it("sells no ship that is better, or has somebody or something in it, or is for a captain", () => {
    const { game, me } = settled();
    game.ship.kind = "cutter";
    layUp(game, "skiff", { hands: 1 });
    layUp(game, "skiff", { hold: { ...game.ship.hold, planks: 2 } });
    layUp(game, FLAGSHIP, {}, { how: "coming", ready: game.tick + ticksIn(9) });
    layUp(game, "skiff");
    expect(atHome(game, me)).not.toContain("sell-ship");
    layUp(game, "skiff");
    expect(atHome(game, me).filter((o) => o === "sell-ship")).toHaveLength(1);
  });

  it("goes home for the one that is waiting there, before anything else", () => {
    const { game } = settled();
    layUp(game, FLAGSHIP);
    expect(refit(game)).toBeNull();
    game.ship.kind = "skiff";
    expect(refit(game)).toMatchObject({ island: game.home });
    const [spare] = game.laidUp;
    Object.assign(spare as object, { how: "building" });
    expect(refit(game)).toBeNull();
  });

  it("takes to the next one however much food there is in the old one", () => {
    const { game } = settled();
    Object.assign(game.ship, { kind: "skiff", hands: 5, gear: ["muskets", "sails", "hold"] });
    game.ship.hold.provisions = 48;
    layUp(game, FLAGSHIP);
    atHome(game);
    expect(game.ship.kind).toBe(FLAGSHIP);
    expect(game.ship.gear).toContain("hold");
  });

  it.each([false, true])(
    "doesn't set out for an island that a skiff can't get back from (linked: %s)",
    (linked) => {
      const { game } = settled(1, 60);
      // Across deep water.
      const far = game.world.islands.find(
        (i) => seaOf(game.world.regions, i.region).difficulty === 2,
      );
      if (!far) throw new Error("missing island across deep water");
      // A link covers food and visits, but someone still has to bring the garrison.
      game.stores.provisions = 60;
      hold(game, far.id, { garrison: linked ? 0 : 6, visited: game.tick - ticksIn(30) });
      const goes = (kind: "skiff" | "sloop") => {
        Object.assign(game.ship, { kind, hands: kind === "skiff" ? 4 : 12 });
        expect(safe(far, game)).toBe(kind === "sloop");
        return errand(game, newLandlord(WANT), linked);
      };
      expect(goes("sloop")).toMatchObject({ why: "visit", island: far.id });
      expect(goes("skiff").island).not.toBe(far.id);
    },
  );
});

describe("something it hasn't the experience to make", () => {
  it("is left alone until it has, and whatever comes before it is got on with", () => {
    const game = bareGame();
    for (const good of GOOD_IDS) game.stores[good] = 60;
    const me = newLandlord(WANT);
    const { home } = game;
    me.project = { what: "fit", gear: "guns", island: home, needs: RECIPES.guns.needs };
    expect(RECIPES.guns.level).toBeGreaterThan(1);
    expect(mayMake(game, "guns")).toBe(false);
    expect(nextRecipe(game, me)).not.toBe("guns");
    expect(atHome(game, me)).not.toContain("craft");
    game.xp = xpFor(RECIPES.guns.level);
    expect(mayMake(game, "guns")).toBe(true);
    expect(nextRecipe(game, me)).toBe("guns");
  });
});

describe("a queue at home with no room left on it", () => {
  it("isn't asked for more, and what was wanted is still wanted once there is room", () => {
    const game = bareGame();
    for (const good of GOOD_IDS) game.stores[good] = 60;
    game.jobs = [0, 1, 2].map((i) => ({ hull: "skiff", called: `Slip ${i}`, ticks: ticksIn(1) }));
    expect(takenOn(game.jobs)).toBe(roomOn(game));
    const me = newLandlord(WANT);
    const muskets: Project = {
      what: "fit",
      gear: "muskets",
      island: game.home,
      needs: RECIPES.muskets.needs,
    };
    me.project = { ...muskets };
    // It has what muskets take, and the level. Only the queue is in the way.
    expect(nextRecipe(game, me)).toBe("muskets");
    // Nothing it asks for at home is refused, and it hasn't forgotten what it was after.
    expect(atHome(game, me)).not.toContain("craft");
    expect(me.project).toEqual(muskets);
    expect(game.jobs).toHaveLength(3);
    game.jobs.pop();
    expect(atHome(game, me)).toContain("craft");
    expect(game.jobs.at(-1)).toMatchObject({ recipe: "muskets" });
    expect(me.project).toBeNull();
  });
});

describe("what its queue is already making", () => {
  /** With two islands and everything fitted, the next thing it wants is the ship to hold them with. */
  function wantingFlagship(): { game: Game; me: Landlord } {
    const game = seasoned(bareGame());
    for (const good of GOOD_IDS) game.stores[good] = 60;
    for (const id of islandsOut(game, "easy").slice(0, 2)) hold(game, id, { garrison: 6 });
    game.ship.gear = ["muskets", "sails", "hold"];
    return { game, me: newLandlord(WANT) };
  }

  it("is counted: it wants no second flagship while one is on the slip", () => {
    const { game, me } = wantingFlagship();
    expect(newProject(game, me)).toMatchObject({ what: "ship", hull: FLAGSHIP });
    game.jobs = [{ hull: FLAGSHIP, called: "On The Slip", ticks: ticksIn(2) }];
    expect(newProject(game, me)?.what).not.toBe("ship");
    // Nor on an island's slip.
    const [island] = game.holdings;
    game.jobs = [];
    (island as Holding).jobs = [{ hull: FLAGSHIP, called: "On The Slip", ticks: ticksIn(2) }];
    expect(newProject(game, me)?.what).not.toBe("ship");
    // Something smaller on the way doesn't do instead.
    (island as Holding).jobs = [{ hull: "skiff", called: "Small", ticks: ticksIn(1) }];
    expect(newProject(game, me)).toMatchObject({ what: "ship", hull: FLAGSHIP });
  });

  it("is counted: having ordered the flagship, it doesn't order another", () => {
    const { game, me } = wantingFlagship();
    me.project = newProject(game, me);
    expect(atHome(game, me).filter((order) => order === "build-ship")).toHaveLength(1);
    expect(hullsOrdered(game).map((job) => job.hull)).toEqual([FLAGSHIP]);
    for (let visit = 0; visit < 3; visit++) {
      me.project = newProject(game, me);
      expect(me.project?.what).not.toBe("ship");
      expect(atHome(game, me)).not.toContain("build-ship");
    }
    expect(hullsOrdered(game)).toHaveLength(1);
  });

  it("is counted: no second spare while one is on home's queue", () => {
    const { game, me } = settled(2, 0);
    game.coin = payroll(game) + 400;
    expect(newProject(game, me)).toMatchObject({ what: "ship", hull: FLAGSHIP });
    game.jobs = [{ hull: FLAGSHIP, called: "Spare", ticks: ticksIn(2) }];
    expect(newProject(game, me)?.what).not.toBe("ship");
    // A spare is for losing the one it sails, so only another of those is one.
    game.jobs = [{ hull: "skiff", called: "Small", ticks: ticksIn(1) }];
    expect(newProject(game, me)).toMatchObject({ what: "ship", hull: FLAGSHIP });
  });

  it("is counted: it doesn't plan a fitting that is being made", () => {
    const game = bareGame();
    const me = newLandlord(WANT);
    expect(newProject(game, me)).toMatchObject({ what: "fit", gear: "muskets" });
    game.jobs = [{ recipe: "muskets", ticks: 40 }];
    expect(newProject(game, me)).not.toMatchObject({ gear: "muskets" });
    // Made and waiting for the ship is still on its way.
    game.jobs = [{ recipe: "muskets", ticks: 0 }];
    expect(newProject(game, me)).not.toMatchObject({ gear: "muskets" });
  });

  it("is counted: no second ship for a captain while one is on a queue", () => {
    const game = seasoned(bareGame());
    for (const id of islandsOut(game, "easy").slice(0, 3)) hold(game, id);
    for (const good of GOOD_IDS) game.stores[good] = 60;
    anchorHome(game);
    expect(layDown(game, 1)).toEqual({ type: "build-ship", hull: "skiff" });
    const [island] = game.holdings;
    (island as Holding).jobs = [{ hull: "skiff", called: "Theirs", ticks: ticksIn(1) }];
    expect(layDown(game, 1)).toBeNull();
    expect(layDown(game, 2)).toEqual({ type: "build-ship", hull: "skiff" });
    // The flagship on a queue is its own, and nobody else's.
    (island as Holding).jobs = [{ hull: FLAGSHIP, called: "Mine", ticks: ticksIn(1) }];
    expect(layDown(game, 1)).toEqual({ type: "build-ship", hull: "skiff" });
  });
});

describe("a workshop with something made and waiting", () => {
  it("is busy, as it is with something in hand, and ready only when something is made", () => {
    const made = { recipe: "planks", ticks: 0 } as const;
    const begun = { recipe: "planks", ticks: 40 } as const;
    const hull = { hull: "skiff", called: "Slip", ticks: 40 } as const;
    expect([isBusy({ jobs: [] }), isReady({ jobs: [] })]).toEqual([false, false]);
    expect([isBusy({ jobs: [begun] }), isReady({ jobs: [begun] })]).toEqual([true, false]);
    expect([isBusy({ jobs: [made] }), isReady({ jobs: [made] })]).toEqual([true, true]);
    expect([isBusy({ jobs: [begun, made] }), isReady({ jobs: [begun, made] })]).toEqual([
      true,
      true,
    ]);
    // A hull or a level of home's is no business of the workshop's.
    const others = [hull, { level: 2, ticks: 40 }];
    expect([isBusy({ jobs: others }), isReady({ jobs: others })]).toEqual([false, false]);
  });

  it("isn't asked for anything else until that has been handed over", () => {
    const game = bareGame();
    for (const good of GOOD_IDS) game.stores[good] = 60;
    const me = newLandlord(WANT);
    me.project = newProject(game, me);
    expect(nextRecipe(game, me)).toBe("muskets");
    game.jobs = [{ recipe: "planks", ticks: 0 }];
    expect(atHome(game, me)).not.toContain("craft");
    expect(game.jobs).toEqual([{ recipe: "planks", ticks: 0 }]);
    // The ship is there, so the next tick hands it over, and then it asks.
    run(game, 1);
    expect(game.jobs).toEqual([]);
    expect(atHome(game, me)).toContain("craft");
  });
});

describe("a spare ship", () => {
  it("is built with coin to spare, once there is enough to lose, and only one", () => {
    const next = (regions: number, over: number) => {
      const { game, me } = settled(regions, 0);
      game.coin = payroll(game) + over;
      return { game, me, project: newProject(game, me) };
    };
    const { game, me, project } = next(2, 400);
    expect(project).toMatchObject({ what: "ship", hull: FLAGSHIP, island: game.home });
    expect(next(2, 300).project).not.toMatchObject({ what: "ship" });
    expect(next(1, 400).project).not.toMatchObject({ what: "ship" });
    layUp(game, FLAGSHIP);
    expect(newProject(game, me)).not.toMatchObject({ what: "ship" });
  });

  it("is finished, though what it takes was bought with the coin that was to spare", () => {
    const { game, me } = settled(2, 0);
    game.coin = payroll(game) + 400;
    me.project = newProject(game, me);
    game.coin = 60;
    expect(isPointless(game, me, me.project as Project)).toBe(false);
    for (const good of GOOD_IDS) game.stores[good] = 60;
    expect(atHome(game, me)).toContain("build-ship");
  });

  it("isn't for a captain, who still gets something small", () => {
    const { game, port } = gameInPort();
    game.coin = 900;
    for (const id of islandsOut(game, "easy").slice(0, 3)) hold(game, id);
    port.bridge = {
      captain: { name: "Ines Marl", habit: "early" },
      until: game.tick + ticksIn(5),
    };
    game.ship.kind = FLAGSHIP;
    layUp(game, FLAGSHIP);
    expect(takeOn(game, 1)).toBeNull();
    layUp(game, "skiff");
    expect(takeOn(game, 1)).toEqual({ type: "hire-captain", which: 1 });

    const other = bareGame();
    for (const id of islandsOut(other, "easy").slice(0, 3)) hold(other, id);
    layUp(other, FLAGSHIP);
    for (const good of GOOD_IDS) other.stores[good] = 60;
    anchorHome(other);
    expect(layDown(other, 1)).toEqual({ type: "build-ship", hull: "skiff" });
  });
});

describe("coin to spare", () => {
  /** What it does about an island that hasn't been seen for this long, with nothing else wrong. */
  const does = (coin: number, unseen: number, linked = false) => {
    const { game, me } = settled(2, 0);
    noPowers(game);
    game.ship.hands = 15;
    layUp(game, FLAGSHIP);
    game.coin = payroll(game) + coin;
    const [near] = emptyIslands(game).sort((a, b) => dist(a, game.ship) - dist(b, game.ship));
    const its = near?.id as number;
    const holding = hold(game, its, { garrison: 6, visited: game.tick - ticksIn(unseen) });
    holding.stores.provisions = 60;
    // In a region that is finished, or it would finish that one first.
    game.region = game.offices.open[0] as number;
    for (const [good, n] of [
      ["planks", 40],
      ["canvas", 40],
    ] as const)
      game.ship.hold[good] = n;
    return errand(game, me, linked).why;
  };

  it("goes on the next island before a round of the last ones, unless one can't wait", () => {
    const soon = STABILITY.lately - 0.6;
    expect(does(1000, soon)).toBe("claim");
    expect(does(100, soon)).toBe("visit");
    expect(does(1000, 30)).toBe("visit");
  });

  it("skips the round once the island shares the food, even if nobody has been in weeks", () => {
    expect(does(100, STABILITY.lately - 0.6, true)).toBe("claim");
    expect(does(1000, 30, true)).toBe("claim");
  });

  it("is enough to look after more islands than there are offices for", () => {
    const claims = (coin: number, strays: number) => {
      const { game, me } = settled(2, 0);
      noPowers(game);
      layUp(game, FLAGSHIP);
      game.coin = payroll(game) + coin;
      // One to a region, so that none of them is about to have an office.
      const apart = emptyIslands(game).filter(
        (i, n, all) =>
          !isTended(game, i.region) && all.findIndex((o) => o.region === i.region) === n,
      );
      for (const { id } of apart.slice(0, strays)) hold(game, id, { garrison: 6 });
      return newProject(game, me)?.what === "claim";
    };
    expect(claims(100, 4)).toBe(true);
    expect(claims(100, 6)).toBe(false);
    expect(claims(900, 6)).toBe(true);
  });

  it("goes on food for longer", () => {
    const { game } = settled();
    const rich = crewFood(game);
    game.coin = 100;
    expect(rich).toBeGreaterThan(crewFood(game) * 1.4);
  });
});

describe("what its islands have made", () => {
  const goes = (ore: number, linked = false, provisions = 60) => {
    const { game, me } = settled(2, 60);
    game.stores.provisions = provisions;
    const holding = game.holdings[3] as (typeof game.holdings)[number];
    holding.stores.ore = ore;
    addSite(game, game.holdings[0]?.island as number, "ore");
    me.project = { what: "build", building: "fort", island: game.home, needs: { metal: 9 } };
    const next = errand(game, me, linked);
    return { game, me, next, holding };
  };
  it("is fetched for what it is building, before anybody is sent to dig for the same", () => {
    const { next, holding } = goes(30);
    expect(next).toMatchObject({ why: "kit", island: holding.island });
    expect(goes(1).next).toMatchObject({ why: "kit", site: 0 });
  });

  it("goes straight to the home workshop when the link brings enough ore", () => {
    const { game, me, next } = goes(30, true);
    expect(next).toMatchObject({ why: "kit", island: game.home });
    expect(nextRecipe(game, me)).toBe("metal");
    expect(goes(1, true).next).toMatchObject({ why: "kit", site: 0 });
  });

  it("feeds the network before smelting when the shared pantry is empty", () => {
    expect(goes(30, true, 0).next.why).toBe("food");
  });
});

it("fights from something it can build at home", () => {
  expect(HULL_IDS).toContain(FLAGSHIP);
});
