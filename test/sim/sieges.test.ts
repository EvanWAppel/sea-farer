import { deepStrictEqual } from "node:assert/strict";
import { describe, expect, it } from "vitest";
import { ASSAULT, CLAIM, RAIDS, STABILITY } from "../../src/content/holdings";
import { DEALS, OPINION, type PowerId, REALM, TREATY } from "../../src/content/powers";
import { launchAt, passTerms, standing } from "../../src/sim/dealings";
import { type Game, obey } from "../../src/sim/game";
import { claimsHere, domainOn, holdingOn, portOn } from "../../src/sim/holdings";
import { powerOf } from "../../src/sim/powers";
import { defenceOf, holdOdds, militiaOf, passRaids, raidOdds } from "../../src/sim/raids";
import { landOf, regionOf } from "../../src/sim/regions";
import { seedRng } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import { daysLeft } from "../../src/sim/stability";
import {
  type Domain,
  type GameEvent,
  type Holding,
  refuse,
  type Terms,
  ticksIn,
} from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { agreed, atWar, foes, neighbours, passTime, SLOW, viewOf } from "../helpers/dealings";
import { addBoat, meet } from "../helpers/fight";
import { fresh } from "../helpers/fresh";
import { anchorBy, noPowers, ofType } from "../helpers/game";
import { give } from "../helpers/powers";
import { CUTTER, END, nobodySent, sent, spoils } from "../helpers/stakes";
import { hold, islandsIn } from "../helpers/upkeep";

const nearby = fresh(() => neighbours());
const sound = (game: Game) => deepStrictEqual(parseSave(writeSave(game)), game);
const assault = (game: Game) => obey(game, { type: "assault" });
const DAY = ticksIn(1);

/** The player at anchor beside an island of the bureau's, in a good ship. */
function beside(port = false, strength = 5): { game: Game; theirs: Domain } {
  const game = nearby();
  const theirs = game.domains.find((d) => d.by === "bureau" && !portOn(game, d.island)) as Domain;
  theirs.strength = strength;
  const [first] = game.world.ports;
  if (port) game.world.ports = [{ ...(first as NonNullable<typeof first>), island: theirs.island }];
  anchorBy(game, landOf(game, theirs.island));
  Object.assign(game.ship, structuredClone(CUTTER));
  return { game, theirs };
}

const truce = (game: Game): Partial<Terms> => ({ kind: "truce", until: game.tick + DAY });
const tribute = (game: Game, by: "you" | "them"): Partial<Terms> => ({
  tribute: { by, coin: 3, until: game.tick + 4 * DAY },
});

