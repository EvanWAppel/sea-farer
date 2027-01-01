import { describe, expect, it } from "vitest";
import { DEALS, OPINION, POWER_IDS, type PowerId, TREATY, VIEW } from "../../src/content/powers";
import {
  bePaidPrice,
  launchAt,
  mightOf,
  offend,
  payPrice,
  playersMight,
  please,
  standing,
} from "../../src/sim/dealings";
import { type Game, obey } from "../../src/sim/game";
import { powerOf } from "../../src/sim/powers";
import { landOf } from "../../src/sim/regions";
import { parseSave, writeSave } from "../../src/sim/save";
import { type Demand, type Holding, type Proposal, refuse, ticksIn } from "../../src/sim/state";
import { agreed, atWar, foes, neighbours, passTime, SLOW, viewOf } from "../helpers/dealings";
import { ofType } from "../helpers/game";
import { hold, islandsIn } from "../helpers/upkeep";

const views = (game: Game) => game.powers.map((p) => p.view);
const propose = (game: Game, to: PowerId, what: Proposal) =>
  obey(game, { type: "propose", to, what });
const gift = (game: Game, to: PowerId, coin: number) => obey(game, { type: "gift", to, coin });
const declare = (game: Game, on: PowerId) => obey(game, { type: "declare", on });
const answer = (game: Game, to: PowerId, yes: boolean) => obey(game, { type: "answer", to, yes });
const sound = (game: Game) => expect(parseSave(writeSave(game))).toEqual(game);

/** Make the player this many times as mighty as a power. */
function outweigh(game: Game, by: PowerId, times: number): void {
  const mine = game.domains.filter((d) => d.by === by);
  for (const domain of mine) domain.strength = playersMight(game) / times / mine.length;
}

function envoy(game: Game, from: PowerId, wants: Partial<Demand>): void {
  const until = game.tick + ticksIn(TREATY.waits);
  powerOf(game, from).wants = { what: "tribute", coin: 0, until, ...wants };
}

describe("what a power thinks of the player", () => {
  it("moves by what is done, and its enemies' the other way by a share of it", () => {
    const game = neighbours();
    foes(game, "bureau", "unmoored");
    offend(game, "bureau", 20);
    expect(views(game)).toEqual([-20, 0, 20 * OPINION.enemies, 0]);
    please(game, "unmoored", 10);
    expect(viewOf(game, "unmoored")).toBeCloseTo(20 * OPINION.enemies + 10);
    expect(viewOf(game, "bureau")).toBeCloseTo(-20 - 10 * OPINION.enemies);
  });

  it("never goes past either end", () => {
    const game = neighbours();
    foes(game, "bureau", "unmoored");
    offend(game, "bureau", 1000);
    expect(views(game)).toEqual([-VIEW.most, 0, VIEW.most, 0]);
    please(game, "bureau", 1000);
    expect(views(game)).toEqual([VIEW.most, 0, -VIEW.most, 0]);
  });

  it("drifts slowly back to where it started, from either side", () => {
    const game = neighbours(0);
    for (const power of game.powers) power.view = 90;
    powerOf(game, "salvage").view = -90;
    passTime(game, 10);
    for (const { id, view } of game.powers) {
      const from = id === "salvage" ? -90 : 90;
      const share = (view - VIEW.starts[id]) / (from - VIEW.starts[id]);
      expect(share, id).toBeCloseTo((1 - OPINION.fades) ** 10, 1);
    }
  });

  it("gets worse with every region the player controls past the first few", () => {
    const settled = (regions: number) => {
      const game = neighbours(0);
      game.domains = game.domains.slice(0, 4);
      const free = game.world.regions.filter(
        (r) =>
          islandsIn(game, r.id).length >= 3 &&
          !game.domains.some((d) => islandsIn(game, r.id).includes(d.island)),
      );
      for (const { id } of free.slice(0, regions))
        for (const island of islandsIn(game, id).slice(0, 3)) hold(game, island, { garrison: 9 });
      for (const power of game.powers) power.view = VIEW.starts[power.id];
      passTime(game, 3);
      return VIEW.starts.bureau - viewOf(game, game.domains[0]?.by ?? "bureau");
    };
    const { free, each } = OPINION.crowd;
    expect(settled(free - 1)).toBeCloseTo(0);
    expect(settled(free + 2)).toBeCloseTo(3 * 2 * each, 0);
    expect(settled(free + 8)).toBeGreaterThan(settled(free + 2) * 3);
  });
});

