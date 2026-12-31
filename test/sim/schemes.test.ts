import { describe, expect, it } from "vitest";
import { POWERS, type PowerId, REALM, RIVALRY, SCHEMES } from "../../src/content/powers";
import { mostOn, priceOf, usualOn } from "../../src/sim/fleets";
import type { Game } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { domainOn } from "../../src/sim/holdings";
import { powerOf, targetsAmong } from "../../src/sim/powers";
import { militiaOf } from "../../src/sim/raids";
import { landOf, regionOf } from "../../src/sim/regions";
import { warLevel } from "../../src/sim/rivalry";
import { ticksIn } from "../../src/sim/state";
import type { Island } from "../../src/sim/world";
import { fresh } from "../helpers/fresh";
import { afloat, emptyRealm, errands, give, islandsWith, thoughts, war } from "../helpers/powers";
import { hold } from "../helpers/upkeep";

const empty = fresh(() => emptyRealm());

/** Islands from the nearest to this one outward, itself left out. */
function around(game: Game, island: Island): Island[] {
  const { regions, islands } = game.world;
  const outer = islands.filter((i) => i !== island && regions[i.region]?.ring !== "hub");
  return outer.toSorted((a, b) => dist(a, island) - dist(b, island));
}

/** One power with one island, in the middle of a planet that is otherwise free. */
function alone(id: PowerId, ring: "easy" | "middling" | "hard" = "middling") {
  const game = empty();
  const seat = islandsWith(game, ring, false)[0] as Island;
  give(game, id, seat.id, 10);
  return { game, seat, near: around(game, seat) };
}

const isPort = (game: Game, island: number) => game.world.ports.some((p) => p.island === island);

describe("settling", () => {
  it("is done on empty islands within reach, and paid for", () => {
    const { game, seat, near } = alone("attendants");
    const all = thoughts(game, "attendants").filter((t) => t.fleet?.why === "settle");
    expect(all.length).toBeGreaterThan(20);
    for (const { fleet, power } of all) {
      const to = fleet?.to ?? -1;
      expect(isPort(game, to)).toBe(false);
      expect(dist(landOf(game, to), seat)).toBeLessThanOrEqual(REALM.reach);
      expect(fleet?.from).toBe(seat.id);
      expect(power.coin).toBeLessThan(1000 - priceOf("attendants", fleet?.strength ?? 0));
    }
    // Any near one more often than any far one.
    const bare = near.filter((i) => !isPort(game, i.id) && dist(i, seat) < REALM.reach);
    const often = (some: Island[]) =>
      all.filter((t) => some.some((i) => i.id === t.fleet?.to)).length / some.length;
    const close = (i: Island) => dist(i, seat) < REALM.reach / 2;
    expect(often(bare.filter(close))).toBeGreaterThan(often(bare.filter((i) => !close(i))) * 1.5);
  });

  it("leaves alone whatever anybody has, and wherever it is going already", () => {
    const { game, near } = alone("attendants");
    const bare = near.filter((i) => !isPort(game, i.id));
    const [first, second, third, ...rest] = bare as [Island, Island, Island, ...Island[]];
    hold(game, first.id);
    give(game, "salvage", second.id);
    afloat(game, { by: "attendants", why: "settle", to: third.id });
    const went = thoughts(game, "attendants").map((t) => t.fleet?.to);
    for (const { id } of [first, second, third]) expect(went).not.toContain(id);
    expect(went.some((to) => rest.some((i) => i.id === to))).toBe(true);
  });

  it("stays out of the player's home region even after the old grace period", () => {
    const game = empty();
    const home = landOf(game, game.home);
    const [seat] = around(game, home);
    if (!seat) throw new Error("no islands");
    for (const { id } of around(game, home).slice(1))
      if (regionOf(game, id) !== home.region) give(game, "salvage", id);
    give(game, "unmoored", seat.id);
    const came = (day: number) => {
      game.tick = ticksIn(day);
      const all = thoughts(game, "unmoored", 60);
      return errands(all, "settle") + errands(all, "attack");
    };
    expect(came(REALM.polite - 0.1)).toBe(0);
    expect(came(REALM.polite)).toBe(0);
    expect(came(200)).toBe(0);
  });

  it("stops when another island would cost more to run than it brings in", () => {
    const { game } = alone("attendants");
    const before = errands(thoughts(game, "attendants"), "settle");
    for (const { id } of islandsWith(game, "hard", false).slice(0, 60))
      give(game, "attendants", id);
    expect(before).toBeGreaterThan(20);
    expect(errands(thoughts(game, "attendants", 40), "settle")).toBe(0);
  });
});

