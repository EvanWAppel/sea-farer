import { describe, expect, it } from "vitest";
import { type BoatKind, TRAFFIC } from "../../src/content/boats";
import { FITTINGS } from "../../src/content/fittings";
import { OPINION, POWER_IDS, type PowerId } from "../../src/content/powers";
import { startBattle } from "../../src/sim/battle";
import { classFor, match } from "../../src/sim/boats";
import { clearWaterNear } from "../../src/sim/field";
import { landFleets, placeOf } from "../../src/sim/fleets";
import { type Game, step } from "../../src/sim/game";
import { dist, type Vec } from "../../src/sim/geometry";
import { offenceOf } from "../../src/sim/meeting";
import { powerOf } from "../../src/sim/powers";
import { passRaids } from "../../src/sim/raids";
import { seedRng } from "../../src/sim/rng";
import type { Ship } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import { type Boat, type Fleet, ticksIn } from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { coastRadius, type Island, regionAt } from "../../src/sim/world";
import { addBoat, meet } from "../helpers/fight";
import { noPowers, ofType, run } from "../helpers/game";
import { hold } from "../helpers/holdings";
import { afloat, emptyRealm, give, islandsWith } from "../helpers/powers";

const BANDS = ["easy", "middling", "hard"] as const;

/** Moor the ship in clear water this far from an island, fed, armed and in good heart. */
function moor(game: Game, island: Island, off = 900): void {
  const inward = Math.atan2(-island.y, -island.x);
  const at = clearWaterNear(game.world, island, 60, island.reach + off, inward);
  Object.assign(game.ship, at, { anchored: true, sail: 0, speed: 0, gear: ["muskets"] });
  // Fit for the water there, so that others can get to it.
  Object.assign(game.ship, { kind: "sloop", hands: 6 });
  game.ship.hold.provisions = 40;
  game.region = regionAt(game.world, game.ship).id;
  game.boats = [];
}

/** The player moored beside an island of a power's, one of `count` near each other. */
function nearby(by: PowerId = "bureau", count = 4, seed = "realm") {
  const game = emptyRealm(seed);
  const [first] = islandsWith(game, "middle", false) as [Island];
  const near = game.world.islands
    .filter((i) => i.region !== 0 && i.id !== game.home)
    .sort((a, b) => dist(a, first) - dist(b, first))
    .slice(0, count);
  for (const { id } of near) give(game, by, id);
  moor(game, first);
  return { game, first, islands: near.map((i) => i.id), power: powerOf(game, by) };
}

const atWar = (game: Game, by: PowerId): void => {
  powerOf(game, by).terms = { kind: "war", until: null, tribute: null };
};

/** Everybody who turns up over many goes at it. */
function company(game: Game, times = 25): Boat[] {
  return Array.from({ length: times }, () => {
    game.boats = [];
    run(game, TRAFFIC.think);
    return game.boats;
  }).flat();
}

const sound = (game: Game) => expect(parseSave(writeSave(game))).toEqual(game);

