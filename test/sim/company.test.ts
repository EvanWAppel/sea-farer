import { describe, expect, it } from "vitest";
import { LOYALTY, RAIDING } from "../../src/content/captains";
import { COMPANY, FORAY } from "../../src/content/company";
import { GOOD_IDS } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { POWER_IDS } from "../../src/content/powers";
import { CREW, FLEET } from "../../src/content/tuning";
import { startBattle } from "../../src/sim/battle";
import { boatInReach, keepCompany } from "../../src/sim/boats";
import { passCaptains } from "../../src/sim/captains";
import { noGoods } from "../../src/sim/cargo";
import { crewFor, edgeOver, withPlayer, withThem } from "../../src/sim/company";
import { callCaptains } from "../../src/sim/convoy";
import { findFault } from "../../src/sim/faults";
import { sendHome } from "../../src/sim/fleet";
import { chooseAct } from "../../src/sim/foe";
import { passCompany, quarryFor } from "../../src/sim/forays";
import { type Command, type Game, type GameEvent, newGame, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { hexDistance } from "../../src/sim/hex";
import { sailToward } from "../../src/sim/pilot";
import { powerOf } from "../../src/sim/powers";
import { landOf } from "../../src/sim/regions";
import { next, pick, type Rng, seedRng } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Boat, Captain, Order } from "../../src/sim/state";
import { ticksIn } from "../../src/sim/state";
import { addBoat, meetAtSea } from "../helpers/battle";
import { alongside, boatOf, command } from "../helpers/captains";
import { agreed, atWar, neighbours, viewOf } from "../helpers/dealings";
import { anchorBy, anchorHome, gameAt, ofType, openSea } from "../helpers/game";
import { afloat } from "../helpers/powers";
import { luckyRng } from "../helpers/rng";

const why = (events: GameEvent[]) => ofType(events, "refused").map((e) => e.why);
const SLOW = 15;