describe("an island a power holds", () => {
  it("can only be had by force, with a harbour or without", () => {
    for (const port of [false, true]) {
      const { game, theirs } = beside(port);
      for (const p of game.world.ports) p.goodwill = 100;
      expect(claimsHere(game)).toEqual([{ island: theirs.island, how: "force", bar: null }]);
      for (const how of ["agreement", "outpost"] as const)
        expect(obey(game, { type: "claim", how })).toEqual(refuse("not-now"));
    }
  });

  it("is out of the question in a pact", () => {
    const { game, theirs } = beside();
    agreed(game, "bureau", { kind: "pact" });
    const before = structuredClone(game);
    expect(claimsHere(game)).toEqual([{ island: theirs.island, how: "force", bar: "pact" }]);
    expect(assault(game)).toEqual(refuse("pact"));
    expect(game).toEqual(before);
  });

  it("is defended by a ship as strong as it is", () => {
    for (const strength of [0, 2, 5, 12, 26, 40]) {
      const { game, theirs } = beside(false, strength);
      const [least, most] = ASSAULT.garrison;
      const looks = militiaOf(game, theirs.island);
      expect(looks).toBeLessThanOrEqual(Math.max(1, strength * most * 1.01));
      expect(looks).toBeGreaterThanOrEqual(strength * least * 0.99);
      assault(game);
      // Before it has fired, or been fired at.
      if (game.battle?.round === 1 && strength > 0)
        expect(strengthOf(sent(game).ship)).toBeCloseTo(looks);
    }
  });

  it("means war once attacked, whatever was agreed", () => {
    const cases: [(game: Game) => Partial<Terms>, number][] = [
      [() => ({}), 0],
      [truce, OPINION.breach],
      [(g) => tribute(g, "them"), 0],
      [(g) => tribute(g, "you"), OPINION.breach],
      [() => ({ kind: "war" }), 0],
    ];
    for (const [terms, breach] of cases) {
      const { game } = beside();
      const had = terms(game);
      agreed(game, "bureau", had);
      foes(game, "bureau", "salvage");
      const events = assault(game);
      const war = { type: "terms", power: "bureau", kind: "war", by: "you" };
      expect(ofType(events, "terms")).toEqual(had.kind === "war" ? [] : [war]);
      expect(ofType(events, "tribute-over")).toHaveLength(had.tribute ? 1 : 0);
      expect(ofType(events, "battle-joined")).toHaveLength(1);
      expect(powerOf(game, "bureau").terms).toEqual({ kind: "war", until: null, tribute: null });
      expect(viewOf(game, "bureau")).toBe(-OPINION.assaulted - breach);
      expect(viewOf(game, "salvage")).toBeCloseTo(OPINION.assaulted * OPINION.enemies - breach);
      expect(viewOf(game, "attendants")).toBeCloseTo(-breach);
      sound(game);
    }
  });

  it("can't be paid for the moment it is over", () => {
    const { game } = beside();
    const pay = () => standing(game, "bureau", "pay");
    assault(game);
    END.win(game);
    spoils(game, "sink");
    game.coin = 100_000;
    expect(domainOn(game, game.holdings.at(-1)?.island ?? -1)).toBeNull();
    give(game, "bureau", game.world.islands.at(-1)?.id ?? -1);
    for (const what of ["pay", "truce"] as const) {
      expect(standing(game, "bureau", what)).toBe("sore");
      expect(obey(game, { type: "propose", to: "bureau", what })).toEqual(refuse("too-soon"));
    }
    deepStrictEqual(parseSave(writeSave(game)), game);
    game.tick += ticksIn(TREATY.sore - TREATY.patience) - 1;
    expect(pay()).toBe("sore");
    game.tick += ticksIn(TREATY.patience) + 1;
    expect(pay()).toBeNull();
  });

  it("is yours if you win, with its harbour, and resents it", () => {
    for (const port of [false, true]) {
      const { game, theirs } = beside(port);
      assault(game);
      END.win(game);
      sound(game);
      const before = viewOf(game, "bureau");
      const events = spoils(game, "sink");
      expect(ofType(events, "claimed")).toEqual([
        { type: "claimed", island: theirs.island, how: "force" },
      ]);
      expect(domainOn(game, theirs.island)).toBeNull();
      expect(holdingOn(game, theirs.island)?.stability).toBe(STABILITY.start.force);
      expect(viewOf(game, "bureau")).toBe(before - OPINION.taken);
      expect(nobodySent(game)).toBe(true);
      sound(game);
    }
  });

  it("is weaker by what its ship lost if you don't", () => {
    for (const end of ["flee", "lose"] as const) {
      const { game, theirs } = beside(false, 12);
      const looks = militiaOf(game, theirs.island);
      assault(game);
      const { ship } = sent(game);
      Object.assign(ship, { hull: 50, rig: 60, hands: ship.hands - 1 });
      const left = strengthOf(ship);
      END[end](game);
      if (end === "flee") expect(theirs.strength).toBeCloseTo(12 - (looks - left));
      expect(theirs.strength).toBeLessThan(12);
      expect(theirs.strength).toBeGreaterThanOrEqual(0);
      expect(domainOn(game, theirs.island)).toBe(theirs);
      expect(powerOf(game, "bureau").terms.kind).toBe("war");
      expect(game.wary).toEqual([{ island: theirs.island, until: game.tick + 3 * DAY }]);
      sound(game);
    }
  });

  it("isn't attacked by anybody else's fleet once it is yours", () => {
    const { game, theirs } = beside();
    const rest = { strength: 4, from: 1, left: game.tick, lands: game.tick + DAY } as const;
    const from = game.domains.find((d) => d.by === "salvage") as Domain;
    const fleet = { ...rest, by: "salvage", why: "attack", from: from.island } as const;
    const other = (game.domains.find((d) => d.by === "unmoored") as Domain).island;
    game.fleets = [
      { ...fleet, id: 1, to: theirs.island },
      { ...fleet, id: 2, to: other },
    ];
    game.nextFleet = 3;
    assault(game);
    END.win(game);
    spoils(game, "sink");
    expect(game.fleets.map((f) => f.id)).toEqual([2]);
    sound(game);
  });
});

