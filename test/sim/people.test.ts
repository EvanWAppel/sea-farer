import { describe, expect, it } from "vitest";
import {
  PEOPLE,
  PEOPLE_NAMES,
  ROLE_IDS,
  ROLES,
  type RoleId,
  TRAIT_IDS,
  TRAITS,
  type Trait,
  type TraitId,
} from "../../src/content/crew";
import { CLAIM } from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import { NO_EFFECTS } from "../../src/content/trades";
import { CREW, NO_SAIL, SIGHT, TICKS_PER_SECOND, UNEASE } from "../../src/content/tuning";
import { capacity } from "../../src/sim/cargo";
import { type Game, type GameEvent, handlingOf, newGame, obey } from "../../src/sim/game";
import { claimsHere } from "../../src/sim/holdings";
import { loseShip } from "../../src/sim/loss";
import type { Port } from "../../src/sim/market";
import { berthHere, mourn, passPeople, signOnFee, spareHands, wageOf } from "../../src/sim/people";
import { parseSave, writeSave } from "../../src/sim/save";
import { type Person, ticksIn } from "../../src/sim/state";
import { effectsOf } from "../../src/sim/trades";
import { islandById } from "../../src/sim/world";
import {
  anchorAt,
  anchorBy,
  anchorHome,
  gameAt,
  ofType,
  openSea,
  run,
  siteOf,
} from "../helpers/game";
import { gameAtHolding, gameByEmptyIsland } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";
import { hold } from "../helpers/upkeep";

const STEP = TICKS_PER_SECOND / 2;
/** One slow step's worth of pay, which rounding can put either side of a whole coin. */
const NEAR = 0.05;

const someone = (role: RoleId, more: Partial<Person> = {}): Person => ({
  name: `The ${role}`,
  role,
  // Changes nothing but the wage, and here not even that.
  trait: "swift",
  owed: 0,
  ...more,
});

/** Time passes for wages and for ports, and for nothing else. */
function pass(game: Game, days: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (const end = game.tick + ticksIn(days); game.tick < end; ) {
    game.tick += STEP;
    events.push(...passPeople(game, STEP / ticksIn(1)));
  }
  return events;
}

/** At sea with these people among this many hands, and this much coin. */
function crewed(people: Person[], hands = 5, coin = 0): Game {
  const game = openSea(gameAt({ x: 0, y: 3000 }));
  Object.assign(game.ship, { kind: "brig", hands });
  Object.assign(game, { people, coin });
  return game;
}

/** In a port where this person is looking for a berth, with plenty of coin. */
function hiring(person: Person | null = someone("cook")): { game: Game; port: Port } {
  const { game, port } = gameInPort();
  port.berth = { person, until: game.tick + ticksIn(5) };
  game.coin = 500;
  return { game, port };
}

const refused = (why: string) => [{ type: "refused", why }];
const signOn = (game: Game) => obey(game, { type: "sign-on" });
const dismiss = (game: Game, role: RoleId) => obey(game, { type: "dismiss", role });

/** Do something that should be refused, and change nothing. */
function expectRefusal(game: Game, act: (game: Game) => GameEvent[], why: string): void {
  const before = structuredClone(game);
  expect(act(game)).toEqual(refused(why));
  expect(game).toEqual(before);
}