describe("whose boats they are", () => {
  it("is nobody's where nobody holds anything", () => {
    const { game } = nearby();
    noPowers(game);
    const all = company(game);
    expect(all.length).toBeGreaterThan(100);
    expect(all.some((b) => b.flag || b.kind === "patrol")).toBe(false);
  });

  it("is that of the power with the nearest island, for patrols and some traders", () => {
    const { game, first } = nearby("bureau", 3);
    const [other] = islandsWith(game, "middle", false).sort(
      (a, b) => dist(b, first) - dist(a, first),
    ) as [Island];
    give(game, "salvage", other.id);
    const near = (at: Vec) =>
      Math.min(
        ...game.domains.map((d) => dist(game.world.islands[d.island] as Island, at)),
        Number.POSITIVE_INFINITY,
      );
    let [theirs, free, patrols, away] = [0, 0, 0, 0];
    for (let i = 0; i < 40; i++) {
      game.boats = [];
      run(game, TRAFFIC.think);
      for (const { flag, kind, ship } of game.boats) {
        if (kind === "patrol") expect(flag).toBe("bureau");
        if (kind === "pirate") expect(flag).toBeUndefined();
        if (near(ship) > TRAFFIC.waters + 10) {
          away++;
          expect(flag).toBeUndefined();
        } else if (near(ship) < TRAFFIC.waters - 10) {
          if (kind === "patrol") patrols++;
          if (kind === "trader") flag ? theirs++ : free++;
          expect([undefined, "bureau"]).toContain(flag);
        }
      }
    }
    for (const n of [theirs, free, patrols, away]) expect(n).toBeGreaterThan(5);
    expect(Math.abs(theirs / (theirs + free) - TRAFFIC.theirs)).toBeLessThan(0.15);
  });

  it("never comes to more than a few patrols, however long they stay", () => {
    const { game } = nearby("salvage", 25);
    for (let i = 0; i < 40; i++) {
      game.boats = game.boats.filter((b) => b.kind === "patrol");
      run(game, TRAFFIC.think);
    }
    const most = Math.ceil(TRAFFIC.patrols * TRAFFIC.boats.middling);
    expect(game.boats.filter((b) => b.kind === "patrol")).toHaveLength(most);
  });

  it("sends patrols from one island of that power's to another", () => {
    const { game, islands } = nearby("unmoored", 5);
    const patrols = company(game).filter((b) => b.kind === "patrol");
    const bounds = new Set(patrols.map((b) => b.bound?.island));
    expect(bounds.size).toBeGreaterThan(2);
    for (const id of bounds) expect(islands).toContain(id);
    // One that is there goes on to another.
    game.boats = [];
    const [here, there] = islands.map((id) => game.world.islands[id]) as [Island, Island];
    game.domains = game.domains.filter((d) => d.island === here.id || d.island === there.id);
    const at = { x: here.x + (here.coast[0] as number) + 60, y: here.y };
    // Being stopped by pirates would stop everybody else as well.
    game.quiet = game.tick + ticksIn(5);
    const boat = addBoat(game, "patrol", { ...at, speed: 0 }, { flag: "unmoored" });
    boat.bound = { ...at, island: here.id };
    for (let i = 0; i < 9000 && boat.bound?.island === here.id; i += 30) run(game, 30);
    expect(boat.bound?.island).toBe(there.id);
  });

  it("gives every power ships of its own kind, no stronger than the band allows", () => {
    const rng = seedRng("patrols");
    /** Share of a power's patrols with something like this aboard, in hulls with room for it. */
    const share = (id: PowerId, has: (gear: Ship["gear"]) => boolean) => {
      const all = BANDS.flatMap((band) =>
        Array.from({ length: 80 }, (_, i) => {
          const mine = 4 + (i % 20);
          const { cls, gadgets } = classFor("patrol", id, band);
          const boat = match(rng, cls, band, TRAFFIC.match[band], mine, gadgets);
          expect(strengthOf(boat) / mine).toBeLessThan(TRAFFIC.match[band][1] + 1e-9);
          expect(boat.gear).toContain("muskets");
          return boat;
        }),
      ).filter((b) => b.kind !== "skiff");
      return all.filter((b) => has(b.gear)).length / all.length;
    };
    const most = (has: (gear: Ship["gear"]) => boolean) =>
      POWER_IDS.toSorted((a, b) => share(b, has) - share(a, has))[0];
    expect(most((gear) => gear.includes("strakes") && gear.includes("storm"))).toBe("bureau");
    expect(most((gear) => gear.includes("guns") && gear.includes("sails"))).toBe("salvage");
    expect(most((gear) => gear.includes("sails") && !gear.includes("guns"))).toBe("unmoored");
    expect(most((gear) => gear.some((g) => FITTINGS[g].slot === "gadget"))).toBe("attendants");
  });
});

/** Out in the open with one boat, strong or weak next to the player, this far off. */
function outWith(kind: BoatKind, off = 1000, some: Partial<Boat> = {}, ship: Partial<Ship> = {}) {
  const { game, first } = nearby();
  game.domains = game.domains.filter((d) => d.island !== first.id);
  Object.assign(game.ship, { x: 0, y: 6000, anchored: false });
  game.world.islands = game.world.islands.map((i) => ({ ...i }));
  // Nothing in the way, and nobody else coming.
  for (const i of game.world.islands) if (dist(i, game.ship) < 4000) i.y -= 5000;
  game.region = regionAt(game.world, game.ship).id;
  const gear: Ship["gear"] = ["muskets", "guns"];
  const theirs = { x: off, y: 6000, kind: "cutter" as const, hands: 12, gear, ...ship };
  const boat = addBoat(game, kind, theirs, { flag: "bureau", ...some });
  boat.bound = { x: off, y: 9000, island: null };
  return { game, boat };
}