describe("other ways to offend a power", () => {
  it("is to attack a free port in a region it controls", () => {
    const game = nearby();
    noPowers(game);
    const port = game.world.ports.find(
      (p) => regionOf(game, p.island) !== regionOf(game, game.home),
    );
    if (!port) throw new Error("no port");
    const region = regionOf(game, port.island);
    const free = islandsIn(game, region).filter((i) => i !== port.island && !holdingOn(game, i));
    const give = (by: PowerId, islands: number[]) =>
      islands.map((island) => game.domains.push({ island, by, strength: 3, since: 0 }));
    give("bureau", free.slice(0, 3));
    give("salvage", free.slice(3, 5));
    anchorBy(game, landOf(game, port.island));
    assault(game);
    expect(game.powers.map((p) => p.view)).toEqual([-OPINION.meddled, 0, 0, 0]);
    expect(game.powers.map((p) => p.terms.kind)).toEqual(["peace", "peace", "peace", "peace"]);
    expect(port.goodwill).toBeLessThan(CLAIM.force + CLAIM.starts + 1);
  });

  it("is to attack or rob a boat under its flag", () => {
    const met = () => {
      const game = nearby();
      game.ship.anchored = false;
      const boat = addBoat(game, "trader", { hands: 1 }, { flag: "salvage" });
      return { game: meet(game, boat), boat };
    };
    const attacked = met().game;
    obey(attacked, { type: "attack" });
    expect(attacked.powers.map((p) => p.view)).toEqual([0, -OPINION.attacked, 0, 0]);
    const robbed = met().game;
    expect(ofType(obey(robbed, { type: "demand" }), "gave-in")).toHaveLength(1);
    expect(robbed.powers.map((p) => p.view)).toEqual([0, -OPINION.robbed, 0, 0]);
    const { game, boat } = met();
    Object.assign(boat.ship, structuredClone(CUTTER));
    boat.ship.hands = 40;
    expect(ofType(obey(game, { type: "demand" }), "stood-up")).toHaveLength(1);
    expect(viewOf(game, "salvage")).toBe(0);
  });
});

/** The bureau at war with the player, and its fleet on the way to an island far from the ship. */
function besieged(strength = 6, some: Partial<Holding> = {}, seed = "siege") {
  const game = nearby();
  game.rng = seedRng(seed);
  atWar(game, "bureau");
  powerOf(game, "bureau").coin = 2000;
  const holding = game.holdings[0] as Holding;
  Object.assign(holding, some);
  const last = game.world.islands.at(-1);
  if (last) anchorBy(game, last);
  const events = launchAt(game, "bureau", holding, strength);
  const raid = holding.raid as NonNullable<Holding["raid"]>;
  return { game, holding, events, raid };
}

/** Everything that happens as it lands. */
function landing(game: Game, raid: { lands: number }): GameEvent[] {
  game.tick = raid.lands - 1;
  expect(ofType(passRaids(game, 0), "holding-lost")).toEqual([]);
  game.tick = raid.lands;
  return passRaids(game, 0);
}