describe("a gift", () => {
  it("is coin for opinion, and less of it the better they think of you already", () => {
    const game = neighbours();
    const rises = [1, 2, 3].map(() => {
      const before = viewOf(game, "salvage");
      expect(gift(game, "salvage", 100)).toEqual([
        { type: "answered", power: "salvage", to: "gift", yes: true },
      ]);
      return viewOf(game, "salvage") - before;
    });
    expect(rises).toEqual(rises.toSorted((a, b) => b - a));
    expect(rises[0]).toBeGreaterThan(5);
    expect(rises[2]).toBeLessThan((rises[0] as number) * 0.85);
    expect([game.coin, powerOf(game, "salvage").coin]).toEqual([700, 800]);
  });

  it("is worth the same in one go or many", () => {
    const [once, often] = [neighbours(), neighbours()];
    gift(once, "bureau", 200);
    for (let i = 0; i < 20; i++) gift(often, "bureau", 10);
    expect(viewOf(often, "bureau")).toBeCloseTo(viewOf(once, "bureau"), 6);
  });

  it("is taken in a war as well, and however lately they have answered", () => {
    const game = neighbours();
    atWar(game, "bureau");
    powerOf(game, "bureau").hears = game.tick + 100;
    gift(game, "bureau", 50);
    expect(viewOf(game, "bureau")).toBeGreaterThan(0);
  });

  it("has to be coin that there is", () => {
    const game = neighbours();
    for (const coin of [1001, 0, -50, Number.NaN])
      expect(gift(game, "bureau", coin), `${coin}`).toEqual(refuse("no-coin"));
    expect([game.coin, viewOf(game, "bureau")]).toEqual([1000, 0]);
  });

  it("needs somebody to take it", () => {
    const game = neighbours();
    game.domains = game.domains.filter((d) => d.by !== "bureau");
    expect(gift(game, "bureau", 5)).toEqual(refuse("not-now"));
  });
});

describe("a truce", () => {
  it("is agreed when the war goes badly for them, and not when they are winning", () => {
    const game = neighbours();
    atWar(game, "bureau");
    powerOf(game, "bureau").view = -50;
    outweigh(game, "bureau", 1);
    expect(standing(game, "bureau", "truce")).toBe("cool");
    outweigh(game, "bureau", 4);
    expect(standing(game, "bureau", "truce")).toBeNull();
    powerOf(game, "bureau").view = 0;
    outweigh(game, "bureau", 1 / 4);
    expect(standing(game, "bureau", "truce")).toBe("winning");
  });

  it("is easier to have when they are fighting others, or like you", () => {
    const game = neighbours();
    atWar(game, "bureau");
    outweigh(game, "bureau", 1);
    powerOf(game, "bureau").view = -50;
    foes(game, "bureau", "salvage");
    expect(standing(game, "bureau", "truce")).toBeNull();
    powerOf(game, "bureau").wars = [];
    powerOf(game, "bureau").view = -20;
    expect(standing(game, "bureau", "truce")).toBeNull();
  });

  it("starts at once, lasts its days, and ends in peace", () => {
    const game = neighbours();
    atWar(game, "bureau");
    expect(propose(game, "bureau", "truce")).toEqual([
      { type: "answered", power: "bureau", to: "truce", yes: true },
      { type: "terms", power: "bureau", kind: "truce", by: "you" },
    ]);
    const until = game.tick + ticksIn(TREATY.truce);
    expect(powerOf(game, "bureau").terms).toEqual({ kind: "truce", until, tribute: null });
    sound(game);
    expect(ofType(passTime(game, TREATY.truce - 0.01), "terms")).toEqual([]);
    expect(ofType(passTime(game, 0.02), "terms")).toEqual([
      { type: "terms", power: "bureau", kind: "peace", by: "them" },
    ]);
    expect(powerOf(game, "bureau").terms).toEqual({ kind: "peace", until: null, tribute: null });
  });

  it("needs a war to stop", () => {
    const game = neighbours();
    expect(standing(game, "bureau", "truce")).toBe("peace");
    expect(propose(game, "bureau", "truce")).toEqual(refuse("not-now"));
  });
});

