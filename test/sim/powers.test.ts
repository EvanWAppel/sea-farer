import { describe, expect, it } from "vitest";
import { POWER_IDS, POWERS, PURSE, REALM, VIEW } from "../../src/content/powers";
import { findFault } from "../../src/sim/faults";
import { upkeepOf } from "../../src/sim/fleets";
import { embark, type Game, newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { domainOn } from "../../src/sim/holdings";
import { incomeOf, passPowers, powerOf, seatPowers } from "../../src/sim/powers";
import { ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { hold } from "../helpers/holdings";
import { afloat, emptyRealm, give, islandsWith, war } from "../helpers/powers";

const SEEDS = Array.from({ length: 40 }, (_, i) => `powers-${i}`);

it("puts a neighbouring sea within reach of a power and keeps other seats well clear of home", () => {
  const game = embark("reach");
  const { islands, regions } = game.world;
  const home = islandById(game.world, game.home);
  const rim = regions.filter((r) => r.ring === "rim");
  for (const [i, sea] of rim.entries()) {
    const here = islands.filter((a) => a.region === sea.id);
    const middle = here.sort((a, b) => dist(a, sea) - dist(b, sea))[0];
    if (!middle) throw Error("empty sea");
    if (sea.id === home.region) expect(here.every((a) => dist(a, home) < REALM.clear)).toBe(true);
    for (const step of [-1, 1]) {
      const next = rim[(i + step + rim.length) % rim.length];
      expect(
        islands.some((b) => b.region === next?.id && dist(middle, b) < REALM.reach),
        sea.name,
      ).toBe(true);
    }
  }
});

it("rules out an otherwise eligible seat within the home clearance", () => {
  const game = newGame("clearance");
  const home = islandById(game.world, game.home);
  const eligible = game.world.islands.filter((i) => game.world.regions[i.region]?.ring === "inner");
  game.world.islands = [home, ...eligible];
  expect(seatPowers(game).domains.length).toBeGreaterThan(0);
  for (const i of eligible) Object.assign(i, { x: home.x + REALM.clear - 1, y: home.y });
  expect(seatPowers(game).domains).toEqual([]);
});

describe("the other powers, to begin with", () => {
  it("each have a seat in their own waters, and the islands around it", () => {
    for (const seed of SEEDS) {
      const game = newGame(seed);
      const home = islandById(game.world, game.home);
      expect(game.powers.map((p) => p.id)).toEqual(POWER_IDS);
      for (const { id, seat } of game.powers) {
        if (seat === null) throw new Error(`${id} has no seat`);
        const mine = game.domains.filter((d) => d.by === id);
        expect(mine).toHaveLength(POWERS[id].islands);
        const at = islandById(game.world, seat);
        expect(domainOn(game, seat)?.by).toBe(id);
        expect(game.world.regions[at.region]?.ring).toBe(POWERS[id].ring);
        // It is the strongest of them.
        expect(Math.max(...mine.map((d) => d.strength))).toBe(domainOn(game, seat)?.strength);
        for (const { island } of mine) {
          const place = islandById(game.world, island);
          expect(game.world.regions[place.region]?.difficulty).toBeGreaterThanOrEqual(4);
          expect(dist(place, home)).toBeGreaterThanOrEqual(REALM.clear);
          expect(dist(place, at)).toBeLessThan(6000);
        }
      }
      expect(new Set(game.domains.map((d) => d.island)).size).toBe(game.domains.length);
    }
  });

  it("aren't on top of each other, nor in the same places on every planet", () => {
    const seats = SEEDS.map((seed) => newGame(seed)).map((game) => {
      const at = game.powers.map((p) => islandById(game.world, p.seat ?? -1));
      for (const [i, one] of at.entries())
        for (const other of at.slice(i + 1)) expect(dist(one, other)).toBeGreaterThan(4000);
      // The seas themselves have fixed angles. Check changes of island
      // within each sea as well as the choice of sea for each power.
      return at.map((i) => ({
        angle: Math.round((Math.atan2(i.y, i.x) * 18000) / Math.PI),
        sea: i.region,
      }));
    });
    for (const i of POWER_IDS.keys()) {
      expect(new Set(seats.map((s) => s[i]?.angle)).size, POWER_IDS[i]).toBeGreaterThan(30);
      expect(new Set(seats.map((s) => s[i]?.sea)).size, POWER_IDS[i]).toBeGreaterThanOrEqual(3);
    }
  });

  it("have nowhere to be on a planet with no room, which is not the end of the world", () => {
    const game = newGame("small");
    game.world.islands = game.world.islands.filter((i) => i.id === game.home);
    const { powers, domains } = seatPowers(game);
    expect(powers.map((p) => p.seat)).toEqual([null, null, null, null]);
    expect(domains).toEqual([]);
  });

  it("each start out with a view of the player of their own", () => {
    for (const { powers } of [newGame("views"), embark("a")])
      expect(Object.fromEntries(powers.map((p) => [p.id, p.view]))).toEqual(VIEW.starts);
    expect(new Set(Object.values(VIEW.starts)).size).toBe(POWER_IDS.length);
  });

  it("have no wars with each other and are unaware of the player", () => {
    const { powers } = newGame("views");
    for (const one of powers) {
      expect(one).toMatchObject({
        wars: [],
        wants: null,
        terms: { kind: "unaware", tribute: null },
      });
      expect(one.toward[one.id]).toBe(0);
      for (const other of powers) expect(one.toward[other.id]).toBe(other.toward[one.id]);
    }
    expect(powers.some((p) => Object.values(p.toward).some((v) => v !== 0))).toBe(true);
  });

  it("leave alone what the player has, and use up none of the game's own chance", () => {
    const game = newGame("late");
    const { seat } = powerOf(game, "salvage");
    if (seat === null) throw new Error("no seat");
    hold(game, seat);
    const rng = { ...game.rng };
    const { domains, powers } = seatPowers(game);
    expect(domains.some((d) => d.island === seat)).toBe(false);
    expect(powers.find((p) => p.id === "salvage")?.seat).not.toBe(seat);
    expect(game.rng).toEqual(rng);
    expect(seatPowers(game)).toEqual({ domains, powers });
  });
});

const STEP = 15;

/** Let time pass for the powers and nobody else. */
function pass(game: Game, days: number) {
  const events = [];
  for (const end = game.tick + ticksIn(days); game.tick < end; ) {
    game.tick += STEP;
    events.push(...passPowers(game, STEP / ticksIn(1)));
  }
  return events;
}

describe("what the powers live on", () => {
  /** A power with this many islands, some of them ports, that never gets round to doing anything. */
  const rich = (islands: number, ports = 0) => {
    const game = emptyRealm();
    const bare = [...islandsWith(game, "hard", false), ...islandsWith(game, "middling", false)];
    const harbours = islandsWith(game, "middling", true);
    for (const { id } of [...bare.slice(0, islands - ports), ...harbours.slice(0, ports)])
      give(game, "attendants", id);
    for (const power of game.powers) power.thinks = game.tick + ticksIn(100);
    return { game, power: powerOf(game, "attendants") };
  };

  it("comes from every island once a day, in whole coins, and more from a harbour", () => {
    const { game, power } = rich(4, 1);
    const daily = Math.round(
      (4 * PURSE.island + PURSE.port) * POWERS.attendants.earns - upkeepOf(4),
    );
    expect(incomeOf(game, power)).toBe(daily);
    pass(game, 0.9);
    expect(power.coin).toBe(1000);
    pass(game, 0.1);
    expect(power.coin).toBe(1000 + daily);
    pass(game, 2);
    expect(power.coin).toBe(1000 + 3 * daily);
    expect(powerOf(game, "bureau").coin).toBe(1000);
  });

  it("depends on whose it is", () => {
    const { game } = rich(4);
    for (const domain of game.domains) domain.by = "salvage";
    expect(incomeOf(game, powerOf(game, "salvage"))).toBe(
      Math.round(4 * PURSE.island * POWERS.salvage.earns - upkeepOf(4)),
    );
  });

  it("is less for each island the more there are, and in the end a loss", () => {
    const income = (n: number) => {
      const { game, power } = rich(n);
      return incomeOf(game, power);
    };
    expect(income(20) / 20).toBeLessThan((income(5) / 5) * 0.95);
    expect(income(30)).toBeGreaterThan(income(5));
    expect(income(80)).toBeLessThan(0);
  });

  it("leaves the walls emptier when it runs out", () => {
    const { game, power } = rich(80);
    pass(game, 1);
    expect(power.coin).toBeGreaterThan(0);
    expect(game.domains.every((d) => d.strength === 4)).toBe(true);
    power.coin = 3;
    pass(game, 1);
    expect(power.coin).toBe(0);
    expect(game.domains.every((d) => d.strength === 4 * PURSE.unpaid)).toBe(true);
  });
});

describe("the powers from day to day", () => {
  it("each decide something at their own time, never two at once", () => {
    const game = emptyRealm();
    islandsWith(game, "hard", false)
      .slice(0, 4)
      .forEach(({ id }, i) => {
        give(game, POWER_IDS[i] ?? "bureau", id);
      });
    // All due at the same moment.
    for (const power of game.powers) power.thinks = game.tick;
    const before = game.tick;
    const thought: string[] = [];
    while (game.tick < before + ticksIn(REALM.thinks) + 4 * STEP) {
      const due = game.powers.map((p) => p.thinks);
      pass(game, STEP / ticksIn(1));
      const now = game.powers.filter((p, i) => p.thinks !== due[i]);
      expect(now.length).toBeLessThanOrEqual(1);
      for (const p of now) {
        expect(p.thinks).toBe(game.tick + ticksIn(REALM.thinks));
        thought.push(p.id);
      }
    }
    expect(thought.slice(0, 4)).toEqual(POWER_IDS);
    expect(thought.length).toBeGreaterThan(4);
  });

  it("move to their strongest island when they lose their seat, however they lost it", () => {
    const game = emptyRealm();
    const [seat, weak, strong] = islandsWith(game, "hard", false).map((i) => i.id);
    if (!seat || !weak || !strong) throw new Error("no islands");
    give(game, "bureau", seat, 9);
    give(game, "bureau", weak, 2);
    give(game, "bureau", strong, 5);
    pass(game, STEP / ticksIn(1));
    expect(powerOf(game, "bureau").seat).toBe(seat);
    hold(game, seat);
    expect(pass(game, STEP / ticksIn(1))).toEqual([]);
    expect(powerOf(game, "bureau").seat).toBe(strong);
  });

  it("are out of it with no islands left: fleets home, wars over, and everybody told once", () => {
    const game = emptyRealm();
    const [seat, other, mine] = islandsWith(game, "hard", false).map((i) => i.id);
    if (!seat || !other || !mine) throw new Error("no islands");
    give(game, "bureau", seat, 1);
    give(game, "unmoored", other);
    war(game, "unmoored", "bureau");
    war(game, "salvage", "bureau");
    const lands = game.tick + ticksIn(1);
    const holding = hold(game, mine, { raid: { lands, strength: 5, by: "bureau" } });
    afloat(game, { by: "bureau", why: "attack", to: mine, lands });
    const kept = afloat(game, { by: "unmoored", why: "trade", to: mine, lands });
    afloat(game, { by: "unmoored", why: "attack", to: seat, strength: 100 });
    expect(pass(game, STEP / ticksIn(1))).toEqual([
      { type: "taken", by: "unmoored", island: seat, from: "bureau" },
      { type: "fell", power: "bureau" },
      { type: "powers-peace", between: ["bureau", "salvage"] },
      { type: "powers-peace", between: ["bureau", "unmoored"] },
    ]);
    expect(powerOf(game, "bureau")).toMatchObject({ seat: null, wars: [] });
    expect(powerOf(game, "unmoored").wars).toEqual([]);
    expect(game.fleets).toEqual([kept]);
    expect(holding.raid).toBeNull();
    expect(findFault(game)).toBeNull();
    const { coin } = powerOf(game, "bureau");
    const after = pass(game, 2);
    expect(after.filter((e) => e.type === "fell")).toEqual([]);
    expect(powerOf(game, "bureau").coin).toBe(coin);
    expect(game.fleets.some((f) => f.by === "bureau")).toBe(false);
  });

  it("do nothing at all on a planet that has none", () => {
    const game = emptyRealm();
    const before = structuredClone(game);
    expect(pass(game, 3)).toEqual([]);
    expect(game).toEqual({ ...before, tick: game.tick });
  });

  it("get about without the player, the same way every time, and leave a planet in order", () => {
    const play = () => {
      const game = newGame("without you");
      const events = [];
      for (let ten = 0; ten < 6; ten++) {
        events.push(...pass(game, 10));
        expect(findFault(game)).toBeNull();
      }
      return { game, events };
    };
    const one = play();
    expect(play()).toEqual(one);
    const kinds = new Set(one.events.map((e) => e.type));
    expect(kinds).toContain("taken");
    expect(kinds).toContain("powers-war");
    // Every island changes hands with a word about it.
    const holders = new Map(newGame("without you").domains.map((d) => [d.island, d.by]));
    for (const e of one.events) {
      if (e.type !== "taken") continue;
      expect(holders.get(e.island) ?? null).toBe(e.from);
      holders.set(e.island, e.by);
    }
    expect(new Map(one.game.domains.map((d) => [d.island, d.by]))).toEqual(holders);
  });
});