describe("looking for a berth", () => {
  const far = (game: Game, port: Port) => {
    const { x, y } = islandById(game.world, port.island);
    return Math.hypot(x - game.ship.x, y - game.ship.y) > PEOPLE.near;
  };

  it("is settled for ports nearby, and left out for the rest until the player comes by", () => {
    const game = newGame("berths");
    expect(game.world.ports.every((p) => p.berth === undefined)).toBe(true);
    passPeople(game, 0);
    const ports = game.world.ports;
    expect(ports.some((p) => far(game, p))).toBe(true);
    expect(ports.some((p) => !far(game, p))).toBe(true);
    for (const port of ports) expect(port.berth === undefined).toBe(far(game, port));
    const last = ports.find((p) => p.berth === undefined) as Port;
    anchorBy(game, islandById(game.world, last.island));
    passPeople(game, 0);
    expect(last.berth).toBeDefined();
  });

  /** What one port's berth has been, over this many changes. */
  function berthsAt(game: Game, port: Port, changes: number) {
    return Array.from({ length: changes }, () => {
      passPeople(game, 0);
      const berth = port.berth as NonNullable<Port["berth"]>;
      const days = (berth.until - game.tick) / ticksIn(1);
      game.tick = berth.until;
      return { person: berth.person, days };
    });
  }

  it("is somebody or nobody for days at a time, then somebody else", () => {
    const { game, port } = gameInPort();
    game.world.ports = [port];
    passPeople(game, 0);
    const first = structuredClone(port.berth);
    game.tick = (port.berth?.until ?? 0) - 1;
    passPeople(game, 0);
    expect(port.berth).toEqual(first);
    game.tick++;

    const seen = berthsAt(game, port, 400);
    const people = seen.flatMap((s) => s.person ?? []);
    expect(people.length / seen.length).toBeGreaterThan(PEOPLE.share - 0.08);
    expect(people.length / seen.length).toBeLessThan(PEOPLE.share + 0.08);
    const days = seen.map((s) => s.days);
    expect(days.reduce((a, b) => a + b) / days.length).toBeCloseTo(PEOPLE.stays, 0);
    expect(Math.min(...days)).toBeGreaterThan(PEOPLE.stays / 3);
    expect(Math.max(...days)).toBeLessThanOrEqual(PEOPLE.stays * 2);
    // Not the same every time, or the whole planet would change crews on one morning.
    expect(Math.max(...days) - Math.min(...days)).toBeGreaterThan(PEOPLE.stays / 2);
    expect(new Set(people.map((p) => p.role)).size).toBe(ROLE_IDS.length);
    expect(new Set(people.map((p) => p.trait)).size).toBe(TRAIT_IDS.length);
    expect(people.every((p) => p.owed === 0)).toBe(true);
    expect(new Set(people.map((p) => p.name)).size).toBeGreaterThan(100);
  });

  it("comes from the game's own generator", () => {
    const [a, b] = [gameInPort(), gameInPort()];
    for (const { game } of [a, b]) passPeople(game, 0);
    expect(a.game).toEqual(b.game);
    const { game, port } = gameInPort();
    game.rng.s = 12345;
    game.world.ports = [port];
    const others = berthsAt(game, port, 5);
    const again = gameInPort();
    again.game.rng.s = 54321;
    again.game.world.ports = [again.port];
    expect(berthsAt(again.game, again.port, 5)).not.toEqual(others);
  });

  it("is never for a role already filled, nor anybody when all are", () => {
    const { game, port } = gameInPort();
    game.world.ports = [port];
    game.people = ROLE_IDS.filter((r) => r !== "pilot").map((r) => someone(r));
    const roles = berthsAt(game, port, 40).flatMap((s) => s.person?.role ?? []);
    expect(new Set(roles)).toEqual(new Set(["pilot"]));
    game.people.push(someone("pilot"));
    expect(berthsAt(game, port, 40).every((s) => s.person === null)).toBe(true);
  });

  it("is never under a name somebody aboard has, or somebody at another port", () => {
    const { game, port } = gameInPort();
    const other = game.world.ports[1] as Port;
    game.world.ports = [port, other];
    const names = PEOPLE_NAMES.first.flatMap((a) => PEOPLE_NAMES.last.map((b) => `${a} ${b}`));
    const [one, two, theirs, ...rest] = names;
    // More people than could ever be aboard, to leave two names free.
    game.people = rest.map((name) => someone("cook", { name }));
    other.berth = { person: someone("pilot", { name: theirs as string }), until: 1e9 };
    const found = berthsAt(game, port, 30).flatMap((s) => s.person?.name ?? []);
    expect(new Set(found)).toEqual(new Set([one, two]));
  });

  it("goes on in ports you hold, and over a real voyage, and can be saved", () => {
    const { game, port } = gameInPort();
    hold(game, port.island);
    run(game, STEP);
    expect(port.berth).toBeDefined();
    expect(parseSave(writeSave(game))).toEqual(game);
  });
});