const thinkOnce = (game: Game) => run(game, TRAFFIC.think);

describe("a patrol", () => {
  it("leaves the player alone at peace, and can be talked to", () => {
    const { game, boat } = outWith("patrol", 200);
    for (let i = 0; i < 5; i++) expect(ofType(thinkOnce(game), "battle-joined")).toEqual([]);
    expect([boat.mood, game.battle, game.meeting]).toEqual(["sailing", null, null]);
    Object.assign(boat.ship, { x: game.ship.x + 150, y: game.ship.y });
    expect(step(game, [{ type: "hail", boat: boat.id }])).toEqual([]);
    expect(game.meeting).toMatchObject({ boat: boat.id, by: "you", toll: null });
    // It has nothing to sell, though.
    boat.ship.hold.metal = 5;
    expect(step(game, [{ type: "barter", way: "buy", good: "metal", amount: 1 }])).toEqual([
      { type: "refused", why: "not-now" },
    ]);
  });

  it("gives chase in a war, and catching up is a fight, with no meeting first", () => {
    const { game, boat } = outWith("patrol", 1000);
    atWar(game, "bureau");
    thinkOnce(game);
    expect(boat.mood).toBe("chasing");
    Object.assign(boat.ship, { x: game.ship.x + 150, y: game.ship.y });
    const events = thinkOnce(game);
    expect(ofType(events, "battle-joined")).toMatchObject([{ boat: boat.id, first: "them" }]);
    expect(ofType(events, "hailed")).toEqual([]);
    expect(game.meeting).toBeNull();
    expect(boat.mood).toBe("sailing");
    // Nor does another start straight after.
    expect(game.quiet).toBeGreaterThan(game.tick);
  });

  it("only chases for its own power's war, and thinks about its chances", () => {
    const other = outWith("patrol");
    atWar(other.game, "salvage");
    thinkOnce(other.game);
    expect(other.boat.mood).toBe("sailing");
    const weak = outWith("patrol", 1000, {}, { kind: "skiff", hands: 1, gear: ["muskets"] });
    weak.game.ship.hands = 12;
    Object.assign(weak.game.ship, { kind: "cutter", gear: ["muskets", "guns"] });
    atWar(weak.game, "bureau");
    thinkOnce(weak.game);
    expect(weak.boat.mood).toBe("sailing");
  });

  it("has a fight at once when the player hails it while it is coming", () => {
    const { game, boat } = outWith("patrol", 200, { mood: "chasing" });
    atWar(game, "bureau");
    const events = step(game, [{ type: "hail", boat: boat.id }]);
    expect(ofType(events, "battle-joined")).toHaveLength(1);
    expect(game.meeting).toBeNull();
  });

  it("is only hailed, if peace broke out while it was coming", () => {
    const { game, boat } = outWith("patrol", 200, { mood: "chasing" });
    expect(step(game, [{ type: "hail", boat: boat.id }])).toEqual([]);
    expect([game.battle, game.meeting?.by]).toEqual([null, "you"]);
  });

  it("keeps pirates from starting anything in sight of it", () => {
    const mood = (off: number | null) => {
      const { game, boat } = outWith("pirate", 1000, {});
      delete boat.flag;
      if (off !== null)
        addBoat(game, "patrol", { x: 1000 + off, y: 6000, anchored: true }, { flag: "bureau" });
      thinkOnce(game);
      return boat.mood;
    };
    expect(mood(null)).toBe("chasing");
    expect(mood(TRAFFIC.sight - 100)).toBe("sailing");
    expect(mood(TRAFFIC.sight + 200)).toBe("chasing");
  });
});