describe("a refusal", () => {
  it("is given once a day at most, and changes nothing", () => {
    const game = neighbours();
    expect(standing(game, "bureau", "pact")).toBe("cool");
    expect(propose(game, "bureau", "pact")).toEqual([
      { type: "answered", power: "bureau", to: "pact", yes: false },
    ]);
    expect(powerOf(game, "bureau").terms.kind).toBe("peace");
    powerOf(game, "bureau").view = 90;
    expect(standing(game, "bureau", "pact")).toBe("waiting");
    expect(propose(game, "bureau", "pact")).toEqual(refuse("too-soon"));
    // The others haven't been asked anything.
    expect(propose(game, "salvage", "pact")).toHaveLength(1);
    sound(game);
    game.tick += ticksIn(TREATY.patience);
    expect(standing(game, "bureau", "pact")).toBeNull();
  });

  it("is always what was said it would be, and never luck", () => {
    for (const what of ["truce", "pact", "pay", "be-paid"] as const)
      for (const view of [-90, -45, -10, 45])
        for (const might of [0.3, 1, 5])
          for (const war of [false, true]) {
            const game = neighbours();
            if (war) atWar(game, "bureau");
            outweigh(game, "bureau", might);
            powerOf(game, "bureau").view = view;
            const before = { ...game.rng };
            const agrees = standing(game, "bureau", what) === null;
            const events = propose(game, "bureau", what);
            expect(events.some((e) => e.type === "answered" && e.yes)).toBe(agrees);
            expect(game.rng).toEqual(before);
          }
  });
});

describe("a pact", () => {
  it("takes a good opinion, and puts their islands on the chart, then and later", () => {
    const game = neighbours();
    for (const island of game.world.islands) island.seen = false;
    powerOf(game, "bureau").view = DEALS.pact.view - 1;
    expect(standing(game, "bureau", "pact")).toBe("cool");
    powerOf(game, "bureau").view = 70;
    expect(propose(game, "bureau", "pact")).toEqual([
      { type: "answered", power: "bureau", to: "pact", yes: true },
      { type: "terms", power: "bureau", kind: "pact", by: "you" },
    ]);
    const mine = () => game.domains.filter((d) => d.by === "bureau").map((d) => d.island);
    const seen = () => game.world.islands.filter((i) => i.seen).map((i) => i.id);
    expect(seen().toSorted()).toEqual(mine().toSorted());
    (game.domains.find((d) => d.by === "salvage") as { by: PowerId }).by = "bureau";
    passTime(game, 1);
    expect(seen().toSorted()).toEqual(mine().toSorted());
  });

  it("is ended by them, in so many words, once they think too little of you", () => {
    const game = neighbours();
    agreed(game, "bureau", { kind: "pact" });
    powerOf(game, "bureau").view = DEALS.pact.ends + 5;
    expect(ofType(passTime(game, 1), "terms")).toEqual([]);
    powerOf(game, "bureau").view = DEALS.pact.ends - 1;
    expect(ofType(passTime(game, 0.1), "terms")).toEqual([
      { type: "terms", power: "bureau", kind: "peace", by: "them" },
    ]);
  });

  it("can't be made in a war, nor twice", () => {
    const game = neighbours();
    powerOf(game, "bureau").view = 90;
    atWar(game, "bureau");
    expect(propose(game, "bureau", "pact")).toEqual(refuse("at-war"));
    agreed(game, "bureau", { kind: "pact" });
    expect(propose(game, "bureau", "pact")).toEqual(refuse("not-now"));
  });
});