describe("signing on", () => {
  it("costs days of their wage in whole coins, and makes them one of the hands", () => {
    const person = someone("gunner", { trait: "noble" });
    const { game, port } = hiring(person);
    const { hands } = game.ship;
    expect(berthHere(game)).toBe(person);
    expect(signOnFee(person)).toBe(Math.ceil(ROLES.gunner.wage * 1.4 * PEOPLE.signOn));
    game.coin = signOnFee(person);
    expect(signOn(game)).toEqual([{ type: "signed-on", role: "gunner" }]);
    expect([game.coin, game.ship.hands, game.people]).toEqual([0, hands + 1, [person]]);
    // Nobody takes their place on the quay before the time is up.
    expect(berthHere(game)).toBeNull();
    pass(game, 1);
    expect(port.berth?.person).toBeNull();
    expectRefusal(game, signOn, "no-hands");
  });

  it("needs a port, somebody there, a free role, a berth and the coin", () => {
    expectRefusal(crewed([]), signOn, "not-in-port");
    const home = newGame("home");
    anchorHome(home);
    expectRefusal(home, signOn, "not-in-port");
    expectRefusal(hiring(null).game, signOn, "no-hands");
    expectRefusal(gameInPort().game, signOn, "no-hands");
    const twice = hiring().game;
    twice.people = [someone("cook", { name: "Another" })];
    expectRefusal(twice, signOn, "fitted");
    const full = hiring().game;
    full.ship.hands = HULLS.skiff.maxHands;
    expectRefusal(full, signOn, "crew-full");
    const poor = hiring().game;
    poor.coin = signOnFee(someone("cook")) - 1;
    expectRefusal(poor, signOn, "no-coin");
  });

  it("works in a port you hold", () => {
    const { game, port } = hiring();
    hold(game, port.island);
    expect(signOn(game)).toHaveLength(1);
  });
});