describe("a trader under a flag", () => {
  it("flees from an enemy, until far enough off", () => {
    const { game, boat } = outWith("trader", TRAFFIC.chase - 200);
    thinkOnce(game);
    expect(boat.mood).toBe("sailing");
    atWar(game, "bureau");
    thinkOnce(game);
    expect(boat.mood).toBe("fleeing");
    boat.ship.x = TRAFFIC.shake - 100;
    thinkOnce(game);
    expect(boat.mood).toBe("fleeing");
    boat.ship.x = TRAFFIC.shake + 200;
    thinkOnce(game);
    expect(boat.mood).toBe("sailing");
  });

  it("won't trade with one either", () => {
    const { game, boat } = outWith("trader", 150);
    boat.ship.hold.metal = 5;
    game.coin = 500;
    game.ship.hold.provisions = 5;
    meet(game, boat);
    const swap = () => step(game, [{ type: "barter", way: "buy", good: "metal", amount: 1 }]);
    atWar(game, "bureau");
    expect(swap()).toEqual([{ type: "refused", why: "at-war" }]);
    powerOf(game, "bureau").terms.kind = "peace";
    expect(swap()).toMatchObject([{ type: "bought", good: "metal", amount: 1 }]);
  });

  it("costs nothing in a war, or on its way to take an island of yours", () => {
    const { game, boat } = outWith("trader", 150);
    expect(offenceOf(game, boat, "attacked")).toBe(OPINION.attacked);
    const mine = game.world.islands.find((i) => !game.domains.some((d) => d.island === i.id));
    const holding = hold(game, mine?.id ?? -1);
    const { terms, seat } = powerOf(game, "bureau");
    const bound = { by: "bureau", from: seat ?? -1, to: holding.island, strength: 5 } as const;
    const fleet = afloat(game, { ...bound, why: "attack" });
    boat.fleet = fleet.id;
    expect(offenceOf(game, boat, "attacked")).toBe(0);
    meet(game, boat);
    const before = powerOf(game, "bureau").view;
    Object.assign(game.ship, { gear: ["muskets"], hands: 5 });
    expect(ofType(step(game, [{ type: "attack" }]), "battle-joined")).toHaveLength(1);
    expect(powerOf(game, "bureau").view).toBeCloseTo(before, 1);
    fleet.why = "trade";
    expect(offenceOf(game, boat, "attacked")).toBe(OPINION.attacked);
    terms.kind = "war";
    expect(offenceOf(game, boat, "attacked")).toBe(0);
  });

  it("costs its power's good opinion to rob or attack, and says how much first", () => {
    for (const how of ["robbed", "attacked"] as const) {
      const { game, boat } = outWith("trader", 150, {}, { hands: 1, gear: [], kind: "skiff" });
      Object.assign(game.ship, { kind: "cutter", hands: 12, gear: ["muskets", "guns"] });
      const views = game.powers.map((p) => p.view);
      let did = false;
      for (let i = 0; i < 60 && !did; i++) {
        meet(game, boat);
        boat.coin = 10;
        const type = how === "robbed" ? "demand" : "attack";
        const events = step(game, [{ type }]);
        did = events.some((e) => e.type === "gave-in" || e.type === "battle-joined");
      }
      expect(did).toBe(true);
      expect(offenceOf(game, boat, how)).toBe(OPINION[how]);
      const lost = game.powers.map((p, i) => (views[i] as number) - p.view);
      expect(lost[POWER_IDS.indexOf("bureau")]).toBeCloseTo(OPINION[how]);
      const plain = structuredClone(boat);
      delete plain.flag;
      expect(offenceOf(game, plain, how)).toBe(0);
    }
  });
});

describe("robbing a fleet", () => {
  it("can be done once, however often it is met", () => {
    const { game, fleet, boat } = withFleet({ why: "trade" });
    Object.assign(game.ship, { kind: "frigate", hands: 45, gear: ["muskets", "guns"] });
    for (let i = 0; i < 40 && !boat(); i++) step(game, []);
    expect(boat()?.coin).toBeGreaterThan(0);
    for (let i = 0; i < 60 && !fleet.robbed; i++) {
      meet(game, boat() as Boat);
      step(game, [{ type: "demand" }]);
      if (game.meeting) step(game, [{ type: "part" }]);
    }
    expect(fleet.robbed).toBe(true);
    expect(parseSave(writeSave(game))).toEqual(game);
    game.boats = [];
    game.meeting = null;
    for (let i = 0; i < 40 && !boat(); i++) step(game, []);
    expect(boat()?.coin).toBe(0);
  });
});