describe("attacking", () => {
  /** A power with an island next to one of another's. */
  const facing = (id: PowerId, them: PowerId, strength = 4) => {
    const { game, near } = alone(id);
    const [theirs] = near.filter((i) => !isPort(game, i.id));
    if (!theirs) throw new Error("no neighbour");
    give(game, them, theirs.id, strength);
    return { game, theirs: theirs.id };
  };
  const at = (game: Game, id: PowerId, island: number, times = 400) =>
    thoughts(game, id, times).filter((t) => t.fleet?.to === island && t.fleet.why === "attack");

  it("is for enemies, and not for anybody else", () => {
    const { game, theirs } = facing("unmoored", "salvage");
    expect(at(game, "unmoored", theirs)).toHaveLength(0);
    war(game, "unmoored", "salvage");
    expect(at(game, "unmoored", theirs).length).toBeGreaterThan(5);
  });

  it("is for free ports too, in enough strength to have a chance", () => {
    const { game } = alone("unmoored");
    const all = thoughts(game, "unmoored").filter((t) => t.fleet?.why === "attack");
    expect(all.length).toBeGreaterThan(20);
    for (const { fleet } of all) {
      expect(isPort(game, fleet?.to ?? -1)).toBe(true);
      const militia = militiaOf(game, fleet?.to ?? -1);
      expect(fleet?.strength).toBeGreaterThanOrEqual(militia * SCHEMES.dares);
    }
  });

  it("wants free ports less in easier seas", () => {
    const { easy, middling, hard } = SCHEMES.free;
    expect(easy).toBeLessThan(middling);
    expect(middling).toBeLessThan(hard);
    const { game } = alone("unmoored", "easy");
    const [port] = islandsWith(game, "easy", true);
    const often = () => at(game, "unmoored", port?.id ?? -1).length;
    const before = often();
    // The same port, in hard waters, where it is better defended as well.
    const region = game.world.regions[port?.region ?? -1];
    if (region) region.difficulty = 5;
    expect(often()).toBeGreaterThan(before + 5);
  });

  it("counts a patrol among the defenders", () => {
    const { game, theirs } = facing("unmoored", "salvage");
    war(game, "unmoored", "salvage");
    const [before] = at(game, "unmoored", theirs);
    expect(before?.fleet?.strength).toBeCloseTo(4 * SCHEMES.force);
    const lands = game.tick + ticksIn(2);
    afloat(game, { by: "salvage", why: "patrol", to: theirs, strength: 2, lands });
    const [after] = at(game, "unmoored", theirs);
    expect(after?.fleet?.strength).toBeCloseTo(6 * SCHEMES.force);
  });

  it("is less tempting the stronger they are, and not tried when it can't be paid for", () => {
    const weak = facing("unmoored", "salvage", 4);
    const strong = facing("unmoored", "salvage", 40);
    for (const { game } of [weak, strong]) war(game, "unmoored", "salvage");
    const many = at(weak.game, "unmoored", weak.theirs).length;
    expect(at(strong.game, "unmoored", strong.theirs).length).toBeLessThan(many * 0.7);
    powerOf(weak.game, "unmoored").coin = priceOf("unmoored", 3.9);
    expect(at(weak.game, "unmoored", weak.theirs)).toHaveLength(0);
  });

  it("is aimed at the weak by those who prey", () => {
    // The same two neighbours for each: one with nobody on the walls, and one as usual.
    const share = (id: PowerId) => {
      const { game, near } = alone(id);
      const free = near.filter((i) => !isPort(game, i.id));
      const [weak, usual] = free as [Island, Island];
      Object.assign(usual, { x: weak.x, y: weak.y });
      give(game, "bureau", weak.id, 0);
      give(game, "bureau", usual.id, usualOn(game, id, usual.id));
      war(game, id, "bureau");
      const [a, b] = [at(game, id, weak.id, 500).length, at(game, id, usual.id, 500).length];
      return a / (a + b);
    };
    expect(share("salvage")).toBeGreaterThan(share("attendants") + 0.05);
  });

  /** Give a power so many islands far away that one more, if it has no harbour, isn't worth having. */
  const sated = (game: Game, id: PowerId, times: number) => {
    const { islands, regions } = game.world;
    const seat = landOf(game, powerOf(game, id).seat ?? -1);
    const far = islands.filter((i) => regions[i.region]?.ring !== "hub" && !isPort(game, i.id));
    far.sort((a, b) => dist(b, seat) - dist(a, seat));
    for (const i of far.slice(0, times)) give(game, id, i.id, 100);
  };

  it("is still worth it for a harbour when no other island is", () => {
    const { game } = alone("attendants");
    sated(game, "attendants", 35);
    // Keep the same treasury per island as at the start. Even with the
    // money to settle anywhere in reach, only harbours pay for themselves.
    powerOf(game, "attendants").coin *= game.domains.length;
    const all = thoughts(game, "attendants", 200);
    expect(errands(all, "settle")).toBe(0);
    expect(errands(all, "attack")).toBeGreaterThan(5);
    for (const { fleet } of all)
      if (fleet?.why === "attack") expect(isPort(game, fleet.to)).toBe(true);
  });

  it("is worth it for its own sake in a war, even with too much already", () => {
    const { game, theirs } = facing("unmoored", "salvage");
    sated(game, "unmoored", 70);
    war(game, "unmoored", "salvage");
    give(game, "salvage", theirs);
    expect(at(game, "unmoored", theirs).length).toBeGreaterThan(5);
  });

  it("is more for an enemy's harbour than for a free one just as strong", () => {
    const { game, seat } = alone("unmoored");
    const [free, theirs] = islandsWith(game, "middling", true).map((i) => i.id) as [number, number];
    for (const id of [free, theirs]) Object.assign(landOf(game, id), { x: seat.x, y: seat.y });
    game.world.ports = game.world.ports.filter((p) => p.island === free || p.island === theirs);
    give(game, "salvage", theirs, militiaOf(game, free));
    war(game, "unmoored", "salvage");
    const often = [theirs, free].map((id) => at(game, "unmoored", id, 1000).length);
    expect(often[1]).toBeGreaterThan(0);
    expect(often[0]).toBeGreaterThan((often[1] ?? 0) * 3);
  });

  it("is never a plain fleet to a harbour of the player's, which is for a raid", () => {
    const { game } = alone("unmoored");
    const [first] = thoughts(game, "unmoored").filter((t) => t.fleet?.why === "attack");
    const port = first?.fleet?.to ?? -1;
    hold(game, port);
    expect(at(game, "unmoored", port)).toHaveLength(0);
  });

  it("never takes the last free port near the hub", () => {
    const { game } = alone("unmoored", "easy");
    const ports = islandsWith(game, "easy", true).map((i) => i.id);
    const home = regionOf(game, game.home);
    for (const { island } of game.world.ports)
      if (regionOf(game, island) === home) give(game, "attendants", island);
    const [last, next, ...rest] = ports as [number, number, ...number[]];
    Object.assign(landOf(game, last), {
      ...landOf(game, powerOf(game, "unmoored").seat ?? -1),
      id: last,
    });
    for (const island of [...rest]) give(game, "attendants", island);
    expect(at(game, "unmoored", last).length).toBeGreaterThan(5);
    give(game, "attendants", next);
    expect(at(game, "unmoored", last)).toHaveLength(0);
  });
});