describe("wages", () => {
  it("come out of the coin every day, in whole coins, by role and trait", () => {
    for (const [role, trait] of [
      ["cook", "swift"],
      ["gunner", "noble"],
      ["surgeon", "cheap"],
    ] as [RoleId, TraitId][]) {
      const person = someone(role, { trait });
      const { wage = 1 }: Trait = TRAITS[trait];
      expect(wageOf(person)).toBeCloseTo(ROLES[role].wage * wage);
      const game = crewed([person], 5, 100);
      let least = 100;
      for (let i = 0; i < 50; i++) {
        expect(pass(game, 0.1)).toEqual([]);
        expect(Number.isInteger(game.coin)).toBe(true);
        expect(person.owed).toBeLessThan(1);
        least = Math.min(least, game.coin);
      }
      expect(100 - least).toBeGreaterThan(5 * wageOf(person) - 1 - NEAR);
      expect(100 - least).toBeLessThan(5 * wageOf(person) + NEAR);
    }
  });

  it("are paid at home and at sea alike, by the game itself", () => {
    const game = newGame("payday");
    anchorHome(game);
    game.people = [someone("gunner")];
    game.coin = 50;
    run(game, ticksIn(0.3));
    expect(game.coin).toBe(49);
  });

  it("go to whoever has waited longest, when there isn't enough", () => {
    const [cook, pilot, gunner] = [
      // Five days, two days and three, whatever that comes to in coin.
      someone("cook", { owed: 5 * ROLES.cook.wage }),
      someone("pilot", { owed: 2 * ROLES.pilot.wage }),
      someone("gunner", { owed: 3 * ROLES.gunner.wage }),
    ];
    const game = crewed([pilot, gunner, cook], 5, 5 * ROLES.cook.wage + 2);
    passPeople(game, 0);
    expect([cook.owed, gunner.owed, pilot.owed]).toEqual([
      0,
      3 * ROLES.gunner.wage - 2,
      2 * ROLES.pilot.wage,
    ]);
    expect(game.coin).toBe(0);
  });

  it("are owed when there is no coin, up to a point, and it is said once", () => {
    const [cook, gunner] = [someone("cook"), someone("gunner")];
    const game = crewed([cook, gunner]);
    const events = pass(game, PEOPLE.owed - 1);
    expect(events).toEqual([{ type: "unpaid" }]);
    expect(gunner.owed).toBeCloseTo(ROLES.gunner.wage * (PEOPLE.owed - 1));
    expect(pass(game, 5)).toEqual([]);
    expect(cook.owed).toBe(ROLES.cook.wage * PEOPLE.owed);
    expect(gunner.owed).toBe(ROLES.gunner.wage * PEOPLE.owed);
    expect(parseSave(writeSave(game))).toEqual(game);

    // Paid off, and then short again, is worth saying again.
    game.coin = 1000;
    expect(pass(game, 0.1)).toEqual([]);
    expect(cook.owed + gunner.owed).toBeLessThan(2);
    game.coin = 0;
    expect(pass(game, 3)).toEqual([{ type: "unpaid" }]);
  });

  it("are not called unpaid while they are only hours behind", () => {
    const game = crewed([someone("cook")]);
    expect(pass(game, PEOPLE.late - 0.05)).toEqual([]);
    expect(pass(game, 0.1)).toEqual([{ type: "unpaid" }]);
  });
});

describe("leaving over money", () => {
  const owing = (days: number, role: RoleId = "gunner") =>
    someone(role, { owed: ROLES[role].wage * days });
  const lost = (person: Person) => ({ type: "person-lost", person, how: "unpaid" });
  const sailAway = (game: Game) => obey(game, { type: "sail", set: 2 });

  /** At anchor in a port, or at home, with these people aboard and no coin. */
  function docked(people: Person[], where: "port" | "home" = "port", hands = 5): Game {
    const { game } = gameInPort();
    if (where === "home") anchorHome(game);
    Object.assign(game, { people, coin: 0 });
    game.ship.hands = hands;
    return game;
  }

  it.each(["port", "home"] as const)("happens on sailing from %s, and takes a hand", (where) => {
    const [gunner, cook] = [owing(PEOPLE.patience), owing(PEOPLE.patience - 0.5, "cook")];
    const game = docked([gunner, cook], where);
    expect(sailAway(game)).toEqual([lost(gunner)]);
    expect([game.people, game.ship.hands, game.ship.anchored]).toEqual([[cook], 4, false]);
  });

  it("happens however the anchor comes up, but not while it is down", () => {
    const gunner = owing(PEOPLE.patience);
    const game = docked([gunner]);
    expect(pass(game, 1)).toEqual([]);
    expect(game.people).toHaveLength(1);
    expect(obey(game, { type: "sail", set: 0 })).toEqual([]);
    expect(obey(game, { type: "anchor", down: false })).toEqual([lost(gunner)]);
    // It is up already.
    game.people = [owing(9)];
    expect(sailAway(game)).toEqual([]);
  });

  it("doesn't happen away from a port", () => {
    const { game } = gameByEmptyIsland();
    game.people = [owing(PEOPLE.owed)];
    game.coin = 0;
    expect(sailAway(game)).toEqual([]);
    expect(game.people).toHaveLength(1);
  });

  it("can be put right by selling something first, even with time stopped", () => {
    const gunner = owing(5);
    const game = docked([gunner]);
    game.ship.hold.glow = 3;
    expect(obey(game, { type: "sell", good: "glow", amount: 3 })).toHaveLength(1);
    const coin = game.coin;
    expect(sailAway(game)).toEqual([]);
    expect(game.people).toEqual([gunner]);
    expect(gunner.owed).toBe(0);
    expect(game.coin).toBe(coin - 5 * ROLES.gunner.wage);
  });

  it("never leaves nobody aboard", () => {
    const [gunner, cook] = [owing(9), owing(8, "cook")];
    const game = docked([gunner, cook], "port", 2);
    expect(sailAway(game)).toEqual([lost(gunner)]);
    expect([game.people, game.ship.hands]).toEqual([[cook], 1]);
  });
});