describe("war", () => {
  it("can be declared from anything but war", () => {
    for (const kind of ["peace", "truce", "pact"] as const) {
      const game = neighbours();
      agreed(game, "bureau", { kind, until: kind === "truce" ? game.tick + 500 : null });
      expect(declare(game, "bureau")).toEqual([
        { type: "terms", power: "bureau", kind: "war", by: "you" },
      ]);
      sound(game);
      expect(declare(game, "bureau")).toEqual(refuse("at-war"));
    }
  });

  it("costs you with everybody if something was agreed, and otherwise only with them", () => {
    const { breach, declared } = OPINION;
    const left = (kind: "peace" | "truce" | "pact") => {
      const game = neighbours();
      agreed(game, "bureau", { kind, until: kind === "truce" ? game.tick + 500 : null });
      declare(game, "bureau");
      return views(game);
    };
    expect(left("peace")).toEqual([-declared, 0, 0, 0]);
    for (const kind of ["truce", "pact"] as const)
      expect(left(kind)).toEqual([-declared - breach, -breach, -breach, -breach]);
  });

  it("ends any tribute, and sends their envoy home", () => {
    const game = neighbours();
    const tribute = { by: "them", coin: 4, until: game.tick + ticksIn(4) } as const;
    agreed(game, "bureau", { tribute });
    envoy(game, "bureau", { what: "pact" });
    expect(ofType(declare(game, "bureau"), "tribute-over")).toEqual([
      { type: "tribute-over", power: "bureau", paid: false },
    ]);
    expect(powerOf(game, "bureau")).toMatchObject({ wants: null, terms: { tribute: null } });
    sound(game);
  });

  it("is over when there is nobody left to fight", () => {
    const game = neighbours();
    atWar(game, "bureau");
    game.domains = game.domains.filter((d) => d.by !== "bureau");
    expect(declare(game, "bureau")).toEqual(refuse("not-now"));
    expect(passTime(game, 0.1)).toEqual([
      { type: "terms", power: "bureau", kind: "peace", by: "them" },
    ]);
    expect(standing(game, "bureau", "pact")).toBe("gone");
  });
});

describe("paying tribute", () => {
  it("is priced by their might next to yours, and by what they think of you", () => {
    const game = neighbours();
    outweigh(game, "bureau", 1);
    expect(payPrice(game, "bureau")).toBe(DEALS.pay.coin);
    outweigh(game, "bureau", 1 / 4);
    expect(payPrice(game, "bureau")).toBe(DEALS.pay.coin * 2);
    powerOf(game, "bureau").view = -80;
    expect(payPrice(game, "bureau")).toBe(DEALS.pay.coin * 2 * 1.4);
    outweigh(game, "bureau", 1e-6);
    expect(payPrice(game, "bureau")).toBe(TREATY.most);
  });

  it("costs that once a day in whole coins, for all its days, and no more", () => {
    const game = neighbours();
    // Between two of the moments when slow things are seen to.
    game.tick += 7;
    const coin = payPrice(game, "bureau");
    const events = propose(game, "bureau", "pay");
    expect(events).toEqual([
      { type: "answered", power: "bureau", to: "pay", yes: true },
      { type: "tribute", power: "bureau", by: "you", coin },
    ]);
    sound(game);
    expect(game.coin).toBe(1000 - coin);
    // The first of those moments is about a stretch that began before anything was agreed.
    game.tick += 8 - SLOW;
    passTime(game, 0.5);
    expect(game.coin).toBe(1000 - coin);
    passTime(game, 1);
    expect(game.coin).toBe(1000 - 2 * coin);
    const over = ofType(passTime(game, TREATY.tribute), "tribute-over");
    expect(over).toEqual([{ type: "tribute-over", power: "bureau", paid: true }]);
    expect(game.coin).toBe(1000 - TREATY.tribute * coin);
    expect(powerOf(game, "bureau").coin).toBe(500 + TREATY.tribute * coin);
  });

  it("ends the first day it isn't paid, and is held against you", () => {
    const game = neighbours();
    propose(game, "bureau", "pay");
    game.coin = 0;
    const before = viewOf(game, "bureau");
    expect(ofType(passTime(game, 1.1), "tribute-over")).toEqual([
      { type: "tribute-over", power: "bureau", paid: false },
    ]);
    expect(viewOf(game, "bureau")).toBeCloseTo(before - OPINION.unpaid, 0);
    expect(powerOf(game, "bureau").terms.tribute).toBeNull();
    expect(game.coin).toBe(0);
  });

  it("buys an end to a war, at a price, whoever is winning", () => {
    const game = neighbours();
    outweigh(game, "bureau", 1 / 4);
    const usual = payPrice(game, "bureau");
    atWar(game, "bureau");
    powerOf(game, "bureau").view = 0;
    expect(standing(game, "bureau", "truce")).not.toBeNull();
    const coin = payPrice(game, "bureau");
    expect(coin).toBe(usual * DEALS.pay.war);
    game.coin = coin - 1;
    expect(standing(game, "bureau", "pay")).toBe("dear");
    game.coin = coin;
    expect(propose(game, "bureau", "pay")).toEqual([
      { type: "answered", power: "bureau", to: "pay", yes: true },
      { type: "terms", power: "bureau", kind: "peace", by: "you" },
      { type: "tribute", power: "bureau", by: "you", coin },
    ]);
    expect(powerOf(game, "bureau").terms).toMatchObject({ kind: "peace", tribute: { coin } });
    expect(game.coin).toBe(0);
    sound(game);
  });

  it("isn't agreed without the coin for the first day, nor twice", () => {
    const game = neighbours();
    game.coin = payPrice(game, "bureau") - 1;
    expect(standing(game, "bureau", "pay")).toBe("dear");
    game.coin = 500;
    propose(game, "bureau", "pay");
    expect(propose(game, "bureau", "pay")).toEqual(refuse("not-now"));
    expect(propose(game, "bureau", "be-paid")).toEqual(refuse("not-now"));
  });
});