/** The player on the way between two islands of the Bureau's, with one of its fleets about. */
function withFleet(some: Partial<Fleet> = {}, share = 0.5) {
  const { game, islands, power } = nearby("bureau", 6);
  const [from, to] = [islands[0], islands[4]] as [number, number];
  power.seat = from;
  const length = ticksIn(2);
  const left = game.tick - Math.round(length * share);
  const fleet = afloat(game, {
    by: "bureau",
    why: "patrol",
    from,
    to,
    left,
    lands: left + length,
    strength: 9,
    ...some,
  });
  const at = placeOf(game, fleet);
  Object.assign(game.ship, clearWaterNear(game.world, at, 60, 700, 0), { anchored: true });
  game.region = regionAt(game.world, game.ship).id;
  game.quiet = game.tick + ticksIn(TRAFFIC.quiet);
  const boat = () => game.boats.find((b) => b.fleet === fleet.id);
  return { game, fleet, boat, to };
}

const thereNow = (boat: Boat | undefined): Boat => {
  if (!boat) throw new Error("the fleet has no boat");
  return boat;
};

describe("a fleet near the player", () => {
  it("is one boat, where the fleet is, as strong as it, and bound for the same place", () => {
    for (const why of ["patrol", "trade", "settle", "attack"] as const) {
      const { game, fleet, boat, to } = withFleet({ why });
      const at = placeOf(game, fleet);
      run(game, TRAFFIC.think + 1);
      const it = thereNow(boat());
      expect(it).toMatchObject({ flag: "bureau", kind: why === "trade" ? "trader" : "patrol" });
      expect(dist(it.ship, at)).toBeLessThan(500);
      expect(strengthOf(it.ship) / 9).toBeCloseTo(1, 1);
      expect(it.bound?.island).toBe(to);
      for (const i of game.world.islands) {
        const angle = Math.atan2(it.ship.y - i.y, it.ship.x - i.x);
        expect(dist(i, it.ship)).toBeGreaterThan(coastRadius(i, angle));
      }
      run(game, 90);
      expect(game.boats.filter((b) => b.fleet !== undefined)).toHaveLength(1);
      sound(game);
    }
  });

  it("goes on as a number once it is out of range, and is the same ship when it is met again", () => {
    const { game, fleet, boat } = withFleet();
    run(game, TRAFFIC.think + 1);
    const { kind, gear, hands, hull } = thereNow(boat()).ship;
    const was = { ...game.ship };
    Object.assign(game.ship, { x: -was.x, y: -was.y });
    run(game, TRAFFIC.think);
    expect(boat()).toBeUndefined();
    expect(game.fleets).toContainEqual(fleet);
    Object.assign(game.ship, was);
    run(game, TRAFFIC.think);
    expect(thereNow(boat()).ship).toMatchObject({ kind, gear, hands, hull });
  });

  it("comes on top of the boats there are, and none but patrols chase anybody", () => {
    const chasing = (why: Fleet["why"]) => {
      const { game, boat } = withFleet({ why, strength: 30 });
      atWar(game, "bureau");
      game.quiet = 0;
      run(game, TRAFFIC.think);
      expect(game.boats).toHaveLength(TRAFFIC.boats.middling + 1);
      game.boats = [thereNow(boat())];
      run(game, TRAFFIC.think);
      return thereNow(boat()).mood === "chasing";
    };
    expect([chasing("patrol"), chasing("settle"), chasing("attack")]).toEqual([true, false, false]);
  });

  it("waits off the island if it gets there early", () => {
    const { game, boat, to } = withFleet({}, 0.05);
    run(game, TRAFFIC.think);
    const it = thereNow(boat());
    const island = game.world.islands[to] as Island;
    const { bound } = it;
    if (!bound) throw new Error("bound nowhere");
    Object.assign(it.ship, { x: bound.x, y: bound.y, speed: 0 });
    Object.assign(game.ship, { x: bound.x + 500, y: bound.y + 500 });
    run(game, ticksIn(0.6));
    expect(it).toMatchObject({ ship: { anchored: true }, bound: { island: to } });
    expect(dist(it.ship, island)).toBeLessThan(island.reach + 400);
  });

  it("leaves a boat like any other behind when it lands or is called off", () => {
    const { game, fleet, boat } = withFleet();
    run(game, TRAFFIC.think);
    const it = thereNow(boat());
    game.tick = fleet.lands;
    landFleets(game);
    expect(game.fleets).toEqual([]);
    expect(it).not.toHaveProperty("fleet");
    expect(it.flag).toBe("bureau");
    sound(game);
  });
});