describe("a power attacking the player", () => {
  it("sends a fleet, and is seen a day or more ahead", () => {
    const { game, holding, events, raid } = besieged();
    const [fleet] = game.fleets;
    expect(raid).toEqual({ lands: fleet?.lands, strength: 6, by: "bureau" });
    expect(fleet).toMatchObject({ by: "bureau", why: "attack", strength: 6, to: holding.island });
    expect(domainOn(game, fleet?.from ?? -1)?.by).toBe("bureau");
    const days = (raid.lands - game.tick) / DAY;
    expect(days).toBeGreaterThanOrEqual(REALM.warning);
    expect(events).toEqual([
      { type: "raid-coming", island: holding.island, days, strength: 6, by: "bureau" },
    ]);
    sound(game);
  });

  it("does nothing if something is agreed, or somebody is coming, or came lately", () => {
    const attempt = (change: (game: Game, holding: Holding) => void) => {
      const game = nearby();
      const holding = game.holdings[0] as Holding;
      change(game, holding);
      const before = structuredClone(game);
      expect(launchAt(game, "bureau", holding, 6)).toEqual([]);
      expect(game).toEqual(before);
    };
    attempt((g) => agreed(g, "bureau", truce(g)));
    attempt((g) => agreed(g, "bureau", { kind: "pact" }));
    attempt((g) => agreed(g, "bureau", tribute(g, "you")));
    attempt((g) => agreed(g, "bureau", tribute(g, "them")));
    attempt((g, h) => (h.raid = { lands: g.tick + 50, strength: 2 }));
    attempt((g, h) => (h.rested = g.tick + 1));
    attempt((g) => (g.domains = g.domains.filter((d) => d.by !== "bureau")));
  });

  it("never lands within two days of their declaring war", () => {
    for (const seed of ["one", "two", "three", "four"]) {
      const game = neighbours(3, seed);
      for (const power of game.powers) power.view = -100;
      let declared: PowerId | null = null;
      while (!declared) {
        game.tick += SLOW;
        const [war] = ofType(passTerms(game, SLOW / DAY), "terms");
        if (war) declared = war.power;
      }
      const at = game.tick;
      for (const wait of [0, 0.3, 0.9]) {
        const copy = structuredClone(game);
        copy.tick += ticksIn(wait);
        launchAt(copy, declared, copy.holdings[0] as Holding, 5);
        expect(((copy.fleets[0]?.lands ?? 0) - at) / DAY).toBeGreaterThanOrEqual(DEALS.war.notice);
      }
    }
  });

  it("is held off as often as the odds say, which are there to be looked at", () => {
    const tries = 300;
    const held = Array.from({ length: tries }, (_, i) => {
      const { game, holding, raid } = besieged(4.5, {}, `try ${i}`);
      expect(raidOdds(game, holding, raid)).toBe(holdOdds(defenceOf(game, holding), 4.5));
      const events = landing(game, raid);
      expect(game.fleets).toEqual([]);
      return ofType(events, "raid").length === 1;
    }).filter(Boolean).length;
    expect(Math.abs(held / tries - holdOdds(4, 4.5))).toBeLessThan(0.09);
  });

  it("goes home if it is held off, and leaves the island be for a while", () => {
    const { game, holding, raid } = besieged(0.5, { garrison: 30, stability: 60 });
    expect(landing(game, raid)).toEqual([
      { type: "raid", island: holding.island, held: true, hands: 0, lost: {} },
    ]);
    expect([holding.raid, game.fleets]).toEqual([null, []]);
    expect(holding.rested).toBe(game.tick + ticksIn(RAIDS.rest));
    expect(holding.stability).toBe(60 + RAIDS.beaten);
    sound(game);
  });

  it("keeps the island if it isn't, with everything on it", () => {
    const { game, holding, raid } = besieged(60, { garrison: 6, buildings: ["harbour"] });
    const { island } = holding;
    const region = regionOf(game, island);
    for (const other of islandsIn(game, region).slice(0, 5))
      if (!holdingOn(game, other) && game.holdings.length < 3) hold(game, other);
    const kept = { ship: structuredClone(game.ship), ready: 0, how: "kept" } as const;
    game.laidUp = [{ ...kept, called: "Left Behind", island }];
    const events = landing(game, raid);
    expect(ofType(events, "holding-lost")).toEqual([
      { type: "holding-lost", island, why: "bureau", ships: ["Left Behind"] },
    ]);
    expect(ofType(events, "raid")).toEqual([]);
    expect([holdingOn(game, island), game.laidUp, game.fleets]).toEqual([null, [], []]);
    const left = 60 - (6 + 1) * RAIDS.stays.costs;
    expect(domainOn(game, island)).toEqual({
      island,
      by: "bureau",
      strength: left,
      since: game.tick,
    });
    sound(game);
  });

  it("says so when that costs the player a region, and always has something left", () => {
    const { game, holding, raid } = besieged(6, { garrison: 40 });
    const region = regionOf(game, holding.island);
    const near = islandsIn(game, region).filter((i) => i !== holding.island);
    game.holdings = [holding];
    game.domains = game.domains.filter((d) => !near.includes(d.island));
    const wanted = regionOf(game, game.home) === region ? 1 : 2;
    for (const island of near.slice(0, wanted)) hold(game, island);
    // Even so good a garrison is unlucky now and then.
    let events: GameEvent[] = [];
    let after = game;
    for (let i = 0; ofType(events, "holding-lost").length === 0; i++) {
      expect(i).toBeLessThan(500);
      after = structuredClone(game);
      after.rng = seedRng(`unlucky ${i}`);
      events = landing(after, raid);
    }
    expect(ofType(events, "region-lost")).toEqual([{ type: "region-lost", region }]);
    expect(domainOn(after, holding.island)?.strength).toBeCloseTo(6 * RAIDS.stays.least);
  });

  it("is the player's fight if they are there and armed", () => {
    const met = () => {
      const all = besieged(5);
      anchorBy(all.game, landOf(all.game, all.holding.island));
      const events = landing(all.game, all.raid);
      expect(ofType(events, "battle-joined")).toHaveLength(1);
      expect(sent(all.game)).toMatchObject({ kind: "raider", flag: "bureau" });
      sound(all.game);
      return all;
    };
    const won = met();
    END.win(won.game);
    expect(ofType(spoils(won.game, "sink"), "raid")).toMatchObject([{ held: true }]);
    expect([won.holding.raid, won.game.fleets]).toEqual([null, []]);
    sound(won.game);

    const lost = met();
    lost.holding.garrison = 0;
    lost.holding.stage = "raids";
    const { ship } = sent(lost.game);
    Object.assign(ship, { kind: "sloop", hands: 20, hull: 50 });
    const landed = strengthOf(ship) - defenceOf(lost.game, lost.holding) * RAIDS.stays.costs;
    const events = END.flee(lost.game);
    expect(ofType(events, "holding-lost")).toMatchObject([{ why: "bureau" }]);
    // The fight at sea has cost them what it cost their ship.
    expect(domainOn(lost.game, lost.holding.island)?.strength).toBeCloseTo(landed);
    expect(lost.game.fleets).toEqual([]);
    sound(lost.game);
  });

  it("is called off by a truce or tribute, and isn't by a gift", () => {
    const { game, holding } = besieged(6);
    obey(game, { type: "gift", to: "bureau", coin: 500 });
    expect(holding.raid).not.toBeNull();
    expect(
      ofType(obey(game, { type: "propose", to: "bureau", what: "truce" }), "terms"),
    ).toHaveLength(1);
    expect([holding.raid, game.fleets]).toEqual([null, []]);

    const preyed = nearby();
    const [mine] = preyed.holdings as [Holding];
    expect(launchAt(preyed, "bureau", mine, 6)).toHaveLength(1);
    launchAt(preyed, "salvage", preyed.holdings[1] as Holding, 6);
    obey(preyed, { type: "propose", to: "bureau", what: "pay" });
    // Only theirs.
    expect([mine.raid, preyed.fleets.map((f) => f.by)]).toEqual([null, ["salvage"]]);
    sound(preyed);
  });

  it("has nowhere to go once the island isn't the player's", () => {
    const { game, holding } = besieged();
    obey(game, { type: "abandon", island: holding.island });
    expect(game.fleets).toEqual([]);
    sound(game);
  });
});