describe("being paid tribute", () => {
  /** The player far mightier than the bureau, and everybody in reach. */
  function feared(): Game {
    const game = neighbours();
    outweigh(game, "bureau", 6);
    return game;
  }

  it("comes from somebody much weaker and near, and costs their opinion", () => {
    const game = feared();
    const coin = bePaidPrice(game, "bureau");
    expect(coin).toBe(4 * DEALS.bePaid.coin);
    expect(propose(game, "bureau", "be-paid")).toEqual([
      { type: "answered", power: "bureau", to: "be-paid", yes: true },
      { type: "tribute", power: "bureau", by: "them", coin },
    ]);
    expect(viewOf(game, "bureau")).toBe(-OPINION.squeezed);
    passTime(game, TREATY.tribute + 1);
    expect(game.coin).toBe(1000 + TREATY.tribute * coin);
    expect(powerOf(game, "bureau").coin).toBe(500 - TREATY.tribute * coin);
  });

  it("doesn't if they aren't afraid, or far away, or have a friend, or would rather fight", () => {
    const cases: [string, (game: Game) => void][] = [
      ["unafraid", (g) => outweigh(g, "bureau", DEALS.bePaid.fear * 0.9)],
      [
        "far",
        (g) => {
          for (const d of g.domains.filter((o) => o.by === "bureau"))
            Object.assign(landOf(g, d.island), { x: 14_000, y: 0 });
          Object.assign(landOf(g, g.home), { x: -6000, y: 0 });
          for (const h of g.holdings) Object.assign(landOf(g, h.island), { x: -6000, y: 900 });
        },
      ],
      ["friends", (g) => (powerOf(g, "salvage").toward.bureau = DEALS.bePaid.friend)],
      ["bitter", (g) => (powerOf(g, "bureau").view = DEALS.bePaid.bitter - 1)],
      ["poor", (g) => (powerOf(g, "bureau").coin = 3)],
    ];
    for (const [why, change] of cases) {
      const game = feared();
      change(game);
      expect(standing(game, "bureau", "be-paid")).toBe(why);
    }
  });

  it("comes from one of them at a time", () => {
    const game = feared();
    outweigh(game, "salvage", 6);
    propose(game, "bureau", "be-paid");
    expect(standing(game, "salvage", "be-paid")).toBe("others");
  });

  it("stops without any hard feelings when they run out", () => {
    const game = feared();
    propose(game, "bureau", "be-paid");
    powerOf(game, "bureau").coin = 0;
    const before = viewOf(game, "bureau");
    expect(ofType(passTime(game, 1.1), "tribute-over")).toEqual([
      { type: "tribute-over", power: "bureau", paid: false },
    ]);
    expect(viewOf(game, "bureau")).toBeGreaterThanOrEqual(before);
    expect(powerOf(game, "bureau").coin).toBe(0);
  });
});