describe("dismissing somebody", () => {
  it("pays what they are owed, and they take a hand with them", () => {
    const { game } = gameInPort();
    const cook = someone("cook");
    game.people = [someone("gunner", { owed: 6.5 }), cook];
    Object.assign(game.ship, { hands: 4 });
    game.coin = 20;
    expect(dismiss(game, "gunner")).toEqual([]);
    expect([game.people, game.ship.hands, game.coin]).toEqual([[cook], 3, 14]);
  });

  it("happens without the coin too, and at home", () => {
    const game = newGame("home");
    anchorHome(game);
    game.people = [someone("gunner", { owed: 9 })];
    game.coin = 4;
    expect(dismiss(game, "gunner")).toEqual([]);
    expect([game.people, game.ship.hands, game.coin]).toEqual([[], 2, 0]);
  });

  it("puts ashore a hand without a name just as well, but never one with", () => {
    const { game } = gameInPort();
    game.people = [someone("cook", { owed: 5 })];
    Object.assign(game.ship, { hands: 3 });
    game.coin = 20;
    const go = (g: Game) => obey(g, { type: "dismiss", role: null });
    expect([go(game), go(game)]).toEqual([[], []]);
    expect([game.people.length, game.ship.hands, game.coin]).toEqual([1, 1, 20]);
    expectRefusal(game, go, "no-hands");
    expectRefusal(crewed([]), go, "not-in-port");
  });

  it("needs a port, and somebody left aboard", () => {
    expectRefusal(crewed([someone("cook")]), (g) => dismiss(g, "cook"), "not-in-port");
    const { game } = gameInPort();
    game.people = [someone("cook")];
    game.ship.hands = 1;
    expectRefusal(game, (g) => dismiss(g, "cook"), "no-hands");
  });

  it("twice, faster than the screen can keep up, costs one hand", () => {
    const { game } = gameInPort();
    game.people = [someone("cook")];
    dismiss(game, "cook");
    expect(dismiss(game, "cook")).toEqual([]);
    expect(game.ship.hands).toBe(2);
  });
});

describe("mourning", () => {
  /** Lose this many hands of `was`, and see who among these was one of them. */
  function lose(game: Game, was: number, hands: number) {
    game.ship.hands = was - hands;
    return mourn(game, was);
  }

  it("each hand lost has the same chance of being each of them", () => {
    const people = [someone("cook"), someone("pilot"), someone("gunner")];
    const gone: Record<string, number> = { cook: 0, pilot: 0, gunner: 0 };
    const game = crewed([]);
    const tries = 3000;
    for (let i = 0; i < tries; i++) {
      game.people = [...people];
      const events = ofType(lose(game, 12, 4), "person-lost");
      expect(events.every((e) => e.how === "fight")).toBe(true);
      for (const { person } of events) gone[person.role] = (gone[person.role] ?? 0) + 1;
      const left = people.filter((p) => !events.some((e) => e.person === p));
      expect(game.people).toEqual(left);
    }
    // Four hands of twelve went, so each of them went a third of the time.
    for (const n of Object.values(gone)) expect(Math.abs(n / tries - 1 / 3)).toBeLessThan(0.04);
  });

  it("never leaves more people than hands", () => {
    const game = crewed([]);
    for (let i = 0; i < 200; i++) {
      game.people = [someone("cook"), someone("pilot"), someone("gunner")];
      expect(lose(game, 5, 4).length).toBeGreaterThanOrEqual(2);
      expect(game.people.length).toBeLessThanOrEqual(1);
    }
    const all = crewed([someone("cook"), someone("pilot")]);
    expect(lose(all, 2, 2)).toHaveLength(2);
  });

  it("asks nothing of chance when nobody was lost, or nobody had a name", () => {
    const game = crewed([someone("cook")]);
    const { s } = game.rng;
    expect(lose(game, 5, 0)).toEqual([]);
    game.people = [];
    expect(lose(game, 5, 3)).toEqual([]);
    expect(game.rng.s).toBe(s);
  });
});