describe("guarding", () => {
  const strengthened = (game: Game, id: PowerId, times = 400) =>
    thoughts(game, id, times).flatMap(({ game: after, power }) =>
      game.domains
        .filter((d) => d.by === id && (domainOn(after, d.island)?.strength ?? 0) > d.strength)
        .map((d) => ({
          island: d.island,
          by: (domainOn(after, d.island)?.strength ?? 0) - d.strength,
          paid: 1000 - power.coin,
        })),
    );

  it("makes the weakest island stronger, for coin", () => {
    const { game, near } = alone("bureau");
    const [a, b] = near.filter((i) => i.region === near[0]?.region) as [Island, Island];
    give(game, "bureau", a.id, 5);
    give(game, "bureau", b.id, 1);
    const done = strengthened(game, "bureau");
    expect(done.length).toBeGreaterThan(20);
    for (const { island, by, paid } of done) {
      expect(island).toBe(b.id);
      expect(by).toBeCloseTo(usualOn(game, "bureau", b.id) * SCHEMES.wall);
      expect(paid).toBe(priceOf("bureau", by));
    }
  });

  it("looks first to one that is threatened, and most in a war", () => {
    const { game, near, seat } = alone("bureau");
    const far = near.find((i) => dist(i, seat) > 3 * REALM.reach) as Island;
    const [neighbour] = around(game, far).filter((i) => i.region === far.region) as [Island];
    game.domains = [];
    give(game, "bureau", seat.id, 26);
    give(game, "bureau", near[0]?.id ?? -1, 4);
    give(game, "bureau", far.id, 5);
    give(game, "salvage", neighbour.id);
    Object.assign(neighbour, { x: far.x + 1000, y: far.y });
    const quiet = strengthened(game, "bureau");
    expect(new Set(quiet.map((d) => d.island))).toEqual(new Set([far.id]));
    war(game, "bureau", "salvage");
    expect(strengthened(game, "bureau").length).toBeGreaterThan(quiet.length);
  });

  it("counts the player's islands among the threats", () => {
    const { game, near, seat } = alone("bureau");
    const far = near.find((i) => dist(i, seat) > 3 * REALM.reach) as Island;
    const [neighbour] = around(game, far).filter((i) => i.region === far.region) as [Island];
    game.domains = [];
    give(game, "bureau", seat.id, 26);
    give(game, "bureau", near[0]?.id ?? -1, 4);
    give(game, "bureau", far.id, 5);
    Object.assign(neighbour, { x: far.x + 1000, y: far.y });
    const before = strengthened(game, "bureau").filter((d) => d.island === far.id);
    hold(game, neighbour.id);
    const beside = strengthened(game, "bureau").filter((d) => d.island === far.id);
    expect(beside.length).toBeGreaterThan(before.length);
    powerOf(game, "bureau").terms.kind = "war";
    const after = strengthened(game, "bureau").filter((d) => d.island === far.id);
    expect(after.length).toBeGreaterThan(beside.length);
  });

  it("stops at the most an island can have, which is more at a seat", () => {
    const { game, seat, near } = alone("bureau");
    const other = near[0]?.id ?? -1;
    const bureau = powerOf(game, "bureau");
    const most = usualOn(game, "bureau", other) * REALM.most;
    expect(mostOn(game, bureau, other)).toBeCloseTo(most);
    expect(mostOn(game, bureau, seat.id)).toBeCloseTo(
      usualOn(game, "bureau", seat.id) * REALM.most * REALM.seat,
    );
    give(game, "bureau", seat.id, mostOn(game, bureau, seat.id));
    give(game, "bureau", other, most - 0.5);
    const done = strengthened(game, "bureau");
    expect(done.length).toBeGreaterThan(0);
    for (const { island, by } of done) {
      expect(island).toBe(other);
      expect(by).toBeCloseTo(0.5);
    }
    give(game, "bureau", other, most);
    expect(strengthened(game, "bureau")).toEqual([]);
  });

  it("never sends a patrol through home to a weak island", () => {
    const { game, seat, near } = alone("bureau");
    const [weak] = near;
    if (!weak) throw Error("Missing island");
    give(game, "bureau", seat.id, 100);
    give(game, "bureau", weak.id, 1);
    Object.assign(seat, { x: 11000, y: -39000 });
    Object.assign(weak, { x: 11200, y: -39000 });
    const patrols = () => errands(thoughts(game, "bureau", 80), "patrol");
    expect(patrols()).toBeGreaterThan(0);
    weak.x = -11200;
    expect(patrols()).toBe(0);
  });

  it("can also be a patrol, there and thereabouts for some days", () => {
    const { game } = alone("bureau");
    const all = thoughts(game, "bureau").filter((t) => t.fleet?.why === "patrol");
    expect(all.length).toBeGreaterThan(5);
    for (const { fleet, game: after } of all)
      expect((fleet?.lands ?? 0) - after.tick).toBeGreaterThanOrEqual(ticksIn(1));
  });
});