describe("an envoy", () => {
  /** Who came in this many days, and for what, with nobody ever answering. */
  function visits(game: Game, days: number) {
    const came: { at: number; power: PowerId; what: string }[] = [];
    passTime(game, days, (events) => {
      expect(game.powers.filter((p) => p.wants).length).toBeLessThanOrEqual(1);
      for (const { power, wants } of ofType(events, "envoy")) {
        expect(powerOf(game, power).wants).toEqual(wants);
        expect(wants.until).toBe(game.tick + ticksIn(TREATY.waits));
        came.push({ at: game.tick / ticksIn(1), power, what: wants.what });
      }
    });
    return came;
  }

  it("wants tribute from somebody weak whom they dislike", () => {
    const game = neighbours();
    outweigh(game, "bureau", 1 / 3);
    powerOf(game, "bureau").view = -30;
    const [first] = visits(game, 40);
    expect(first).toMatchObject({ power: "bureau", what: "tribute" });
  });

  it("comes for none of it from somebody liked, strong, or with next to nothing", () => {
    const cases: [number, (game: Game) => void][] = [
      [3, (g) => outweigh(g, "bureau", 1 / 3)],
      [3, (g) => (powerOf(g, "bureau").view = -30)],
      [
        2,
        (g) => {
          powerOf(g, "bureau").view = -30;
          outweigh(g, "bureau", 1 / 3);
        },
      ],
    ];
    for (const [held, change] of cases) {
      const game = neighbours(held);
      game.domains = game.domains.filter((d) => d.by === "bureau");
      change(game);
      const all = visits(game, 12);
      expect(all.filter((v) => v.what === "tribute")).toEqual([]);
    }
  });

  it("wants a truce in a war that goes badly, and a pact with somebody they like", () => {
    const losing = neighbours();
    atWar(losing, "bureau");
    outweigh(losing, "bureau", 4);
    expect(visits(losing, 40)[0]).toMatchObject({ power: "bureau", what: "truce" });
    const winning = neighbours();
    atWar(winning, "bureau");
    outweigh(winning, "bureau", 1 / 4);
    expect(visits(winning, 40)).toEqual([]);
    const liked = neighbours();
    powerOf(liked, "attendants").view = 95;
    expect(visits(liked, 12)[0]).toMatchObject({ power: "attendants", what: "pact" });
  });

  it("comes no more often than every few days, and not every time", () => {
    const game = neighbours();
    for (const power of game.powers) atWar(game, power.id);
    for (const power of game.powers) outweigh(game, power.id, 4);
    const all = visits(game, 200);
    const gaps = all.slice(1).map((v, i) => v.at - (all[i] as { at: number }).at);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(DEALS.envoys.every - 0.01);
    const share = all.length / (200 / DEALS.envoys.every);
    expect(share).toBeGreaterThan(DEALS.envoys.comes - 0.25);
    expect(share).toBeLessThan(DEALS.envoys.comes + 0.25);
    expect(new Set(all.map((v) => v.power)).size).toBeGreaterThan(1);
  });

  it("gets what it came for if you say yes", () => {
    const game = neighbours();
    envoy(game, "bureau", { coin: 9 });
    expect(answer(game, "bureau", true)).toEqual([
      { type: "tribute", power: "bureau", by: "you", coin: 9 },
    ]);
    expect([game.coin, powerOf(game, "bureau").wants]).toEqual([991, null]);
    envoy(game, "salvage", { what: "pact" });
    expect(answer(game, "salvage", true)).toEqual([
      { type: "terms", power: "salvage", kind: "pact", by: "them" },
    ]);
    atWar(game, "unmoored");
    envoy(game, "unmoored", { what: "truce" });
    expect(answer(game, "unmoored", true)).toEqual([
      { type: "terms", power: "unmoored", kind: "truce", by: "them" },
    ]);
    sound(game);
    expect(answer(game, "attendants", true)).toEqual(refuse("not-now"));
  });

  it("can't be told yes without the coin, and goes on waiting", () => {
    const game = neighbours();
    game.coin = 8;
    envoy(game, "bureau", { coin: 9 });
    expect(answer(game, "bureau", true)).toEqual(refuse("no-coin"));
    expect(powerOf(game, "bureau").wants).not.toBeNull();
  });

  it("minds being told no about tribute, and being told nothing a little more", () => {
    const cost = (what: Demand["what"], silent: boolean) => {
      const game = neighbours();
      envoy(game, "bureau", { what, coin: what === "tribute" ? 9 : 0 });
      if (silent) passTime(game, TREATY.waits - 0.01);
      powerOf(game, "bureau").view = VIEW.starts.bureau;
      expect(powerOf(game, "bureau").wants).not.toBeNull();
      if (silent) passTime(game, 0.02);
      else expect(answer(game, "bureau", false)).toEqual([]);
      expect(powerOf(game, "bureau").wants).toBeNull();
      return VIEW.starts.bureau - viewOf(game, "bureau");
    };
    expect(cost("tribute", false)).toBeCloseTo(OPINION.refused, 1);
    expect(cost("tribute", true)).toBeCloseTo(OPINION.ignored, 1);
    expect(OPINION.ignored).toBeGreaterThan(OPINION.refused);
    expect(cost("pact", false)).toBeCloseTo(0);
    expect(cost("pact", true)).toBeCloseTo(0);
  });
});