describe("staying aboard", () => {
  const both = () => [someone("cook"), someone("pilot")];

  it("those with names are never put ashore as a garrison", () => {
    const { game, holding } = gameAtHolding();
    game.ship.hands = 4;
    game.people = both();
    expect(spareHands(game)).toBe(2);
    expectRefusal(game, (g) => obey(g, { type: "station", hands: 3 }), "no-hands");
    expect(obey(game, { type: "station", hands: 2 })).toEqual([]);
    expect([game.ship.hands, holding.garrison]).toEqual([2, 3]);
    // Taking hands back aboard is no trouble.
    expect(obey(game, { type: "station", hands: -1 })).toEqual([]);
  });

  it("nor left behind to run an outpost", () => {
    const { game } = gameByEmptyIsland();
    Object.assign(game.ship.hold, CLAIM.outpost);
    game.ship.hands = 2;
    game.people = both();
    const claim = (g: Game) => obey(g, { type: "claim", how: "outpost" });
    expect(claimsHere(game)[0]?.bar).toBe("no-hands");
    expectRefusal(game, claim, "no-hands");
    game.ship.hands = 3;
    expect(ofType(claim(game), "claimed")).toHaveLength(1);
    expect(game.ship.hands).toBe(2);
  });

  it("somebody always stays, named or not", () => {
    expect(spareHands(crewed([], 1))).toBe(0);
    expect(spareHands(crewed([], 3))).toBe(2);
    expect(spareHands(crewed([someone("cook")], 3))).toBe(2);
  });

  it("they are lost with the ship", () => {
    const game = crewed(both());
    loseShip(game, "lost-over-rim");
    expect(game.people).toEqual([]);
    const sunk = crewed(both());
    sunk.ship.hull = 1e-9;
    expect(ofType(run(sunk, 1), "sunk")).toHaveLength(1);
    expect(sunk.people).toEqual([]);
  });
});