describe("the forecast", () => {
  const some = { garrison: 9, stability: 100, visited: 0 };
  const fed = { ...some, buildings: ["hall" as const] };
  it("counts on losing an island to a power that will most likely take it", () => {
    const { game, holding, raid } = besieged(30, structuredClone(fed));
    holding.stores.provisions = 900;
    const days = (raid.lands - game.tick) / DAY;
    expect(daysLeft(game, holding)).toBeGreaterThanOrEqual(days);
    expect(daysLeft(game, holding)).toBeLessThan(days + 0.1);
    raid.strength = 3;
    expect(daysLeft(game, holding)).toBeNull();
    // Raiders only ever rob it.
    holding.raid = { lands: raid.lands, strength: 30 };
    expect(daysLeft(game, holding)).toBeNull();
    expect(holding.raid.lands).toBe(raid.lands);
  });

  it("goes by whoever will be left on the walls when it lands", () => {
    const { game, holding, raid } = besieged(1.4, { garrison: 1, stability: 12, stage: "raids" });
    raid.lands = game.tick + 3 * DAY;
    const now = { ...holding, stage: "calm" as const, stability: 100 };
    expect(raidOdds(game, now, raid)).toBeGreaterThan(RAIDS.doomed);
    expect(raidOdds(game, holding, raid)).toBeLessThan(RAIDS.doomed);
    expect(daysLeft(game, holding)).not.toBeNull();
  });
});

describe("an attack in a war that ends", () => {
  it("leaves no raid without its fleet, however it ends", () => {
    const { game } = besieged();
    launchAt(game, "bureau", game.holdings[1] as Holding, 5);
    expect(game.fleets).toHaveLength(2);
    game.domains = game.domains.filter((d) => d.by !== "bureau");
    passTime(game, 0.01);
    expect(game.fleets).toEqual([]);
    expect(game.holdings.every((h) => h.raid === null)).toBe(true);
    expect(TREATY.truce).toBeGreaterThan(0);
  });
});
