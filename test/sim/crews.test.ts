import { describe, expect, it } from "vitest";
import { FORAY } from "../../src/content/company";
import { LEVELS } from "../../src/content/levels";
import { CREWED, STANDINGS } from "../../src/content/standing";
import { NO_EFFECTS } from "../../src/content/trades";
import { fight, shotOdds, startBattle } from "../../src/sim/battle";
import { captainStrength, passCaptains } from "../../src/sim/captains";
import { callCaptains, sailDays } from "../../src/sim/convoy";
import {
  hasFought,
  hasSailed,
  hasWeathered,
  nextStanding,
  standingOf,
  thinOut,
} from "../../src/sim/crews";
import { findFault } from "../../src/sim/faults";
import { sendHome } from "../../src/sim/fleet";
import { wayTo } from "../../src/sim/fleets";
import { passCompany } from "../../src/sim/forays";
import { type Game, type GameEvent, handlingOf, newGame, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { loseShip } from "../../src/sim/loss";
import { powerOf } from "../../src/sim/powers";
import { fitDrive } from "../../src/sim/refits";
import { bandOrHub, regionOf } from "../../src/sim/regions";
import { next } from "../../src/sim/rng";
import { patrolOver, wearPatrols } from "../../src/sim/routes";
import { type Battle, type Boat, type Captain, type Fighter, ticksIn } from "../../src/sim/state";
import { strengthNow, strengthOf } from "../../src/sim/strength";
import { effectsAboard, effectsOf, effectsWith } from "../../src/sim/trades";
import { type Island, islandById } from "../../src/sim/world";
import { addBoat, meetAtSea } from "../helpers/battle";
import { alongside, boatOf, command } from "../helpers/captains";
import { crowd } from "../helpers/company";
import { atWar, neighbours } from "../helpers/dealings";
import { seaOf } from "../helpers/difficulty";
import { joinBattle } from "../helpers/fight";
import { gameAtHome, layUp } from "../helpers/fleet";
import { anchorBy, calmWind, gameAt, ofType, openSea, run } from "../helpers/game";
import { luckyRng } from "../helpers/rng";
import { another, archipelago, commission, passFor } from "../helpers/routes";

const [GREEN, ABLE, SEASONED, OLD] = STANDINGS;
const { sailed, fought, won } = CREWED.earns;
const battleOf = (game: Game): Battle => {
  if (!game.battle) throw new Error("no fight");
  return game.battle;
};
const milesOf = (far: number) => far / LEVELS.mile;

describe("a crew's standing", () => {
  it("goes by what it has been through", () => {
    const names = [0, 99.9, 100, 299, 300, 799, 800, 1e6].map((xp) => standingOf({ xp }).name);
    expect(names).toEqual([
      ...["Green", "Green", "Able", "Able", "Seasoned", "Seasoned", "Old hands", "Old hands"],
    ]);
  });

  it("says what comes next, and how far off that is, until there is nothing", () => {
    expect(nextStanding({ xp: 0 })).toEqual({ next: ABLE, share: 0 });
    expect(nextStanding({ xp: 200 })).toEqual({ next: SEASONED, share: 0.5 });
    expect(nextStanding({ xp: 800 })).toBeNull();
  });

  it("is in force on whichever ship it is, for the player and for a captain, and nothing when green", () => {
    const game = newGame("standing");
    expect(effectsOf(game)).toEqual(NO_EFFECTS);
    expect(effectsOf(game)).not.toBe(NO_EFFECTS); // seas change what they are given
    game.ship.xp = 800;
    expect(effectsOf(game)).toEqual({ ...NO_EFFECTS, ...OLD?.effects });
    expect(effectsAboard({ gear: [], xp: 300 })).toEqual({ ...NO_EFFECTS, ...SEASONED?.effects });
    expect(effectsAboard({ gear: [] })).toEqual({ ...NO_EFFECTS, ...GREEN.effects });
    // Another ship has a crew of its own.
    expect(effectsWith(game, { gear: [], xp: 0 })).toEqual(NO_EFFECTS);
  });

  it("is felt in sailing", () => {
    const at = (xp: number) => {
      const game = gameAt({ x: 0, y: 2000 });
      game.ship.xp = xp;
      return handlingOf(game);
    };
    expect(at(800).speed).toBeCloseTo(at(0).speed * 1.06);
    expect(at(800).turn).toBeCloseTo(at(0).turn * 1.06);
    expect(at(100).speed).toBeCloseTo(at(99).speed * 1.02);
  });

  it("is felt in a fight, by the player and by a captain in it", () => {
    const odds = (mine: number, theirs: number) => {
      const game = crowd([{}], [{ ship: { xp: theirs } }], { ship: { xp: mine } });
      // The captain on the other side of whoever it is, and everybody side on.
      for (const [i, f] of battleOf(game).fighters.entries())
        Object.assign(f, { at: { q: i, r: 0 }, facing: 1 });
      return {
        me: shotOdds(game, 0, 1, "rig")?.chance ?? 0,
        captain: shotOdds(game, 2, 1, "rig")?.chance ?? 0,
        lost: shotOdds(game, 1, 0, "crew")?.expect ?? 0,
        strength: strengthNow(game),
      };
    };
    const [green, old] = [odds(0, 0), odds(800, 0)];
    expect(green.me).toBeGreaterThan(0);
    expect(old.me).toBeCloseTo(green.me * 1.1);
    expect(old.lost).toBeLessThan(green.lost);
    expect(old.strength).toBeGreaterThan(green.strength * 1.1);
    expect(old.captain).toBe(green.captain);
    expect(odds(0, 800).captain).toBeCloseTo(green.captain * 1.1);
  });

  it("is felt in what a captain does out of sight: raids, patrols, and how fast they sail", () => {
    const { game, islands } = archipelago(2);
    const [target, base] = islands as [number, number];
    const region = regionOf(game, target);
    const captain = commission(game, base, { order: { kind: "patrol", region } }, { hands: 6 });
    const all = () => ({
      strength: captainStrength(captain),
      patrol: patrolOver(game, region),
      days: sailDays(game, captain, game.home),
    });
    const green = all();
    captain.ship.xp = 800;
    const old = all();
    expect(old.strength).toBeGreaterThan(green.strength * 1.1);
    expect(old.patrol).toBeCloseTo((green.patrol * old.strength) / green.strength);
    expect(old.days).toBeLessThan(green.days);
  });

  it("is always green on a boat of somebody else's", () => {
    const game = newGame("others");
    game.ship.xp = 800;
    run(game, 3000);
    expect(game.boats.length).toBeGreaterThan(0);
    for (const { ship } of game.boats) expect(ship.xp).toBe(0);
  });
});

describe("a crew learns from", () => {
  it("the sea, a fight and a storm, each its own amount", () => {
    const ship = { xp: 0 };
    hasSailed(ship, 3 * LEVELS.mile);
    expect(ship.xp).toBe(3 * sailed);
    hasFought(ship, false);
    expect(ship.xp).toBe(3 * sailed + fought);
    hasFought(ship, true);
    expect(ship.xp).toBe(3 * sailed + 2 * fought + won);
    hasWeathered(ship, 3);
    expect(ship.xp).toBe(3 * sailed + 2 * fought + won + 3 * CREWED.earns.weathered);
    expect(won).toBeGreaterThan(0);
  });

  it("sailing, by the distance, and by nothing at anchor", () => {
    const game = calmWind(openSea(gameAt({ x: 0, y: 0 }, 0.4)));
    game.world.slack = 0;
    const begun = { x: game.ship.x, y: game.ship.y };
    run(game, 600, [{ type: "sail", set: 2 }]);
    expect(game.ship.xp).toBeCloseTo(milesOf(dist(begun, game.ship)) * sailed, 3);
    expect(game.ship.xp).toBeGreaterThan(0);
    run(game, 1, [{ type: "anchor", down: true }]);
    const had = game.ship.xp;
    run(game, 300);
    expect(game.ship.xp).toBeCloseTo(had, 2);
  });

  it("a captain's way, once, when it ends", () => {
    const { game, islands } = archipelago(1);
    const [to] = islands as [number];
    const order = { kind: "patrol", region: regionOf(game, to) } as const;
    const captain = commission(game, game.home, { order });
    const far = wayTo(game, game.home, to);
    while (!captain.leg) passFor(game, 0.01);
    expect(captain.leg).toMatchObject({ from: game.home });
    const { lands } = captain.leg;
    while (game.tick < lands - 60) passFor(game, 0.005);
    expect(captain.ship.xp).toBe(0);
    while (captain.leg) passFor(game, 0.005);
    expect(captain.ship.xp).toBeCloseTo(milesOf(far) * sailed, 9);
    expect(findFault(game)).toBeNull();
  });

  it("keeping up with the player, by how far the boat went, and not by where it was before", () => {
    const game = openSea(gameAt({ x: 3000, y: 0 }));
    const captain = command(game);
    // They are a number until the player looks, and it can be long since anybody did.
    Object.assign(captain.ship, { x: -9000, y: -9000 });
    const home = islandById(game.world, game.home);
    Object.assign(game.ship, { x: home.x, y: home.y });
    callCaptains(game);
    const boat = boatOf(game, captain) as Boat;
    expect(captain.ship).toMatchObject({ x: boat.ship.x, y: boat.ship.y, xp: 0 });
    callCaptains(game);
    expect(captain.ship.xp).toBe(0);
    boat.ship.x += 2 * LEVELS.mile;
    callCaptains(game);
    expect(captain.ship.xp).toBeCloseTo(2 * sailed, 9);
    callCaptains(game);
    expect(captain.ship.xp).toBeCloseTo(2 * sailed, 9);
    // The boat is as the ship is.
    expect(boat.ship.xp).toBe(captain.ship.xp);
  });

  it("nothing twice: a captain in sight on a way of their own learns at the end of it", () => {
    const game = openSea(gameAt({ x: 3000, y: 0 }));
    const leg = { from: game.home, left: game.tick, lands: game.tick + ticksIn(1) };
    const captain = command(game, {}, { order: null, leg });
    const boat = alongside(game, captain);
    boat.ship.x += 2 * LEVELS.mile;
    callCaptains(game);
    expect(captain.ship.xp).toBe(0);
  });

  it("an escort's way, when they are too far off to be seen", () => {
    const game = newGame("follow");
    const home = islandById(game.world, game.home);
    const [far] = game.world.islands
      .filter((i) => bandOrHub(seaOf(game.world.regions, i.region)) === "middling")
      .sort((a, b) => dist(b, home) - dist(a, home));
    anchorBy(game, far as Island);
    const captain = command(game, { kind: "sloop", drive: "diesel" });
    passCompany(game);
    expect(captain).toMatchObject({ island: far?.id, leg: { from: game.home } });
    expect(captain.ship.xp).toBe(0);
    game.tick = captain.leg?.lands ?? 0;
    passCompany(game);
    expect(captain.leg).toBeNull();
    const way = wayTo(game, game.home, (far as Island).id, "deep");
    expect(way).toBeGreaterThan(wayTo(game, game.home, (far as Island).id));
    expect(captain.ship.xp).toBeCloseTo(milesOf(way) * sailed, 9);
  });

  it("a raid met on patrol, and more from one held off", () => {
    const { game, islands } = archipelago(2);
    const region = regionOf(game, islands[0] as number);
    const meet = (held: boolean) => {
      const at = another(game, "meet");
      const captain = commission(at, islands[1] as number, { order: { kind: "patrol", region } });
      wearPatrols(at, region, 1, held, []);
      return captain.ship.xp;
    };
    expect([meet(false), meet(true)]).toEqual([fought, fought + won]);
  });

  it("a raid of a captain's own, won or lost", () => {
    const raids = (luck: boolean, from?: number) => {
      const game = neighbours();
      atWar(game, "bureau");
      Object.assign(powerOf(game, "bureau"), { coin: 500 });
      for (const d of game.domains) d.strength = 2;
      const { island } = game.domains.find((d) => d.by === "bureau") ?? { island: -1 };
      const order = { kind: "raid", on: "bureau" } as const;
      const leg = from === undefined ? null : { from: game.home, left: from, lands: game.tick };
      const captain = command(game, { hands: 10 }, { order, island, leg });
      game.rng = luckyRng((rng) => (luck ? next(rng) < 0.01 : next(rng) > 0.99));
      const [raid] = ofType(passCompany(game), "captain-raid");
      return { raid, captain, way: wayTo(game, game.home, island) };
    };
    const lucky = raids(true);
    expect(lucky.raid?.won).toBe(true);
    expect(lucky.captain.ship.xp).toBe(fought + won);
    const unlucky = raids(false);
    expect(unlucky.raid?.won).toBe(false);
    expect(unlucky.captain.ship.xp).toBe(fought);
    expect(FORAY.beaten).toBeLessThan(1);
    // The way there taught them something as well.
    const { captain, way } = raids(true, 0);
    expect(way).toBeGreaterThan(0);
    expect(captain.leg?.from).not.toBe(captain.island);
    expect(captain.ship.xp).toBeCloseTo(milesOf(way) * sailed + fought + won, 9);
  });
});

describe("what a fight does to a crew", () => {
  /** The player in a fight with one pirate, and a captain beside them, all as they are told to be. */
  function brawl(ends: { them?: Fighter["out"]; captain?: Fighter["out"] }, xp = 200) {
    const game = crowd([{}], [{ ship: { xp } }], { ship: { xp } });
    const [me, foe, ally] = battleOf(game).fighters as [Fighter, Fighter, Fighter];
    Object.assign(foe, { out: ends.them ?? null });
    Object.assign(ally, { out: ends.captain ?? null });
    const [captain] = game.captains as [Captain];
    const boat = game.boats.find((b) => b.id === ally.boat) as Boat;
    return { game, me, foe, ally, captain, boat };
  }
  const end = (game: Game): GameEvent[] => fight(game, { do: "brace" });

  it("teaches it something once it is over, and more if it was won", () => {
    const { game, captain } = brawl({ them: "struck" });
    const [over] = ofType(end(game), "battle-over");
    expect(over?.how).toBe("won");
    expect([game.ship.xp, captain.ship.xp]).toEqual([200 + fought + won, 200 + fought + won]);
    expect(findFault(game)).toBeNull();
    // Seeing to whoever was beaten teaches nothing more.
    obey(game, { type: "spoils", choose: "sink", take: {} });
    expect(game.battle).toBeNull();
    expect([game.ship.xp, captain.ship.xp]).toEqual([200 + fought + won, 200 + fought + won]);
  });

  it("teaches less where the other side got away", () => {
    const { game, captain } = brawl({ them: "fled" });
    expect(ofType(end(game), "battle-over")[0]?.how).toBe("they-fled");
    expect([game.ship.xp, captain.ship.xp]).toEqual([200 + fought, 200 + fought]);
  });

  it("teaches nothing to whoever ran", () => {
    const { game, captain } = brawl({ them: "struck", captain: "fled" });
    end(game);
    expect([game.ship.xp, captain.ship.xp]).toEqual([200 + fought + won, 200]);

    const ran = brawl({});
    Object.assign(ran.me, { at: { q: 8, r: 0 }, facing: 0, moves: 9, most: 9 });
    Object.assign(ran.foe, { at: { q: -6, r: 0 } });
    ran.game.rng = luckyRng(() => true);
    expect(ofType(fight(ran.game, { do: "flee" }), "battle-over")[0]?.how).toBe("fled");
    // Nor to whoever was left fighting when the player did.
    expect(ran.ally.out).toBeNull();
    expect([ran.game.ship.xp, ran.captain.ship.xp]).toEqual([200, 200]);
  });

  it("thins it out by the hands that were lost: a quarter gone with half of them", () => {
    const half = { xp: 400 };
    thinOut(half, 8, 4);
    expect(half.xp).toBe(300);
    const none = { xp: 400 };
    thinOut(none, 8, 8);
    // More of them know no less.
    thinOut(none, 4, 8);
    expect(none.xp).toBe(400);

    // One that nobody won: the others got away.
    const { game, captain, boat } = brawl({ them: "fled" }, 400);
    game.ship.hands = 4;
    boat.ship.hands = 6;
    end(game);
    expect(game.ship.xp).toBe(300 + fought);
    expect(captain.ship.xp).toBe(350 + fought);
    // The boat a captain is seen as knows what the ship does.
    expect(boat.ship.xp).toBe(captain.ship.xp);
  });

  it("never leaves it knowing less for a fight it won, whoever that cost", () => {
    const { game, captain, boat } = brawl({ them: "struck" }, 400);
    game.ship.hands = 1;
    boat.ship.hands = 4;
    end(game);
    expect([game.ship.xp, captain.ship.xp, boat.ship.xp]).toEqual([400, 400, 400]);
    // With few enough lost, it is still the better for it.
    const near = brawl({ them: "sunk" }, 100);
    near.game.ship.hands = 6;
    end(near.game);
    expect(near.game.ship.xp).toBeCloseTo(87.5 + fought + won, 9);
    // One that ran while the others won it has won nothing.
    const ran = brawl({ them: "struck", captain: "fled" }, 400);
    ran.boat.ship.hands = 4;
    end(ran.game);
    expect(ran.captain.ship.xp).toBe(300);
  });

  it("thins it, and teaches a captain's something, when it was lost", () => {
    const { game, me, captain, boat } = brawl({ captain: "fled" }, 400);
    boat.ship.hands = 4;
    me.out = "sunk";
    const stayed = brawl({}, 400);
    stayed.boat.ship.hands = 4;
    stayed.me.out = "sunk";
    for (const g of [game, stayed.game]) expect(ofType(end(g), "battle-over")[0]?.how).toBe("lost");
    expect(captain.ship.xp).toBe(300);
    expect(stayed.captain.ship.xp).toBe(300 + fought);
    expect(game.ship.xp).toBe(0);
  });

  it("thins it when the player runs", () => {
    const { game, me, foe, captain, boat } = brawl({}, 400);
    Object.assign(me, { at: { q: 8, r: 0 }, facing: 0, moves: 9, most: 9 });
    Object.assign(foe, { at: { q: -6, r: 0 } });
    game.ship.hands = boat.ship.hands = 4;
    expect(ofType(fight(game, { do: "flee" }), "battle-over")[0]?.how).toBe("fled");
    expect([game.ship.xp, captain.ship.xp]).toEqual([300, 300]);
  });

  it("changes nothing before the end, because the odds go by it", () => {
    const { game, captain } = brawl({}, 400);
    game.ship.hands = 4;
    const [xp, theirs] = [game.ship.xp, captain.ship.xp];
    fight(game, { do: "brace" });
    expect(game.battle?.stage).toBe("fight");
    expect([game.ship.xp, captain.ship.xp]).toEqual([xp, theirs]);
    expect(step(game, [])).toEqual([]);
    expect(game.ship.xp).toBe(xp);
  });

  it("is counted in what the player's ship comes to before the next one", () => {
    const game = meetAtSea();
    game.ship.xp = 99;
    const [foe] = game.boats as [Boat];
    startBattle(game, foe.id, "you");
    const [, f] = battleOf(game).fighters as [Fighter, Fighter];
    f.out = "sunk";
    const was = strengthOf(game.ship);
    expect(ofType(end(game), "battle-over")[0]?.how).toBe("they-sank");
    expect(standingOf(game.ship)).toBe(ABLE);
    expect(strengthOf({ ...game.ship, hull: 100, rig: 100 })).toBeGreaterThan(was);
  });
});

describe("a crew's standing belongs to the ship", () => {
  it("and goes down with it", () => {
    const game = newGame("down");
    game.ship.xp = 500;
    loseShip(game, "lost-over-rim");
    expect(game.ship.xp).toBe(0);
  });

  it("so changing ships changes crews, and the old one keeps its own", () => {
    const game = gameAtHome();
    layUp(game, "cutter", { xp: 120 });
    game.ship.xp = 500;
    obey(game, { type: "take-ship", which: 0 });
    expect([game.ship.kind, game.ship.xp]).toEqual(["cutter", 120]);
    expect(game.laidUp[0]?.ship.xp).toBe(500);
    expect(findFault(game)).toBeNull();
  });

  it("and isn't changed by taking hands on, or by leaving some ashore", () => {
    const game = gameAtHome();
    game.ship.xp = 500;
    game.stores.provisions = 100;
    game.coin = 500;
    const { hands } = game.ship;
    obey(game, { type: "hire" });
    expect(game.ship.hands).toBeGreaterThan(hands);
    expect(game.ship.xp).toBe(500);
  });

  it("so a prize that is sent home doesn't get what the player's crew knows", () => {
    const game = meetAtSea({ xp: 500, hands: 5 });
    const boat = addBoat(game, { hands: 1 });
    expect(sendHome(game, boat)).toBeNull();
    expect(game.laidUp[0]?.ship).toMatchObject({ hands: 1, xp: 0 });
    expect(game.ship.xp).toBe(500);
  });

  it("starts from nothing in a ship that was taken", () => {
    const game = meetAtSea({ xp: 500 });
    const boat = addBoat(game, { hands: 3 });
    joinBattle(game, boat);
    const [, foe] = battleOf(game).fighters as [Fighter, Fighter];
    foe.out = "struck";
    fight(game, { do: "brace" });
    obey(game, { type: "spoils", choose: "commandeer", take: {} });
    expect(game.ship).toBe(boat.ship);
    expect(game.ship.xp).toBe(0);
    expect(findFault(game)).toBeNull();
  });
});

it("a captain's crew keeps what it knows through every pass of the clock", () => {
  const game = openSea(gameAt({ x: 3000, y: 0 }));
  const captain = command(game, { xp: 333 });
  const boat = alongside(game, captain);
  passCaptains(game, 1 / ticksIn(1));
  expect([captain.ship.xp, boat.ship.xp]).toEqual([333, 333]);
});

it("a captain's boat has the engine, the fire and the battery of the ship, and the crew's experience", () => {
  const game = openSea(gameAt({ x: 3000, y: 0 }));
  const own = { drive: "solar", fire: 0.4, charge: 0.35, xp: 333 } as const;
  const captain = command(game, own);
  expect(alongside(game, captain).ship).toMatchObject(own);
  callCaptains(game);
  Object.assign(captain.ship, { drive: "steam", fire: 0.9, charge: 0.1, xp: 420 });
  callCaptains(game);
  expect(boatOf(game, captain)?.ship).toMatchObject({
    drive: "steam",
    fire: 0.9,
    charge: 0.1,
    xp: 420,
  });
});

it("a crew keeps what it knows when something else is put in to drive the ship", () => {
  const game = openSea(gameAt({ x: 3000, y: 0 }));
  game.ship.xp = 333;
  for (const drive of ["steam", "solar", "sail"] as const) {
    fitDrive(game, drive);
    expect(game.ship).toMatchObject({ drive, xp: 333 });
  }
});

it("a captain's boat has the battery and the fire that their ship has", () => {
  const game = newGame("charged");
  const captain = command(game, { drive: "solar", charge: 0.6, fire: 0.25 });
  expect(alongside(game, captain).ship).toMatchObject({ charge: 0.6, fire: 0.25 });
  callCaptains(game);
  expect(captain.ship).toMatchObject({ charge: 0.6, fire: 0.25 });
});
