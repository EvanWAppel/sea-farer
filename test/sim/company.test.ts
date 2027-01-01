import { describe, expect, it } from "vitest";
import { FIELD } from "../../src/content/battle";
import { TRAFFIC } from "../../src/content/boats";
import { LOYALTY, RAIDING, SUPPLY } from "../../src/content/captains";
import { COMPANY, FORAY } from "../../src/content/company";
import { FITTINGS } from "../../src/content/fittings";
import { SUPPLY as SHELVES } from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import type { PowerId } from "../../src/content/powers";
import { type Effects, TRADES } from "../../src/content/trades";
import { CREW, FLEET } from "../../src/content/tuning";
import { startBattle } from "../../src/sim/battle";
import { boatInReach, keepCompany } from "../../src/sim/boats";
import { captainRoom, passCaptains } from "../../src/sim/captains";
import { noGoods } from "../../src/sim/cargo";
import { crewFor, edgeOver, sidesFor, withPlayer, withThem } from "../../src/sim/company";
import { callCaptains, nearestIsland } from "../../src/sim/convoy";
import { givePassage } from "../../src/sim/deep-passage";
import { findFault } from "../../src/sim/faults";
import { sendHome } from "../../src/sim/fleet";
import { chooseAct } from "../../src/sim/foe";
import { passCompany, quarryFor } from "../../src/sim/forays";
import { type Command, type Game, type GameEvent, newGame, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { hexDistance } from "../../src/sim/hex";
import { sailToward } from "../../src/sim/pilot";
import { powerOf } from "../../src/sim/powers";
import { guardOff } from "../../src/sim/raids";
import { following, reasonable } from "../../src/sim/reasonableSea";
import { bandOrHub, landOf } from "../../src/sim/regions";
import { next, type Rng, seedRng } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import { appetiteOf } from "../../src/sim/stability";
import type { Boat, Captain, Fighter } from "../../src/sim/state";
import { ticksIn } from "../../src/sim/state";
import { regionAt } from "../../src/sim/world";
import { addBoat, meetAtSea } from "../helpers/battle";
import { alongside, boatOf, command } from "../helpers/captains";
import { agreed, atWar, neighbours, viewOf } from "../helpers/dealings";
import { acrossRim, besideOcean } from "../helpers/deeps";
import { seaOf } from "../helpers/difficulty";
import { anchorBy, anchorHome, calmWind, gameAt, ofType, openSea } from "../helpers/game";
import { afloat, emptyRealm, give, islandsWith } from "../helpers/powers";
import { luckyRng } from "../helpers/rng";
import { hold } from "../helpers/upkeep";

const why = (events: GameEvent[]) => ofType(events, "refused").map((e) => e.why);
const SLOW = 15;

/** Time passing for captains and nothing else. */
function pass(game: Game, days: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (const end = game.tick + ticksIn(days); game.tick < end; ) {
    game.tick += SLOW;
    const days = SLOW / ticksIn(1);
    events.push(...passCaptains(game, days), ...passCompany(game));
  }
  return events;
}

/** Nobody wants a word, so that the player can get on. */
function leaveAlone(game: Game): void {
  game.meeting = null;
  game.quiet = game.tick + 1000;
}

/** At sea by home, in company with one captain. */
function together(ship = {}, rest: Partial<Omit<Captain, "ship">> = {}) {
  const game = openSea(gameAt({ x: 3000, y: 0 }));
  givePassage(game);
  game.ship.gear = ["muskets"];
  const captain = command(game, ship, rest);
  return { game, captain, boat: alongside(game, captain) };
}

describe("a captain near the player", () => {
  it("is a boat of theirs, with a ship that is a copy", () => {
    const { captain, boat } = together({ hands: 7, hull: 63, gear: ["guns"] });
    expect(boat).toMatchObject({ captain: captain.id, name: captain.called, kind: "patrol" });
    expect(boat.ship).toMatchObject({ kind: "cutter", hands: 7, hull: 63, gear: ["guns"] });
    expect(boat.ship.hold).toEqual(captain.ship.hold);
    expect(boat.ship.hold).not.toBe(captain.ship.hold);
    expect(boat.ship.gear).not.toBe(captain.ship.gear);
  });

  it("is only ever one boat, and none at all when far away", () => {
    const { game } = together();
    callCaptains(game);
    expect(game.boats).toHaveLength(1);
    game.boats = [];
    game.ship.x = -9000;
    callCaptains(game);
    expect(game.boats).toEqual([]);
  });

  it("goes from sight once in harbour with nothing to do", () => {
    const { game, captain, boat } = together();
    captain.order = null;
    captain.leg = null;
    callCaptains(game);
    expect(boatOf(game, captain)).toBe(boat);
    boat.ship.anchored = true;
    callCaptains(game);
    expect(boatOf(game, captain)).toBeNull();
  });

  it("is friendly: a word costs nothing, and there is nothing to demand or attack", () => {
    const { game, boat } = together();
    expect(why(obey(game, { type: "hail", boat: boat.id }))).toEqual([]);
    expect(game.meeting).toMatchObject({ boat: boat.id, toll: null });
    expect(ofType(obey(game, { type: "talk" }), "gossip")).toHaveLength(1);
    expect(why(obey(game, { type: "demand" }))).toEqual(["not-now"]);
    expect(why(obey(game, { type: "attack" }))).toEqual(["not-now"]);
    expect(game.battle).toBeNull();
    obey(game, { type: "part" });
    expect(game.meeting).toBeNull();
    expect(boat.shy).toBe(0);
  });

  it("is only hailed when there is nobody else to", () => {
    const { game, boat } = together();
    expect(boatInReach(game)).toBe(boat);
    const other = addBoat(game, { x: game.ship.x + 240, y: 0 }, "trader");
    expect(boatInReach(game)).toBe(other);
  });

  it("doesn't stop there being as many others about", () => {
    const busy = (company: boolean) => {
      const game = newGame("traffic");
      anchorHome(game);
      if (company) command(game, { gear: [] });
      for (let i = 0; i < 20; i++) keepCompany(game);
      return game.boats.filter((b) => b.captain === undefined);
    };
    expect(busy(true).map((b) => b.kind)).toEqual(busy(false).map((b) => b.kind));
  });
});

describe("an escort", () => {
  it("keeps near the player, in a slower ship too, and comes along when they turn", () => {
    const { game, captain } = together({ kind: "leviathan", hands: 30 });
    game.ship.kind = "skiff";
    const away = () => dist(boatOf(game, captain)?.ship ?? { x: 1e9, y: 0 }, game.ship);
    const seen: number[] = [];
    for (let i = 0; i < 3600; i++) {
      leaveAlone(game);
      const to = i < 1800 ? { x: 9000, y: 0 } : { x: 3000, y: 9000 };
      step(game, i % 30 === 0 ? sailToward(game, to) : []);
      if (i > 900) seen.push(away());
    }
    expect(Math.max(...seen)).toBeLessThan(900);
    seen.sort((a, b) => a - b);
    expect(seen[Math.floor(seen.length / 2)]).toBeLessThan(400);
  });

  it("catches up when it has been left", () => {
    const { game, captain, boat } = together();
    calmWind(game);
    Object.assign(boat.ship, { x: game.ship.x - 2000 });
    for (let i = 0; i < 1800; i++) {
      leaveAlone(game);
      step(game, i % 30 === 0 ? sailToward(game, { x: 9000, y: 0 }) : []);
    }
    expect(boatOf(game, captain)).toBe(boat);
    expect(dist(boat.ship, game.ship)).toBeLessThan(700);
  });

  it("comes into harbour with the player, and is there and not at sea", () => {
    const game = newGame("harbour");
    anchorHome(game);
    const captain = command(game, {}, { leg: null });
    const boat = alongside(game, captain, 0, 0);
    // Out to sea from the player, clear of the land.
    const land = landOf(game, game.home);
    const out = 1 + 200 / dist(game.ship, land);
    boat.ship.x = land.x + (game.ship.x - land.x) * out;
    boat.ship.y = land.y + (game.ship.y - land.y) * out;
    for (let i = 0; i < 600; i++) {
      leaveAlone(game);
      step(game, []);
    }
    expect(boat.ship.anchored).toBe(true);
    expect(captain).toMatchObject({ island: game.home, leg: null });
    expect(findFault(game)).toBeNull();
  });

  it("an unseen escort follows to a reachable island even when a deep island is closer", () => {
    const game = emptyRealm();
    besideOcean(game);
    const c = command(game);
    passCompany(game);
    expect(c.island).not.toBe(nearestIsland(game, game.ship));
    expect(c.island).toBe(nearestIsland(game, game.ship, c.ship));
  });

  it("follows as a number when it is too far to be a boat, and is one again when near", () => {
    const game = newGame("follow");
    const home = landOf(game, game.home);
    const [far] = game.world.islands
      .filter((i) => bandOrHub(seaOf(game.world.regions, i.region)) === "middling")
      .sort((a, b) => dist(b, home) - dist(a, home));
    if (!far) throw new Error("nowhere far");
    anchorBy(game, far);
    game.coin = 1000;
    const captain = command(game, { kind: "brig", hands: 9, gear: ["muskets", "strakes"] });
    pass(game, 0.1);
    callCaptains(game);
    expect(captain).toMatchObject({ island: far.id, leg: { from: game.home } });
    expect(boatOf(game, captain)).toBeNull();
    expect(findFault(game)).toBeNull();
    // The longest there is.
    pass(game, 12);
    callCaptains(game);
    expect(boatOf(game, captain)).not.toBeNull();
    expect(dist(boatOf(game, captain)?.ship as Boat["ship"], far)).toBeLessThan(1000);
  });

  it("leaves a number behind that goes on from where the boat was", () => {
    const { game, captain, boat } = together();
    callCaptains(game);
    expect(captain.leg).toMatchObject({ left: game.tick });
    expect(captain.leg?.lands).toBeGreaterThan(game.tick);
    expect(boat.captain).toBe(captain.id);
  });

  it("eats from its own hold at sea, and goes slower when that is empty", () => {
    const { game, captain } = together({ hands: 8 });
    callCaptains(game);
    const before = game.ship.hold.provisions;
    pass(game, 3);
    expect(captain.ship.hold.provisions).toBe(30 - Math.floor(3 * 8 * CREW.eats));
    expect(game.ship.hold.provisions).toBe(before);
    captain.ship.hold = noGoods();
    pass(game, 1);
    expect(captain.ship.hungry).toBe(true);
  });

  it("can provision an escort even when no more cargo fits on board or ashore", () => {
    const game = newGame("packed escort");
    anchorHome(game);
    game.stores = noGoods({ provisions: 40, planks: SHELVES.storehouse });
    const captain = command(game, { hands: 8, hold: noGoods() });
    captain.ship.hold.planks = captainRoom(captain);
    passCompany(game);
    expect(captain.ship.hold.provisions).toBe(
      Math.min(18, Math.ceil(8 * CREW.eats * COMPANY.packs)),
    );
    expect(captain.ship.hold.planks).toBe(captainRoom(captain));
  });

  it("is fed and mended in the player's harbours, from the stores", () => {
    const game = newGame("fed");
    anchorHome(game);
    game.stores = noGoods({ provisions: 40 });
    const captain = command(game, { hands: 8, hull: 50, rig: 50, hold: noGoods() });
    pass(game, 1);
    const packs = Math.ceil(8 * CREW.eats * COMPANY.packs);
    expect(captain.ship.hold.provisions).toBe(packs);
    expect(game.stores.provisions).toBe(40 - packs);
    expect(captain.ship.hull).toBeCloseTo(50 + RAIDING.mends, 0);
    expect(captain.ship.rig).toBeCloseTo(50 + RAIDING.mends, 0);
  });
});

describe("who fights", () => {
  const LONG = COMPANY.joins + 300;

  it("is everybody armed and near, with orders to escort or patrol, up to three a side", () => {
    const { game, captain, boat } = together();
    expect(withPlayer(game)).toEqual([boat]);
    captain.order = {
      kind: "supply",
      from: game.home,
      to: game.home,
      market: { sell: "ore", budget: 0 },
    };
    expect(withPlayer(game)).toEqual([]);
    captain.order = { kind: "patrol", region: 0 };
    expect(withPlayer(game)).toEqual([boat]);
    boat.ship.gear = [];
    expect(withPlayer(game)).toEqual([]);
    boat.ship.gear = ["muskets"];
    boat.ship.x = game.ship.x + LONG;
    expect(withPlayer(game)).toEqual([]);
    boat.ship.x = game.ship.x;
    for (let i = 0; i < 3; i++) alongside(game, command(game));
    expect(withPlayer(game)).toHaveLength(2);
  });

  it("is on the other side whoever is of a mind, and never more than came with the player", () => {
    const { game } = together();
    const foe = addBoat(game);
    const other = addBoat(game, { y: 300 });
    const mate = addBoat(game, { y: 600 });
    mate.lead = foe.id;
    addBoat(game, { y: 100 }, "trader");
    // Its own first, though the other is nearer.
    expect(withThem(game, foe, 1)).toEqual([mate]);
    expect(withThem(game, foe, 2)).toEqual([mate, other]);
    expect(withThem(game, foe, 0)).toEqual([]);
    other.mood = "fleeing";
    expect(withThem(game, foe, 2)).toEqual([mate]);
    mate.shy = game.tick + 100;
    expect(withThem(game, foe, 2)).toEqual([]);
  });

  it("is ships of the same flag for a ship with one", () => {
    const { game } = together();
    const foe = Object.assign(addBoat(game, {}, "patrol"), { flag: "bureau" as const });
    const same = Object.assign(addBoat(game, {}, "patrol"), { flag: "bureau" as const });
    Object.assign(addBoat(game, {}, "patrol"), { flag: "salvage" as const });
    addBoat(game);
    expect(withThem(game, foe, 2)).toEqual([same]);
  });

  it("is nobody else when the player is alone", () => {
    const game = meetAtSea();
    addBoat(game, { y: 100 });
    addBoat(game, { y: 200 });
    startBattle(game, 1, "you");
    expect(game.battle?.fighters.map((f) => f.boat)).toEqual([null, 1]);
  });

  it("starts apart, in open water, with nobody in the same place", () => {
    const { game, captain } = together();
    const foe = addBoat(game);
    addBoat(game, { y: 100 });
    addBoat(game, { y: 200 });
    alongside(game, command(game));
    startBattle(game, foe.id, "you");
    const { fighters } = game.battle as NonNullable<Game["battle"]>;
    expect(fighters.map((f) => f.side)).toEqual(["you", "them", "them", "them", "you", "you"]);
    expect(fighters[4]?.boat).toBe(boatOf(game, captain)?.id);
    expect(new Set(fighters.map((f) => `${f.at.q},${f.at.r}`)).size).toBe(6);
    expect(findFault(game)).toBeNull();
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("starts with captains nearer the enemy than the player is", () => {
    const { game } = together();
    const foe = addBoat(game);
    startBattle(game, foe.id, "you");
    const [me, them, captain] = (game.battle as NonNullable<Game["battle"]>).fighters;
    if (!me || !them || !captain) throw new Error("somebody stayed away");
    expect(hexDistance(captain.at, them.at)).toBe(hexDistance(me.at, them.at) - COMPANY.van);
  });

  it("weighs its chances against everybody", () => {
    const game = meetAtSea({ hands: 5 }, { hands: 5 });
    const foe = game.boats[0] as Boat;
    const alone = edgeOver(game, foe);
    alongside(game, command(game, { hands: 9 }));
    const helped = edgeOver(game, foe);
    expect(helped).toBeLessThan(alone / 2);
    addBoat(game, { y: 100 });
    expect(edgeOver(game, foe)).toBeGreaterThan(helped * 1.2);
  });
});

describe("a save in the middle of a fight in company", () => {
  const fight = () => {
    const { game } = together();
    const foe = addBoat(game);
    addBoat(game, { y: 100 });
    addBoat(game, { y: 200 });
    alongside(game, command(game));
    alongside(game, command(game));
    startBattle(game, foe.id, "you");
    return { game, fighters: (game.battle as NonNullable<Game["battle"]>).fighters };
  };

  it("has nobody on the wrong side, and no more than three on one", () => {
    const { game, fighters } = fight();
    expect(findFault(game)).toBeNull();
    const captain = fighters[4] as Fighter;
    captain.side = "them";
    expect(findFault(game)).toBe("fighters");
    captain.side = "you";
    const spare = game.boats.find((b) => !fighters.some((f) => f.boat === b.id)) as Boat;
    expect(spare.captain).toBeDefined();
    fighters.push({ ...structuredClone(captain), boat: spare.id, at: { q: -6, r: 0 } });
    expect(findFault(game)).toBe("fighters");
  });

  it("still has everybody in it, whoever would sooner be gone", () => {
    const { game, fighters } = fight();
    for (const captain of game.captains) Object.assign(captain, { loyalty: 0, order: null });
    const [first] = game.captains;
    const offer = { by: "bureau", coin: 9, until: game.tick } as const;
    Object.assign(first as Captain, { offer, loyalty: 5 });
    const { length } = fighters;
    pass(game, 0.2);
    expect(game.captains).toHaveLength(3);
    expect(game.battle?.fighters).toHaveLength(length);
    expect(findFault(game)).toBeNull();
    // Afterwards nothing keeps them.
    game.battle = null;
    game.coin = 0;
    pass(game, 0.2);
    expect(game.captains.length).toBeLessThan(3);
  });
});

/** The player and a captain against one pirate, with whatever luck. */
function brawl(theirs = {}, ship = {}) {
  const game = meetAtSea({ hands: 5 }, { kind: "cutter", hands: 6, ...theirs });
  const captain = command(game, { hands: 8, ...ship });
  const boat = alongside(game, captain);
  startBattle(game, 1, "you");
  const fighters = (game.battle as NonNullable<Game["battle"]>).fighters;
  return { game, captain, boat, me: fighters[0], foe: fighters[1], ally: fighters[2] };
}

const act = (game: Game, act: Extract<Command, { type: "battle" }>["act"]) =>
  obey(game, { type: "battle", act });

describe("orders in a fight", () => {
  it("are given to each ship in turn", () => {
    const { game } = brawl();
    expect(game.battle?.turn).toBe(0);
    act(game, { do: "end" });
    expect(game.battle?.turn).toBe(2);
    act(game, { do: "end" });
    expect(game.battle).toMatchObject({ turn: 0, round: 2 });
  });

  it("can be left to a captain, who does what the computer would", () => {
    const { game, ally } = brawl();
    act(game, { do: "end" });
    const byHand = structuredClone({ ...game, world: null });
    const played = { ...byHand, world: game.world } as Game;
    for (let i = 0; i < 12 && played.battle?.turn === 2; i++) act(played, chooseAct(played, 2));
    act(game, { do: "leave-to-them" });
    expect(game.battle?.fighters).toEqual(played.battle?.fighters);
    expect(game.battle).toMatchObject({ turn: 0, round: 2 });
    expect(ally).not.toHaveProperty("alone");
    // Only for the one turn.
    act(game, { do: "end" });
    expect(game.battle?.turn).toBe(2);
  });

  it("can be left to them for the rest of the fight", () => {
    const { game, ally } = brawl();
    act(game, { do: "end" });
    act(game, { do: "leave-to-them", always: true });
    expect(ally?.alone).toBe(true);
    expect(findFault(game)).toBeNull();
    const { round } = game.battle as NonNullable<Game["battle"]>;
    act(game, { do: "end" });
    if (game.battle?.stage === "fight")
      expect(game.battle).toMatchObject({ turn: 0, round: round + 1 });
  });

  it("can't be left to anybody for the player's own ship", () => {
    const { game } = brawl();
    const before = structuredClone(game.battle);
    expect(why(act(game, { do: "leave-to-them" }))).toEqual(["not-now"]);
    expect(why(act(game, { do: "leave-to-them", always: true }))).toEqual(["not-now"]);
    expect(game.battle).toEqual(before);
  });
});

describe("the end of a fight in company", () => {
  it("copies what happened to a captain's ship back, and pleases them", () => {
    const { game, captain, boat, foe } = brawl();
    Object.assign(boat.ship, { hull: 40, rig: 30, hands: 4 });
    Object.assign(foe ?? {}, { out: "struck" });
    Object.assign(game.battle as object, { stage: "spoils" });
    obey(game, { type: "spoils", choose: "sink", take: {} });
    expect(game.battle).toBeNull();
    expect(captain.ship).toMatchObject({ hull: 40, rig: 30, hands: 4 });
    expect(captain.loyalty).toBe(60 + LOYALTY.won);
    expect(dist(boat.ship, game.ship)).toBeLessThan(600);
    expect(findFault(game)).toBeNull();
  });

  /** End the fight for the player's ship, with everybody's luck set. */
  function lose(luck: (rng: Rng) => boolean, out: "sunk" | "fled" | null = null) {
    const all = brawl({ hands: 9, gear: ["muskets", "guns"] });
    if (out) Object.assign(all.ally ?? {}, { out });
    Object.assign(all.game.ship, { hull: 0.001, hands: 1 });
    all.game.rng = luckyRng(luck);
    let events: GameEvent[] = [];
    for (let i = 0; i < 40 && all.game.battle?.stage === "fight"; i++)
      events = act(all.game, { do: "end" });
    return { ...all, events };
  }

  it("comes when the player's own ship is lost, and captains get away if they can", () => {
    const { game, captain, events } = lose(() => true, "fled");
    expect(ofType(events, "battle-over").map((e) => e.how)).toEqual(["lost"]);
    expect(game.captains).toEqual([captain]);
    expect(captain.loyalty).toBeLessThan(60);
    expect(game.battle).toBeNull();
    expect(findFault(game)).toBeNull();
  });

  it("leaves captains to get away when the player goes, which hooks make harder", () => {
    const leave = (roll: number, hooked: boolean) => {
      const { game, me, foe, ally } = brawl({ gear: hooked ? ["grapnels"] : [] });
      Object.assign(me ?? {}, { at: { q: 8, r: 0 }, facing: 0, moves: 9, most: 9 });
      Object.assign(foe ?? {}, { at: { q: -4, r: 0 } });
      Object.assign(ally ?? {}, { at: { q: -3, r: 0 } });
      game.rng = luckyRng((rng) => Math.abs(next(rng) - roll) < 0.02);
      const events = act(game, { do: "flee" });
      expect(ofType(events, "battle-over").map((e) => e.how)).toEqual(["fled"]);
      expect(findFault(game)).toBeNull();
      expect(ofType(events, "captain-sunk")).toHaveLength(1 - game.captains.length);
      return game.captains.length === 1;
    };
    expect(leave(COMPANY.away - 0.05, false)).toBe(true);
    expect(leave(COMPANY.away + 0.05, false)).toBe(false);
    expect(leave(COMPANY.hooked - 0.05, true)).toBe(true);
    expect(leave(COMPANY.hooked + 0.05, true)).toBe(false);
  });

  it("is the end of a captain whose ship sinks", () => {
    const { game, captain, foe, ally } = brawl();
    Object.assign(ally ?? {}, { out: "sunk" });
    Object.assign(foe ?? {}, { out: "struck" });
    Object.assign(game.battle as object, { stage: "spoils" });
    const events = obey(game, { type: "spoils", choose: "sink", take: {} });
    const { name, called } = captain;
    expect(ofType(events, "captain-sunk")).toEqual([{ type: "captain-sunk", name, called }]);
    expect(game.captains).toEqual([]);
    expect(boatOf(game, captain)).toBeNull();
    expect(findFault(game)).toBeNull();
  });

  it("gives back a captain who struck if the player wins, and not if they leave", () => {
    const won = brawl();
    Object.assign(won.ally ?? {}, { out: "struck" });
    Object.assign(won.foe ?? {}, { out: "struck" });
    Object.assign(won.game.battle as object, { stage: "spoils" });
    obey(won.game, { type: "spoils", choose: "sink", take: {} });
    expect(won.game.captains).toEqual([won.captain]);

    const left = brawl();
    Object.assign(left.ally ?? {}, { out: "struck" });
    // At the edge, bow out, with nobody near: the player can go.
    Object.assign(left.me ?? {}, { at: { q: 8, r: 0 }, facing: 0, moves: 9, most: 9 });
    Object.assign(left.foe ?? {}, { at: { q: -6, r: 0 } });
    const events = act(left.game, { do: "flee" });
    expect(ofType(events, "battle-over").map((e) => e.how)).toEqual(["fled"]);
    const { name, called } = left.captain;
    expect(ofType(events, "captain-gone")).toEqual([
      { type: "captain-gone", name, called, by: null, ship: true },
    ]);
    expect(left.game.captains).toEqual([]);
    expect(findFault(left.game)).toBeNull();
  });

  it("lets the player change ships while there is another beaten one to see to", () => {
    const { game } = together();
    Object.assign(game.ship, { kind: "sloop", hands: 14 });
    const foe = addBoat(game, { kind: "skiff", hands: 2 });
    addBoat(game, { kind: "skiff", hands: 2, y: 100 });
    alongside(game, command(game));
    startBattle(game, foe.id, "you");
    const { fighters } = game.battle as NonNullable<Game["battle"]>;
    for (const f of fighters) if (f.side === "them") f.out = "struck";
    Object.assign(game.battle as object, { stage: "spoils" });
    obey(game, { type: "spoils", choose: "commandeer", take: {} });
    expect(game.ship.kind).toBe("skiff");
    expect(game.battle?.stage).toBe("spoils");
    expect(findFault(game)).toBeNull();
    obey(game, { type: "spoils", choose: "sink", take: {} });
    expect(game.battle).toBeNull();
    expect(findFault(game)).toBeNull();
  });

  it("lets an escort with hands to spare send a prize home", () => {
    const { game, boat, foe, captain } = brawl({ kind: "brig", hands: 2 });
    game.ship.hands = 1;
    const crew = Math.ceil(HULLS.brig.minHands * FLEET.prize);
    boat.ship.hands = HULLS.cutter.minHands + crew;
    expect(crewFor(game, crew)).toBe(boat.ship);
    expect(crewFor(game, crew + 1)).toBeNull();
    Object.assign(foe ?? {}, { out: "struck" });
    Object.assign(game.battle as object, { stage: "spoils" });
    obey(game, { type: "spoils", choose: "send", take: {} });
    expect(game.laidUp).toHaveLength(1);
    expect(game.ship.hands).toBe(1);
    expect(captain.ship.hands).toBe(HULLS.cutter.minHands);
  });

  it("doesn't let them if they haven't", () => {
    const { game, boat } = brawl({ kind: "brig" });
    game.ship.hands = 1;
    boat.ship.hands = HULLS.cutter.minHands;
    expect(sendHome(game, game.boats[0] as Boat)).toBe("no-hands");
  });
});

describe("the computer, with several a side", () => {
  it("breaks off when the ship the others came with is beaten", () => {
    const { game } = together({ hands: 8 });
    const foe = addBoat(game, { hands: 5 });
    const mate = addBoat(game, { hands: 5, y: 200 });
    mate.lead = foe.id;
    startBattle(game, foe.id, "you");
    const { fighters } = game.battle as NonNullable<Game["battle"]>;
    // At the edge and pointing out, with nobody holding it: it could go, and doesn't.
    Object.assign(fighters[2] as object, { at: { q: 8, r: 0 }, facing: 0, moves: 9, most: 9 });
    expect(chooseAct(game, 2)).not.toEqual({ do: "flee" });
    Object.assign(fighters[1] as object, { out: "struck" });
    expect(chooseAct(game, 2)).toEqual({ do: "flee" });
  });

  it("goes for the one nearest beaten, when either is as easy to hit", () => {
    const shotAt = (first: number, second: number) => {
      const game = meetAtSea({ kind: "cutter", hands: 8 }, { kind: "cutter", hands: 8 });
      const captains = [first, second].map((hands) => {
        const captain = command(game, { hands: 8 });
        Object.assign(alongside(game, captain).ship, { hands: 8 });
        return { captain, hands };
      });
      startBattle(game, 1, "you");
      const battle = game.battle as NonNullable<Game["battle"]>;
      const [me, foe, one, two] = battle.fighters;
      // One on either side of it, the same way off and the same to the wind, and the player far away.
      Object.assign(battle, { land: [], drift: null, wind: { to: 0, strength: 1 }, turn: 1 });
      Object.assign(foe ?? {}, { at: { q: 0, r: 0 }, facing: 0, moves: 0 });
      Object.assign(me ?? {}, { at: { q: -8, r: 0 } });
      Object.assign(one ?? {}, { at: { q: 0, r: 2 } });
      Object.assign(two ?? {}, { at: { q: 2, r: -2 } });
      for (const f of battle.fighters) f.braced = false;
      for (const { captain, hands } of captains)
        Object.assign(boatOf(game, captain)?.ship ?? {}, { hands });
      const chosen = chooseAct(game, 1);
      return "at" in chosen ? chosen.at : chosen.do;
    };
    expect(shotAt(4, 8)).toBe(2);
    expect(shotAt(8, 4)).toBe(3);
  });
});

describe("packs", () => {
  /** What turns up in middling waters, over many tries. */
  function turnUp(captains: number, ring = "middling") {
    let [packs, mates] = [0, 0];
    for (let seed = 0; seed < 12; seed++) {
      const game = newGame("packs");
      game.rng = seedRng(`pack ${seed}`);
      const at = game.world.islands.find(
        (i) => bandOrHub(seaOf(game.world.regions, i.region)) === ring,
      );
      if (!at) throw new Error("no such ring");
      Object.assign(game.ship, { x: at.x + at.reach + 400, y: at.y, anchored: false });
      game.region = at.region;
      for (let i = 0; i < captains; i++) alongside(game, command(game));
      for (let i = 0; i < 12; i++) {
        game.boats = game.boats.filter((b) => b.captain !== undefined);
        keepCompany(game);
        packs += game.boats.filter((b) => b.kind === "pirate" && b.lead === undefined).length;
        mates += game.boats.filter((b) => b.lead !== undefined).length;
      }
      expect(findFault(game)).toBeNull();
    }
    return { packs, mates };
  }

  it("come in proportion to the company the player keeps, and not to a player alone", () => {
    const alone = turnUp(0);
    expect(alone.packs).toBeGreaterThan(10);
    expect(alone.mates).toBe(0);
    const one = turnUp(1);
    const two = turnUp(2);
    expect(one.mates).toBeGreaterThan(0);
    expect(one.mates).toBeLessThanOrEqual(one.packs);
    expect(two.mates / two.packs).toBeGreaterThan(1.3 * (one.mates / one.packs));
  });

  it("keeps pack mates outside home when pirates appear along the border", () => {
    const game = emptyRealm();
    Object.assign(game.ship, { x: -2000, y: -36000, kind: "frigate", anchored: false });
    game.region = regionAt(game.world, game.ship).id;
    alongside(game, command(game, { kind: "frigate" }));
    // The lead appears less than one station from home, with a mate due on the home side.
    game.rng = seedRng("border pack 34");
    keepCompany(game);
    expect(game.boats.some((b) => b.kind === "pirate" && following(game.world, b.ship) > 0)).toBe(
      true,
    );
    for (const b of game.boats)
      if (b.lead !== undefined) expect(reasonable(game.world, b.ship)).toBe(false);
  });

  it("don't come close to home", () => {
    expect(turnUp(2, "easy").mates).toBe(0);
  });

  it("break up when their leader goes, and when there is nobody to outnumber", () => {
    const { game, boat } = together();
    const lead = addBoat(game, { y: 9000 });
    const mate = addBoat(game, { y: 6000 });
    mate.lead = lead.id;
    game.boats = game.boats.filter((b) => b !== lead);
    game.quiet = 1e9;
    keepCompany(game);
    expect(mate).not.toHaveProperty("lead");

    const other = addBoat(game, { y: 5000 });
    other.lead = mate.id;
    keepCompany(game);
    expect(game.boats).toContain(other);
    boat.ship.gear = [];
    game.boats = [mate, other];
    game.captains = [];
    keepCompany(game);
    expect(game.boats).not.toContain(other);
  });

  it("sail together", () => {
    const { game } = together({ gear: [] });
    const lead = addBoat(game, { x: 5000, y: 1500, sail: 2, heading: 0 });
    const mate = addBoat(game, { x: 4000, y: 1500, sail: 2, heading: 0 });
    Object.assign(game.captains[0] ?? {}, { order: { kind: "escort" } });
    boatOf(game, game.captains[0] as Captain)?.ship.gear.push("muskets");
    game.captains[0]?.ship.gear.push("muskets");
    mate.lead = lead.id;
    for (let i = 0; i < 900; i++) {
      leaveAlone(game);
      step(game, []);
    }
    expect(game.boats).toContain(mate);
    expect(dist(lead.ship, mate.ship)).toBeLessThan(700);
  });
});

describe("raiding", () => {
  /** At war with the Bureau, with a captain at home, sound and fed, told to have at them. */
  function raider(ship = {}) {
    const game = neighbours();
    givePassage(game);
    atWar(game, "bureau");
    game.stores = noGoods({ provisions: 200 });
    const captain = command(
      game,
      { kind: "frigate", hands: HULLS.frigate.minHands, ...ship },
      { order: { kind: "raid", on: "bureau" } },
    );
    return { game, captain };
  }

  it("ignores unreachable quarry and breaks ties by the way round the ocean", () => {
    const game = emptyRealm();
    const { from, near, far } = acrossRim(game);
    const c = command(game, { kind: "brig", drive: "steam" }, { island: from.id });
    give(game, "bureau", far.id);
    give(game, "bureau", near.id);
    const quarry = () => quarryFor(game, c, "bureau")?.island;
    expect(quarry()).toBe(near.id);
    const deep = game.world.islands.find((i) => game.world.regions[i.region]?.ring === "deep");
    if (!deep) throw Error("Missing deep island");
    give(game, "bureau", deep.id, 2);
    expect(quarry()).toBe(near.id);
    c.ship.kind = "frigate";
    expect(quarry()).toBe(far.id);
    givePassage(game);
    expect(quarry()).toBe(deep.id);
  });

  it("goes for whatever of theirs is weakest, shipping or an island", () => {
    const { game, captain } = raider();
    const theirs = game.domains.filter((d) => d.by === "bureau");
    const [first, second] = theirs;
    if (!first || !second) throw new Error("not enough islands");
    second.strength = 3;
    expect(quarryFor(game, captain, "bureau")).toMatchObject({
      island: second.island,
      strength: 3,
      fleet: null,
      coin: 3 * RAIDING.coin,
    });
    const cargo = afloat(game, {
      by: "bureau",
      why: "trade",
      to: first.island,
      strength: 2,
      lands: game.tick + ticksIn(9),
    });
    const quarry = quarryFor(game, captain, "bureau");
    expect(quarry).toMatchObject({ strength: 2, fleet: cargo });
    expect(quarry?.odds).toBeGreaterThan(0.5);
    game.domains = [];
    expect(quarryFor(game, captain, "bureau")).toBeNull();
  });

  /** Until the first news of a raid. */
  function firstRaid(game: Game) {
    for (let i = 0; i < 4000; i++) {
      const events = pass(game, 0.01);
      const [raid] = ofType(events, "captain-raid");
      if (raid) return { raid, events };
    }
    throw new Error("no raid in forty days");
  }

  it("brings in coin, costs some hull, and is an act of war", () => {
    const { game, captain } = raider({ hands: 10 });
    for (const d of game.domains) if (d.by === "bureau") d.strength = 2;
    game.rng = luckyRng((rng) => next(rng) < 0.05);
    const [coin, theirs, view] = [game.coin, powerOf(game, "bureau").coin, viewOf(game, "bureau")];
    const { raid } = firstRaid(game);
    expect(raid).toMatchObject({ id: captain.id, on: "bureau", won: true, coin: 2 * RAIDING.coin });
    expect(game.coin).toBe(coin + 2 * RAIDING.coin);
    expect(powerOf(game, "bureau").coin).toBe(theirs - 2 * RAIDING.coin);
    expect(viewOf(game, "bureau")).toBeLessThan(view);
    expect(captain.ship.hull).toBeLessThan(100);
    expect(captain.ship.hull).toBeGreaterThanOrEqual(100 * (1 - RAIDING.hurt));
    expect(findFault(game)).toBeNull();
  });

  it("doesn't rob the same place twice running", () => {
    const { game, captain } = raider();
    const [only] = game.domains.filter((d) => d.by === "bureau");
    game.domains = game.domains.filter((d) => d.by !== "bureau" || d === only);
    if (only) only.strength = 2;
    captain.island = only?.island ?? -1;
    expect(quarryFor(game, captain, "bureau")).toBeNull();
    const events = pass(game, 0.02);
    expect(ofType(events, "captain-raid")).toHaveLength(1);
    // Nothing else of theirs to go for, so home.
    expect(captain.island).not.toBe(only?.island);
  });

  it("leaves a place weaker, and goes nowhere that isn't worth it", () => {
    const { game, captain } = raider({ hands: 10 });
    const theirs = game.domains.filter((d) => d.by === "bureau");
    for (const d of theirs) d.strength = 2;
    game.rng = luckyRng((rng) => next(rng) < 0.05);
    firstRaid(game);
    expect(theirs.map((d) => d.strength).sort((a, b) => a - b)[0]).toBe(2 * (1 - RAIDING.wears));
    // Never more than there is, and not at all for small change.
    const purse = powerOf(game, "bureau");
    for (const d of theirs) d.strength = 20;
    purse.coin = RAIDING.least + 1;
    expect(quarryFor(game, captain, "bureau")?.coin).toBe(RAIDING.least + 1);
    purse.coin = RAIDING.least - 1;
    expect(quarryFor(game, captain, "bureau")).toBeNull();
    purse.coin = 500;
    for (const d of theirs) d.strength = RAIDING.least / RAIDING.coin / 2;
    expect(quarryFor(game, captain, "bureau")).toBeNull();
  });

  it("turns for home when the food is low, and packs only what an island can spare", () => {
    const { game, captain } = raider({ hold: noGoods() });
    const at = game.domains.find((d) => d.by === "bureau")?.island as number;
    game.domains = game.domains.filter((d) => d.island !== at);
    captain.island = at;
    pass(game, 0.01);
    expect(captain.island).toBe(game.home);
    const [island] = islandsWith(game, "middling", true);
    const holding = hold(game, island?.id ?? -1, { garrison: 10, buildings: ["harbour"] });
    const keeps = Math.ceil(appetiteOf(game, holding).perDay * SUPPLY.keeps);
    holding.stores = noGoods({ provisions: keeps + 2 });
    const escort = command(game, { hold: noGoods() }, { island: holding.island });
    passCompany(game);
    expect(holding.stores.provisions + escort.ship.hold.provisions).toBe(keeps + 2);
    expect(holding.stores.provisions).toBeGreaterThanOrEqual(keeps);
  });

  it("goes home to mend when it is down to half a ship, and out again when it is sound", () => {
    const { game, captain } = raider({ hull: RAIDING.mend - 1 });
    const harbours = [game.home, ...game.holdings.map((h) => h.island)];
    const at = game.domains.find((d) => d.by === "bureau")?.island as number;
    // Nothing there to raid any more, and in no state to go on.
    game.domains = game.domains.filter((d) => d.island !== at);
    captain.island = at;
    pass(game, 0.01);
    expect(harbours).toContain(captain.island);
    expect(captain.leg).not.toBeNull();
    const lands = captain.leg?.lands ?? 0;
    pass(game, (lands - game.tick) / ticksIn(1) + 1);
    expect(captain.leg).toBeNull();
    expect(captain.ship.hull).toBeGreaterThan(RAIDING.mend);
    // No sooner than it is fit to.
    while (captain.leg === null && captain.ship.hull < 100) pass(game, 0.01);
    expect(captain.ship.hull).toBeCloseTo(FORAY.sound, 0);
    expect(harbours).not.toContain(captain.island);
  });

  it("is only sunk when it loses badly", () => {
    const lose = (strength: number) => {
      const { game, captain } = raider({ hands: 10 });
      for (const d of game.domains) if (d.by === "bureau") d.strength = strength;
      // Nowhere for anybody to look for a ship, which takes luck of its own.
      game.world.ports = [];
      game.rng = luckyRng((rng) => next(rng) > 0.99);
      const { raid, events } = firstRaid(game);
      expect(raid).toMatchObject({ won: false, coin: 0 });
      expect(findFault(game)).toBeNull();
      return { game, captain, sunk: ofType(events, "captain-sunk") };
    };
    const near = lose(5);
    expect(near.sunk).toEqual([]);
    expect(near.captain.ship.hull).toBeLessThan(100);
    const far = lose(60);
    const { name, called } = far.captain;
    expect(far.sunk).toEqual([{ type: "captain-sunk", name, called }]);
    expect(far.game.captains).toEqual([]);
  });

  it("ends when the war does, and brings them home", () => {
    const { game, captain } = raider();
    pass(game, 0.1);
    expect(captain.leg).not.toBeNull();
    agreed(game, "bureau", { kind: "truce", until: game.tick + ticksIn(20) });
    const events = pass(game, 0.1);
    expect(captain.order).toBeNull();
    const idle = { type: "captain-idle", id: captain.id, why: "peace" };
    expect(ofType(events, "captain-idle")).toEqual([idle]);
    expect([game.home, ...game.holdings.map((h) => h.island)]).toContain(captain.island);
    pass(game, 13);
    expect(captain.leg).toBeNull();
  });
});

describe("who would join in", () => {
  /** Everybody in a fight but the two it began with, by the side they are on. */
  const joined = (game: Game) => {
    const [, , ...rest] = game.battle?.fighters ?? [];
    const on = (side: "you" | "them") => rest.filter((f) => f.side === side).map((f) => f.boat);
    return { you: on("you"), them: on("them") };
  };
  const ids = ({ you, them }: ReturnType<typeof sidesFor>) => ({
    you: you.map((b) => b.id),
    them: them.map((b) => b.id),
  });
  /** Captains and others strewn about `game`, some near enough to join in and some not. */
  function strew(game: Game, rng: Rng, flag: PowerId | null): void {
    const near = () => (next(rng) - 0.5) * 2 * COMPANY.joins;
    for (let i = 0; i < 3; i++) {
      const captain = command(game);
      alongside(game, captain, near(), near());
      if (next(rng) < 0.3) captain.order = null;
      const boat = addBoat(game, {}, flag && i > 0 ? "patrol" : "pirate");
      Object.assign(boat.ship, { x: game.ship.x + near(), y: game.ship.y + near() });
      if (flag && i > 0) boat.flag = flag;
    }
  }

  it("is who does, when somebody is attacked or won't be paid", () => {
    const seen = new Set<number>();
    for (let n = 0; n < 40; n++) {
      const game = meetAtSea({}, {});
      const rng = seedRng(`strewn ${n}`);
      const [foe] = game.boats as [Boat];
      strew(game, rng, null);
      if (n % 3 === 1) Object.assign(foe, { kind: "patrol", flag: game.powers[0]?.id });
      if (n % 3 === 1) for (const b of game.boats.slice(4)) Object.assign(b, { flag: foe.flag });
      const toll = n % 2 === 0 ? 5 : null;
      game.meeting = { boat: foe.id, by: "you", toll, talked: false, demanded: false };
      const promised = ids(sidesFor(game, foe));
      obey(game, { type: toll === null ? "attack" : "part" });
      if (!game.battle) continue;
      expect(joined(game)).toEqual(promised);
      seen.add(promised.you.length * 10 + promised.them.length);
    }
    expect([...seen].sort()).toEqual(expect.arrayContaining([0, 11, 22]));
  });

  it("is who does, when an island is attacked, though nobody has come out yet", () => {
    const seen = new Set<number>();
    for (let n = 0; n < 24; n++) {
      const game = emptyRealm();
      const island = islandsWith(game, "middling", n % 2 === 0)[0];
      const flag = game.powers[0]?.id;
      if (!island || !flag) throw new Error("nowhere to attack");
      anchorBy(game, island);
      Object.assign(game.ship, { kind: "brig", hands: 24, gear: ["muskets"] });
      if (n % 4 !== 0) give(game, flag, island.id, 4);
      strew(game, seedRng(`guard ${n}`), flag);
      const before = JSON.stringify(game);
      const promised = ids(sidesFor(game, guardOff(game, island.id)));
      expect(JSON.stringify(game)).toBe(before);
      expect(why(obey(game, { type: "assault" }))).toEqual([]);
      // They come out where it was said they would.
      expect(joined(game)).toEqual(promised);
      seen.add(promised.them.length);
    }
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });

  it("is never anybody too far away for the player to see", () => {
    const parts = [...Object.values(FITTINGS), ...Object.values(TRADES)];
    const dim = parts.reduce((by, part) => {
      const { sight = 1 } = "effects" in part ? (part.effects as Partial<Effects>) : {};
      return by * Math.min(1, sight);
    }, 1);
    expect(COMPANY.joins + TRAFFIC.hail).toBeLessThan(TRAFFIC.sight * dim);
    expect(COMPANY.joins + 2 * FIELD.apart * FIELD.hex).toBeLessThan(TRAFFIC.sight * dim);
  });
});