describe("trading", () => {
  it("is with any port that would let it in, and not an enemy's", () => {
    const { game } = alone("salvage");
    const [theirs, shut] = game.world.ports.map((p) => p.island) as [number, number];
    game.world.ports = game.world.ports.slice(0, 3);
    give(game, "bureau", theirs);
    give(game, "unmoored", shut);
    war(game, "salvage", "unmoored");
    const trips = () =>
      new Set(
        thoughts(game, "salvage", 300)
          .filter((t) => t.fleet?.why === "trade")
          .map((t) => t.fleet?.to),
      );
    const third = game.world.ports[2]?.island;
    expect(trips()).toEqual(new Set([theirs, third, game.home]));
    // Nor with the player, in a war.
    hold(game, theirs);
    powerOf(game, "salvage").terms.kind = "war";
    expect(trips()).toEqual(new Set([third]));
  });
});

describe("a decision", () => {
  it("is for something it can afford, and nothing at all without coin", () => {
    const { game, near } = alone("unmoored");
    give(game, "salvage", near[0]?.id ?? -1);
    war(game, "unmoored", "salvage");
    const { domains } = game;
    for (const coin of [0, 9, 40, 90]) {
      powerOf(game, "unmoored").coin = coin;
      for (const { power, fleet, game: after } of thoughts(game, "unmoored", 80)) {
        expect(power.coin).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(power.coin)).toBe(true);
        if (coin === 0) expect([fleet, after.domains]).toEqual([null, domains]);
      }
    }
  });

  it("is quite often to do nothing, whatever there is to do", () => {
    const { game } = alone("attendants");
    const idle = thoughts(game, "attendants").filter(
      (t) => t.power.coin === 1000 && t.events.length === 0,
    );
    expect(idle.length).toBeGreaterThan(20);
    expect(idle.length).toBeLessThan(200);
  });

  it("sends nobody when everybody is out already", () => {
    const { game, seat } = alone("unmoored");
    const lands = game.tick + ticksIn(1);
    const sail = () => afloat(game, { by: "unmoored", why: "trade", to: seat.id, lands });
    for (let i = 1; i < REALM.fleets; i++) sail();
    // Others' don't count.
    afloat(game, { by: "salvage", why: "trade", to: seat.id, lands });
    expect(thoughts(game, "unmoored", 50).some((t) => t.fleet)).toBe(true);
    sail();
    expect(thoughts(game, "unmoored", 50).some((t) => t.fleet)).toBe(false);
  });

  it("follows the power's temper", () => {
    const count = (id: PowerId, why: "attack" | "settle" | "trade") =>
      errands(thoughts(alone(id).game, id, 300), why);
    expect(count("unmoored", "attack")).toBeGreaterThan(count("attendants", "attack") * 1.5);
    expect(count("attendants", "settle")).toBeGreaterThan(count("unmoored", "settle") * 1.2);
    expect(count("salvage", "trade")).toBeGreaterThan(count("unmoored", "trade") * 1.5);
  });
});