describe("what they are good for", () => {
  /** The same ship with and without somebody aboard, given what to look at. */
  const compare = (role: RoleId, trait: TraitId, look: (game: Game) => number) =>
    [[], [someone(role, { trait })]].map((people) => look(crewed(people, 9))) as [number, number];

  it.each(ROLE_IDS)("a %s changes something, and only what it says", (role) => {
    const game = crewed([someone(role, { trait: "noble" })]);
    expect(effectsOf(game)).toEqual({ ...NO_EFFECTS, ...ROLES[role].effects });
  });

  it.each(TRAIT_IDS)("somebody %s changes something, or their pay", (trait) => {
    const { effects, ...rest } = TRAITS[trait];
    const role = ROLES.surgeon.effects;
    const game = crewed([someone("surgeon", { trait })]);
    expect(effectsOf(game)).toEqual({ ...NO_EFFECTS, ...role, ...effects });
    expect(Object.keys(effects).length > 0 || "wage" in rest).toBe(true);
  });

  it("a bosun sails a brig with a quarter fewer hands", () => {
    const { minHands } = HULLS.brig;
    const speed = (hands: number, ...people: Person[]) => handlingOf(crewed(people, hands)).speed;
    const bosun = someone("bosun", { trait: "noble" });
    const fewer = Math.round(minHands * 0.75);
    expect(speed(fewer, bosun)).toBe(speed(minHands));
    expect(speed(fewer)).toBeLessThan(speed(minHands));
    expect(speed(fewer - 1, bosun)).toBeLessThan(speed(minHands));
  });

  it("a pilot sails closer to the wind and turns sooner", () => {
    const { turn, noSail } = ROLES.pilot.effects;
    const [plain, piloted] = [[], [someone("pilot", { trait: "noble" })]].map((people) =>
      handlingOf(crewed(people, 9)),
    ) as [ReturnType<typeof handlingOf>, ReturnType<typeof handlingOf>];
    expect([plain.noSail, piloted.noSail]).toEqual([NO_SAIL, NO_SAIL + noSail]);
    expect(piloted.turn / plain.turn).toBeCloseTo(turn);
  });

  it("a cook makes the provisions last", () => {
    const [plain, cooked] = [[], [someone("cook", { trait: "noble" })]].map((people) => {
      const game = crewed(people, 26, 100);
      game.ship.hold.provisions = 60;
      // Meals are only worked out on slow steps, so go from one to the next.
      for (let i = 0; i < ticksIn(2) / STEP; i++) {
        game.tick += STEP - 1;
        run(game, 1);
      }
      return 60 - game.ship.hold.provisions;
    }) as [number, number];
    const most = 26 * CREW.eats * 2;
    expect(plain).toBe(Math.floor(most));
    expect(cooked).toBe(Math.floor(most * ROLES.cook.effects.appetite));
  });

  it("a forager gathers faster, and sites mind less", () => {
    const visit = (...people: Person[]) => {
      const game = newGame("forage");
      const site = siteOf(game, "fibre");
      anchorAt(game, site);
      Object.assign(game, { people, coin: 100 });
      run(game, 1, [{ type: "work", on: true }]);
      while (game.ship.hold.fibre < 3) run(game, 1);
      return { ticks: game.tick, unease: site.unease };
    };
    const [plain, helped] = [visit(), visit(someone("forager", { trait: "noble" }))];
    const { gather, unease } = ROLES.forager.effects;
    expect(plain.ticks / helped.ticks).toBeCloseTo(gather, 1);
    expect(plain.unease).toBeCloseTo(3 / UNEASE.patience.easy);
    expect(helped.unease / plain.unease).toBeCloseTo(unease);
  });

  it("somebody sharp sees islands from farther off", () => {
    const seen = (...people: Person[]) => {
      const game = gameAt({ x: 0, y: 0 });
      const [island] = game.world.islands.filter((i) => i.id !== game.home);
      if (!island) throw new Error("no island");
      game.world.islands = [island, islandById(game.world, game.home)];
      game.world.ports = [];
      game.domains = []; // No foreign coasts remain on the two-island chart.
      game.people = people;
      Object.assign(island, { x: SIGHT.island * 1.04 + island.reach, y: 0, seen: false });
      run(game, STEP);
      return island.seen;
    };
    expect([seen(), seen(someone("cook", { trait: "sharp" }))]).toEqual([false, true]);
  });

  it("an anvil takes up room, and folding makes some", () => {
    const [plain, anvil] = compare("cook", "heavy", capacity);
    expect(anvil - plain).toBe(TRAITS.heavy.effects.hold);
    const [, tidy] = compare("cook", "tidy", capacity);
    expect(tidy - plain).toBe(TRAITS.tidy.effects.hold);
  });

  it("somebody in a hurry makes the ship faster", () => {
    const [plain, swift] = compare("cook", "swift", (g) => handlingOf(g).speed);
    expect(swift / plain).toBeCloseTo(TRAITS.swift.effects.speed);
  });
});