describe("a power declaring war", () => {
  function wars(game: Game, days: number) {
    const at: { day: number; power: PowerId }[] = [];
    passTime(game, days, (events) => {
      for (const { power, kind, by } of ofType(events, "terms"))
        if (kind === "war") at.push({ day: game.tick / ticksIn(1), power });
        else expect(by).toBe("them");
    });
    return at;
  }
  const hate = (game: Game, view = -100) => {
    for (const power of game.powers) power.view = view;
  };

  it("has to think very little of the player", () => {
    const game = neighbours();
    hate(game, DEALS.war.view + 1);
    expect(wars(game, 25)).toEqual([]);
    hate(game);
    expect(wars(game, DEALS.war.every)).toHaveLength(1);
  });

  it("leaves somebody with next to nothing alone", () => {
    const game = neighbours(DEALS.war.islands - 1);
    hate(game);
    expect(wars(game, 25)).toEqual([]);
  });

  it("is the only one to in ten days, and the one that thinks least of you", () => {
    const game = neighbours();
    hate(game, -90);
    powerOf(game, "attendants").view = -100;
    const all = wars(game, 4 * DEALS.war.every);
    expect(all.length).toBeGreaterThanOrEqual(2);
    expect(all[0]?.power).toBe("attendants");
    for (const [i, { day }] of all.slice(1).entries())
      expect(day - (all[i]?.day ?? 0)).toBeGreaterThanOrEqual(DEALS.war.every - 0.01);
  });

  it("waits for an attack it has on its way to land first", () => {
    const game = neighbours();
    game.domains = game.domains.filter((d) => d.by === "bureau");
    hate(game);
    while (wars(structuredClone(game), 1).length === 0) passTime(game, 1);
    launchAt(game, "bureau", game.holdings[0] as Holding, 5);
    expect(wars(game, 1)).toEqual([]);
  });

  it("isn't bound by nothing: a truce, a pact or tribute stops it", () => {
    const until = (game: Game) => game.tick + ticksIn(TREATY.truce);
    const cases: ((game: Game, by: PowerId) => void)[] = [
      (g, by) => agreed(g, by, { kind: "truce", until: until(g) }),
      (g, by) => agreed(g, by, { tribute: { by: "you", coin: 1, until: until(g) } }),
      (g, by) => agreed(g, by, { tribute: { by: "them", coin: 1, until: until(g) } }),
    ];
    for (const change of cases) {
      const game = neighbours();
      hate(game);
      // Just before they would.
      while (wars(structuredClone(game), 1).length === 0) passTime(game, 1);
      for (const id of POWER_IDS) change(game, id);
      expect(wars(game, 1)).toEqual([]);
    }
  });
});

describe("might", () => {
  it("is everything a power has, and the player's ship and islands", () => {
    const game = neighbours();
    expect(mightOf(game, "bureau")).toBe(20);
    const before = playersMight(game);
    (game.holdings[0] as { garrison: number }).garrison += 2;
    expect(playersMight(game)).toBeGreaterThan(before);
    game.ship.hands += 2;
    expect(playersMight(game)).toBeGreaterThan(before + 2);
  });
});