/** Time passing for captains and nothing else. */
function pass(game: Game, days: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (const end = game.tick + ticksIn(days); game.tick < end; ) {
    game.tick += SLOW;
    const days = SLOW / ticksIn(1);
    events.push(...passCaptains(game, days), ...passCompany(game, days));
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

  it("follows as a number when it is too far to be a boat, and is one again when near", () => {
    const game = newGame("follow");
    const home = landOf(game, game.home);
    const [far] = game.world.islands
      .filter((i) => game.world.regions[i.region]?.ring === "middle")
      .sort((a, b) => dist(b, home) - dist(a, home));
    if (!far) throw new Error("nowhere far");
    anchorBy(game, far);
    game.coin = 1000;
    const captain = command(game);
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
    captain.order = { kind: "supply", from: game.home, to: game.home };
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
    expect(edgeOver(game, foe)).toBeLessThan(alone / 2);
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
  /** What turns up in the middle ring, over many tries. */
  function turnUp(captains: number, ring = "middle") {
    let [packs, mates] = [0, 0];
    for (let seed = 0; seed < 12; seed++) {
      const game = newGame("packs");
      game.rng = seedRng(`pack ${seed}`);
      const at = game.world.islands.find((i) => game.world.regions[i.region]?.ring === ring);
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

  it("don't come close to home", () => {
    expect(turnUp(2, "inner").mates).toBe(0);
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
    atWar(game, "bureau");
    game.stores = noGoods({ provisions: 200 });
    const captain = command(game, ship, { order: { kind: "raid", on: "bureau" } });
    return { game, captain };
  }

  it("goes for whatever of theirs is weakest, shipping or an island", () => {
    const { game, captain } = raider();
    const theirs = game.domains.filter((d) => d.by === "bureau");
    const [first, second] = theirs;
    if (!first || !second) throw new Error("not enough islands");
    second.strength = 2;
    expect(quarryFor(game, captain, "bureau")).toMatchObject({
      island: second.island,
      strength: 2,
      fleet: null,
      coin: 2 * RAIDING.coin,
    });
    const cargo = afloat(game, {
      by: "bureau",
      why: "trade",
      to: first.island,
      strength: 1,
      lands: game.tick + ticksIn(9),
    });
    const quarry = quarryFor(game, captain, "bureau");
    expect(quarry).toMatchObject({ strength: 1, fleet: cargo });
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
    for (const d of game.domains) if (d.by === "bureau") d.strength = 1;
    game.rng = luckyRng((rng) => next(rng) < 0.05);
    const [coin, theirs, view] = [game.coin, powerOf(game, "bureau").coin, viewOf(game, "bureau")];
    const { raid } = firstRaid(game);
    expect(raid).toMatchObject({ id: captain.id, on: "bureau", won: true, coin: RAIDING.coin });
    expect(game.coin).toBe(coin + RAIDING.coin);
    expect(powerOf(game, "bureau").coin).toBe(theirs - RAIDING.coin);
    expect(viewOf(game, "bureau")).toBeLessThan(view);
    expect(captain.ship.hull).toBeLessThan(100);
    expect(captain.ship.hull).toBeGreaterThanOrEqual(100 * (1 - RAIDING.hurt));
    expect(findFault(game)).toBeNull();
  });

  it("doesn't rob the same place twice running", () => {
    const { game, captain } = raider();
    const [only] = game.domains.filter((d) => d.by === "bureau");
    game.domains = game.domains.filter((d) => d.by !== "bureau" || d === only);
    if (only) only.strength = 1;
    captain.island = only?.island ?? -1;
    expect(quarryFor(game, captain, "bureau")).toBeNull();
    const events = pass(game, 0.02);
    expect(ofType(events, "captain-raid")).toHaveLength(1);
    // Nothing else of theirs to go for, so home.
    expect(captain.island).not.toBe(only?.island);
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
    pass(game, 0.1);
    expect(captain.order).toBeNull();
    expect([game.home, ...game.holdings.map((h) => h.island)]).toContain(captain.island);
    pass(game, 13);
    expect(captain.leg).toBeNull();
  });
});

// ---- Everything at once

const ORDERS = [
  "rudder",
  "sail",
  "anchor",
  "hail",
  "attack",
  "attack",
  "battle",
  "leave",
  "order",
] as const;

/** Something to do, possible or not. */
function anyOrder(game: Game, rng: Rng): Command[] {
  const some = <T>(all: readonly T[]) => pick(rng, all);
  const n = () => Math.floor(next(rng) * 6);
  // Mostly somebody who could hear it.
  const anybody = game.boats.length > 0 ? some(game.boats).id : null;
  const boat = next(rng) < 0.8 ? (boatInReach(game)?.id ?? anybody) : anybody;
  if (game.battle?.stage === "spoils") {
    const choose = some(["sink", "loot", "release", "commandeer", "send"] as const);
    return [{ type: "spoils", choose, take: {} }];
  }
  if (game.battle) {
    const turn = chooseAct(game, game.battle.turn);
    const acts: Extract<Command, { type: "battle" }>["act"][] = [
      turn,
      turn,
      { do: "leave-to-them" },
      { do: "leave-to-them", always: true },
      { do: "fire", at: n(), aim: some(["crew", "rig"] as const) },
      { do: "board", at: n() },
      { do: "flee" },
      { do: "end" },
    ];
    return [{ type: "battle", act: some(acts) }];
  }
  if (game.meeting)
    return [
      some<Command>([
        { type: "talk" },
        { type: "demand" },
        { type: "pay-toll" },
        { type: "attack" },
        { type: "attack" },
        { type: "part" },
        { type: "barter", way: "buy", good: some(GOOD_IDS), amount: n() },
      ]),
    ];
  switch (some(ORDERS)) {
    case "rudder":
      return [{ type: "rudder", to: some([-1, 0, 1] as const) }];
    case "sail":
      return [
        { type: "anchor", down: false },
        { type: "sail", set: some([0, 1, 2] as const) },
      ];
    case "anchor":
      return [{ type: "anchor", down: next(rng) < 0.5 }];
    case "hail":
      return boat === null ? [] : [{ type: "hail", boat }];
    case "attack":
      return boat === null ? [] : [{ type: "hail", boat }, { type: "attack" }];
    case "battle":
      return [{ type: "battle", act: { do: "leave-to-them" } }];
    case "leave":
      return sailToward(game, some(game.world.islands));
    case "order":
      return [
        some<Command>([
          { type: "assault" },
          { type: "fit", gear: some(["muskets", "guns", "sails", "grapnels"] as const) },
          { type: "declare", on: some(POWER_IDS) },
          { type: "order-captain", id: n(), order: { kind: "escort" } },
          { type: "patch" },
        ]),
      ];
  }
}

/** Until orders can be given in the game, change them here, as they would be. */
function reorder(game: Game, rng: Rng): void {
  if (game.battle || game.meeting || game.captains.length === 0 || next(rng) > 0.02) return;
  const captain = pick(rng, game.captains);
  const orders: (Order | null)[] = [
    { kind: "escort" },
    { kind: "escort" },
    { kind: "raid", on: pick(rng, POWER_IDS) },
    { kind: "patrol", region: landOf(game, game.home).region },
    null,
  ];
  captain.order = pick(rng, orders);
}

/** Somebody comes within hail, who would have taken their time about it. */
function bringNear(game: Game, rng: Rng): void {
  const others = game.boats.filter((b) => b.captain === undefined && b.fleet === undefined);
  if (others.length === 0 || game.ship.anchored) return;
  const { ship } = pick(rng, others);
  const at = { x: game.ship.x + 150, y: game.ship.y + 60 };
  Object.assign(ship, { ...at, aground: null, anchored: false });
}

/** Take away everything that is far from home. */
function nearHome(game: Game): void {
  const { world } = game;
  const home = landOf(game, game.home);
  world.islands = world.islands.filter((i) => dist(i, home) < 3500);
  const isLeft = ({ island }: { island: number }) => world.islands.some((i) => i.id === island);
  game.domains = game.domains.filter(isLeft);
  game.holdings = game.holdings.filter(isLeft);
  world.ports = world.ports.filter(isLeft);
  // A site's id is its place in the list.
  world.sites = world.sites
    .filter((s) => dist(s, home) < 3500 && (s.island === null || isLeft({ island: s.island })))
    .map((s, id) => ({ ...s, id }));
  for (const power of game.powers)
    power.seat = game.domains.find((d) => d.by === power.id)?.island ?? null;
}

/** A ship to fight with, somewhere to fight, and two captains, whatever became of the last ones. */
function refit(game: Game): void {
  if (game.battle || game.meeting) return;
  if (!game.ship.gear.includes("muskets") || game.ship.hands < 5) {
    Object.assign(game.ship, { kind: "sloop", hands: 12, gear: ["muskets"], hull: 100, rig: 100 });
    game.ship.hold = noGoods({ provisions: 60 });
    game.people = [];
  }
  game.stores = noGoods({ provisions: 200 });
  while (game.captains.length < 2) command(game);
  if (game.ship.anchored) step(game, [{ type: "anchor", down: false }]);
}

describe.each(["a", "b", "c"])(
  "twenty days of orders, sensible and not, in company: %s",
  (seed) => {
    let game = neighbours(3, `fuzz ${seed}`);
    // Only the islands nearby, to keep copies of the game small.
    nearHome(game);
    anchorHome(game);
    const rng = seedRng(`orders ${seed}`);
    const met = { fights: 0, company: 0, raids: 0, lost: 0 };
    const count = (events: GameEvent[]) => {
      for (const e of events) {
        if (e.type === "battle-joined") met.fights++;
        if (e.type === "battle-joined" && e.ships.length > 2) met.company++;
        if (e.type === "captain-raid") met.raids++;
        if (e.type === "captain-sunk" || e.type === "captain-gone") met.lost++;
      }
    };

    // One game, a day to a test, each going on from the last.
    it.each(Array.from({ length: 20 }, (_, i) => i + 1))("are all in order on day %i", () => {
      for (const power of POWER_IDS) if (next(rng) < 0.2) atWar(game, power);
      for (const end = game.tick + ticksIn(1); game.tick < end; ) {
        if (next(rng) < 0.1) refit(game);
        if (!game.battle && !game.meeting && next(rng) < 0.3) bringNear(game, rng);
        count(step(game, anyOrder(game, rng)));
        reorder(game, rng);
        expect(findFault(game)).toBeNull();
        const saved = writeSave(game);
        game = parseSave(saved);
        expect(writeSave(game)).toBe(saved);
        for (let i = 0; i < 180 && !game.battle && !game.meeting; i++) count(step(game, []));
        expect(findFault(game)).toBeNull();
      }
    });

    it("and had everything in them", () => {
      expect(met.fights).toBeGreaterThan(20);
      expect(met.company).toBeGreaterThan(10);
      expect(met.raids).toBeGreaterThan(0);
      expect(met.lost).toBeGreaterThan(0);
    });
  },
);