describe("going to war", () => {
  const cross = (view: number, id: PowerId = "attendants", strength = 10) => {
    const { game, near } = alone(id);
    give(game, "bureau", near[0]?.id ?? -1, strength);
    powerOf(game, id).toward.bureau = view;
    return game;
  };
  const declared = (game: Game, id: PowerId = "attendants") =>
    thoughts(game, id).filter((t) => t.events.some((e) => e.type === "powers-war"));

  it("takes a low enough opinion, and somebody within reach", () => {
    expect(declared(cross(RIVALRY.war + 1))).toHaveLength(0);
    expect(declared(cross(RIVALRY.war - 1)).length).toBeGreaterThan(10);
    const game = cross(-100);
    const [theirs] = game.domains.filter((d) => d.by === "bureau");
    const seat = landOf(game, powerOf(game, "attendants").seat ?? -1);
    Object.assign(landOf(game, theirs?.island ?? -1), { x: -seat.x, y: -seat.y });
    expect(declared(game)).toHaveLength(0);
  });

  it("is both ways, announced once, and no surprise to anybody's opinion", () => {
    const [first] = declared(cross(-60));
    if (!first) throw new Error("no war");
    expect(first.events).toEqual([{ type: "powers-war", between: ["attendants", "bureau"] }]);
    expect(first.power.wars).toEqual(["bureau"]);
    expect(powerOf(first.game, "bureau").wars).toEqual(["attendants"]);
    expect(first.power.toward.bureau).toBe(-60);
    expect(powerOf(first.game, "bureau").toward.attendants).toBe(RIVALRY.war);
    // Once is enough.
    expect(declared(first.game)).toHaveLength(0);
  });

  it("is likelier the worse the opinion, and less likely with a war on already", () => {
    const often = (view: number, busy = false) => {
      const game = cross(view);
      if (busy) war(game, "attendants", "unmoored");
      return declared(game).length;
    };
    expect(often(-95)).toBeGreaterThan(often(-51) * 1.4);
    expect(often(-95, true)).toBeLessThan(often(-95) * 0.85);
  });

  it("needs less of a reason against the weak, for those who prey", () => {
    expect(warLevel(1, 10, 10)).toBe(RIVALRY.war);
    expect(warLevel(1, 10, 20)).toBe(RIVALRY.war);
    expect(warLevel(1, 10, 5)).toBe(RIVALRY.war + RIVALRY.prey / 2);
    const view = RIVALRY.war + RIVALRY.prey;
    expect(declared(cross(view, "salvage", 1), "salvage").length).toBeGreaterThan(10);
    expect(declared(cross(view, "salvage", 10), "salvage")).toHaveLength(0);
    expect(declared(cross(view, "attendants", 1))).toHaveLength(0);
  });
});