describe("fighting a fleet", () => {
  /** A raid on an island of the player's, on its way in the shape of a fleet, and near. */
  function raiders(strength = 9) {
    const set = withFleet({ why: "attack", strength });
    const { game, fleet, to, boat } = set;
    atWar(game, "bureau");
    game.domains = game.domains.filter((d) => d.island !== to);
    const holding = hold(game, to, { raid: { lands: fleet.lands, strength, by: "bureau" } });
    run(game, TRAFFIC.think);
    return { ...set, holding, ship: thereNow(boat()) };
  }
  /** Join battle with a boat, and have it end like this for one side. */
  function fight(game: Game, boat: Boat, out: "struck" | "sunk" | "fled", side: "you" | "them") {
    startBattle(game, boat.id, "you");
    if (!game.battle) throw new Error("over already");
    const other = game.battle.fighters.find((f) => f.side === side);
    if (!other) throw new Error("nobody there");
    other.out = out;
    return step(game, [{ type: "battle", act: { do: "brace" } }]);
  }

  it("is the end of it, and of the raid it was, when its boat is beaten or sunk", () => {
    for (const out of ["struck", "sunk"] as const) {
      const { game, holding, ship } = raiders();
      const events = fight(game, ship, out, "them");
      expect(ofType(events, "battle-over")).toHaveLength(1);
      expect([game.fleets, holding.raid]).toEqual([[], null]);
      expect(ship).not.toHaveProperty("fleet");
      sound(game);
    }
  });

  it("leaves it as strong as the ship that is left, and the raid as well", () => {
    for (const [out, side] of [
      ["fled", "them"],
      ["fled", "you"],
      ["sunk", "you"],
    ] as const) {
      const { game, fleet, holding, ship } = raiders();
      ship.ship.hull = 40;
      const events = fight(game, ship, out, side);
      expect(ofType(events, "battle-over")).toHaveLength(1);
      const left = strengthOf(ship.ship);
      expect(left).toBeLessThan(8.8);
      expect(fleet.strength).toBeCloseTo(left);
      expect(holding.raid?.strength).toBeCloseTo(left);
      expect(game.fleets).toEqual([fleet]);
      sound(game);
    }
  });

  it("is still somebody's, with the last of its crew gone, however the fight went", () => {
    for (const [out, side] of [
      ["fled", "them"],
      ["fled", "you"],
      ["sunk", "you"],
    ] as const) {
      const { game, fleet, ship } = raiders();
      ship.ship.hands = 0;
      fight(game, ship, out, side);
      expect(ship.ship.hands).toBe(1);
      expect(fleet.strength).toBeGreaterThan(0);
      sound(game);
    }
  });

  it("opens with the same boat when it lands beside the player, and not a second one", () => {
    for (const out of ["struck", "sunk", "fled"] as const) {
      const { game, fleet, holding, ship, to } = raiders();
      const island = game.world.islands[to] as Island;
      moor(game, island, 60);
      game.boats = [ship];
      Object.assign(game.ship, { kind: "cutter", hands: 9, hull: 100 });
      game.tick = fleet.lands;
      const events = passRaids(game, 0);
      expect(ofType(events, "battle-joined")).toMatchObject([{ boat: ship.id, first: "them" }]);
      expect(game.boats).toEqual([ship]);
      expect(ship.kind).toBe("raider");
      if (!game.battle) throw new Error("over already");
      sound(game);
      const them = game.battle.fighters.find((f) => f.side === "them");
      const you = game.battle.fighters.find((f) => f.side === "you");
      if (!them || !you) throw new Error("nobody there");
      (out === "fled" ? you : them).out = out;
      step(game, [{ type: "battle", act: { do: "brace" } }]);
      if (out === "struck") step(game, [{ type: "spoils", choose: "release", take: {} }]);
      // Holding it off or losing it, that was the raid.
      const left = game.holdings.map((h) => h.raid);
      expect([game.fleets, game.stake, left.filter(Boolean)]).toEqual([[], null, []]);
      if (out !== "fled") expect(game.holdings).toContain(holding);
      expect(game.boats.some((b) => b.kind === "raider" || b.fleet !== undefined)).toBe(false);
      sound(game);
    }
  });
});