describe("the player's islands", () => {
  /** A power with the player for a neighbour, who has this many islands. */
  const beside = (id: PowerId, islands: number = REALM.modest) => {
    const { game, near } = alone(id);
    const mine = near.filter((i) => !isPort(game, i.id)).slice(0, islands);
    const holdings = mine.map((i) => hold(game, i.id, { garrison: 3, rested: 0 }));
    return { game, power: powerOf(game, id), holdings };
  };
  const found = (game: Game, id: PowerId) => targetsAmong(game, powerOf(game, id));

  it("are wanted in a war, or by a power that preys, and never under a pact or a truce", () => {
    const wanted = (id: PowerId, kind: "peace" | "truce" | "pact" | "war") => {
      const { game, power } = beside(id);
      power.terms.kind = kind;
      return found(game, id).length;
    };
    for (const id of ["salvage", "unmoored"] as const) expect(wanted(id, "peace")).toBe(3);
    for (const id of ["bureau", "attendants"] as const) expect(wanted(id, "peace")).toBe(0);
    for (const id of Object.keys(POWERS) as PowerId[]) {
      expect(wanted(id, "war")).toBe(3);
      expect(wanted(id, "truce") + wanted(id, "pact")).toBe(0);
    }
  });

  it("are spared in peace by a power that preys, once it likes the player enough, but not in a war", () => {
    const { game, power } = beside("salvage");
    power.view = SCHEMES.spares - 1;
    expect(found(game, "salvage")).toHaveLength(3);
    power.view = SCHEMES.spares;
    expect(found(game, "salvage")).toEqual([]);
    power.terms.kind = "war";
    expect(found(game, "salvage")).toHaveLength(3);
  });

  it("are spared in peace by a power that preys while either pays the other", () => {
    for (const by of ["you", "them"] as const) {
      const { game, power } = beside("salvage");
      power.terms.tribute = { by, coin: 3, until: game.tick + 1000 };
      expect(found(game, "salvage")).toEqual([]);
    }
  });

  it("are wanted for their own sake in a war, and only then, by a power with too much already", () => {
    const { game, power } = beside("unmoored");
    const far = islandsWith(game, "hard", false).filter(
      (i) => !game.holdings.some((h) => h.island === i.id),
    );
    for (const { id } of far.slice(0, 70)) give(game, "unmoored", id);
    expect(found(game, "unmoored")).toEqual([]);
    power.terms.kind = "war";
    expect(found(game, "unmoored")).toHaveLength(3);
  });

  it("are left alone until there are enough of them", () => {
    expect(found(beside("salvage", REALM.modest - 1).game, "salvage")).toEqual([]);
  });

  it("are wanted more when weak, unhappy or near, and not when somebody is coming", () => {
    const { game, holdings } = beside("unmoored");
    const [one, other, third] = holdings as [
      (typeof holdings)[0],
      (typeof holdings)[0],
      (typeof holdings)[0],
    ];
    // The two in one place, and alike.
    const place = () => {
      const { x, y } = landOf(game, one.island);
      Object.assign(landOf(game, other.island), { x, y });
    };
    place();
    const weight = (island: number) =>
      found(game, "unmoored").find((t) => t.holding.island === island)?.weight ?? 0;
    expect(weight(one.island)).toBeCloseTo(weight(other.island));
    one.stage = "raids";
    other.stage = "raids";
    other.garrison = 5;
    expect(weight(one.island)).toBeGreaterThan(weight(other.island));
    Object.assign(one, { stage: "unrest", garrison: 5 });
    expect(weight(one.island)).toBeGreaterThan(weight(other.island));
    one.stage = "raids";
    const seat = landOf(game, powerOf(game, "unmoored").seat ?? -1);
    Object.assign(landOf(game, one.island), { x: seat.x + 500, y: seat.y });
    Object.assign(landOf(game, other.island), { x: seat.x + 3000, y: seat.y });
    expect(weight(one.island)).toBeGreaterThan(weight(other.island));
    one.raid = { lands: game.tick + 100, strength: 3 };
    other.rested = game.tick + 1;
    expect(found(game, "unmoored").map((t) => t.holding)).toEqual([third]);
  });

  it("are met with enough strength, that it can pay for", () => {
    const { game, power, holdings } = beside("unmoored");
    const [first] = found(game, "unmoored");
    expect(first?.holding).toBe(holdings[0]);
    // Three hands, and islanders who would rather it was you.
    expect(first?.strength).toBeCloseTo(4 * SCHEMES.force);
    power.coin = 5;
    expect(found(game, "unmoored")).toEqual([]);
  });

  it("don't include home, nor the waters around it even at war", () => {
    const { game } = beside("unmoored");
    const home = landOf(game, game.home);
    const close = around(game, home).filter((i) => i.region === home.region && !isPort(game, i.id));
    game.holdings = [];
    for (const { id } of close.slice(0, 3)) hold(game, id, { rested: 0 });
    Object.assign(landOf(game, powerOf(game, "unmoored").seat ?? -1), { x: home.x, y: home.y });
    expect(found(game, "unmoored")).toEqual([]);
    game.tick = ticksIn(REALM.polite) - 1;
    expect(found(game, "unmoored")).toEqual([]);
  });
});
