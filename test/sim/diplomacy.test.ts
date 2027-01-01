import { describe, expect, it } from "vitest";
import { DEALS, POWER_IDS, REALM, VIEW } from "../../src/content/powers";
import { launchAt, mightOf, passTerms, standing } from "../../src/sim/dealings";
import { type Game, newGame, obey } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { passPowers, powerOf } from "../../src/sim/powers";
import { defenceOf, passRaids } from "../../src/sim/raids";
import { landOf } from "../../src/sim/regions";
import { parseSave, writeSave } from "../../src/sim/save";
import { passHoldings } from "../../src/sim/stability";
import { type GameEvent, ticksIn } from "../../src/sim/state";
import { neighbours, SLOW } from "../helpers/dealings";
import { ofType } from "../helpers/game";
import { hold } from "../helpers/upkeep";

/** Sixty days of the player and the four powers, a long way from the ship. */

const DAY = ticksIn(1);
const DAYS = 60;
/** Four times as long as the game takes over it, or this would take all day. */
const STEP = 4 * SLOW;
const PLANETS = ["one", "two", "three"];

/** What the player does about all this, looked at four times a day. */
type Policy = (game: Game) => void;

/** Say this to every envoy. */
const reply =
  (yes: boolean): Policy =>
  (game) => {
    for (const { id, wants } of game.powers) if (wants) obey(game, { type: "answer", to: id, yes });
  };

/** Neighbours by a simple rule: at war, they send what they can to the first island that is free. */
function attack(game: Game): GameEvent[] {
  if (game.tick % (DAY / 2) !== 0) return [];
  return game.powers.flatMap(({ id, terms }) => {
    if (terms.kind !== "war") return [];
    const open = game.holdings.find((h) => !h.raid && game.tick >= h.rested);
    const most = mightOf(game, id) / 3;
    return open && most > 0
      ? launchAt(game, id, open, Math.min(most, defenceOf(game, open) * 1.5))
      : [];
  });
}

interface Tale {
  game: Game;
  wars: { day: number; by: "you" | "them"; view: number; held: number }[];
  /** Days between word of an attack and an island lost to it, for each that was. */
  lost: number[];
  attacks: number;
  envoys: number;
}

function play(seed: string, policy: Policy, set: (game: Game) => void = () => {}): Tale {
  const game = neighbours(6, seed);
  for (const power of game.powers) power.view = VIEW.starts[power.id];
  set(game);
  return watch(game, policy, attack);
}

/** What happens to this player in sixty days, with the others doing as they do. */
function watch(game: Game, policy: Policy, others: typeof passPowers): Tale {
  // Nowhere near anything, so that nothing is the player's fight.
  Object.assign(game.ship, { x: 0, y: 16_000, anchored: false });
  const tale: Omit<Tale, "game"> = { wars: [], lost: [], attacks: 0, envoys: 0 };
  const warned = new Map<number, number>();
  const start = game.tick;
  const note = (events: GameEvent[]) => {
    const day = (game.tick - start) / DAY;
    for (const e of ofType(events, "terms"))
      if (e.kind === "war") {
        const { view } = powerOf(game, e.power);
        tale.wars.push({ day, by: e.by, view, held: game.holdings.length });
      }
    for (const e of ofType(events, "raid-coming")) if (e.by) warned.set(e.island, day);
    for (const e of ofType(events, "holding-lost"))
      if (e.why && e.why !== "revolt") tale.lost.push(day - (warned.get(e.island) ?? day));
    tale.attacks += ofType(events, "raid-coming").filter((e) => e.by).length;
    tale.envoys += ofType(events, "envoy").length;
  };
  while (game.tick < start + DAYS * DAY) {
    game.tick += STEP;
    const days = STEP / DAY;
    // They are looked after well enough. This is about the neighbours.
    if (game.tick % DAY === 0)
      for (const h of game.holdings)
        Object.assign(h, { visited: game.tick, stores: { ...h.stores, provisions: 30 } });
    note(passHoldings(game, days));
    note(passRaids(game, days));
    note(others(game, days));
    note(passTerms(game, days));
    if (game.tick % (DAY / 4) === 0) policy(game);
    if (game.tick % (7 * DAY) === 0) {
      const again = parseSave(writeSave(game));
      expect(again).toEqual(game);
      Object.assign(game, again);
    }
  }
  expect(parseSave(writeSave(game))).toEqual(game);
  return { ...tale, game };
}

/** What has to be true whoever does what. */
function fair({ wars, lost }: Tale): void {
  for (const notice of lost) expect(notice).toBeGreaterThanOrEqual(REALM.warning - 0.001);
  const theirs = wars.filter((w) => w.by === "them");
  for (const { view, held } of theirs) {
    expect(view).toBeLessThan(DEALS.war.view);
    expect(held).toBeGreaterThanOrEqual(DEALS.war.islands);
  }
  for (const [i, { day }] of theirs.slice(1).entries())
    expect(day - (theirs[i]?.day ?? 0)).toBeGreaterThanOrEqual(DEALS.war.every - 0.01);
}

/** Neighbours who could take whatever they liked. */
const strong = (game: Game) => {
  for (const domain of game.domains) domain.strength = 15;
  for (const power of game.powers) power.coin = 10_000;
};

/** A player nobody can stand up to, which is what it takes to be paid. */
const mighty = (game: Game) => {
  for (const h of game.holdings) h.garrison = 60;
  for (const power of game.powers) power.coin = 100_000;
  game.coin = 5000;
};

/** Coin a day that doing this brings in, next to doing nothing. */
function earns(seed: string, policy: Policy): { coin: number; tale: Tale } {
  const tale = play(seed, policy, mighty);
  return { tale, coin: (tale.game.coin - play(seed, () => {}, mighty).game.coin) / DAYS };
}

describe.each(PLANETS)("sixty days with four neighbours, on planet %s", (seed) => {
  it("are peaceful for somebody who does nothing hostile and answers their letters", () => {
    for (const yes of [true, false]) {
      const tale = play(seed, reply(yes), strong);
      fair(tale);
      expect([tale.wars, tale.attacks, tale.lost]).toEqual([[], 0, []]);
      expect(tale.envoys).toBeGreaterThan(1);
    }
  });

  it("can come to war for somebody who never does, but only the one", () => {
    const tale = play(seed, () => {}, strong);
    fair(tale);
    expect(tale.wars.length).toBeLessThanOrEqual(1);
    if (tale.wars.length === 0) expect(tale.attacks).toBe(0);
  });

  it("aren't for somebody at war with all of them, who is always warned", () => {
    const tale = play(
      seed,
      (game) => {
        for (const id of POWER_IDS) obey(game, { type: "declare", on: id });
      },
      strong,
    );
    fair(tale);
    expect(tale.attacks).toBeGreaterThanOrEqual(6);
    expect(tale.lost.length).toBeGreaterThan(3);
  });

  it("don't make anybody rich on tribute, with gifts to make up for it or without", () => {
    const squeeze: Policy = (game) => {
      for (const id of POWER_IDS) obey(game, { type: "propose", to: id, what: "be-paid" });
      const paying = game.powers.filter((p) => p.terms.tribute?.by === "them");
      expect(paying.length).toBeLessThanOrEqual(1);
    };
    const flatter: Policy = (game) => {
      squeeze(game);
      for (const id of POWER_IDS)
        if (standing(game, id, "be-paid") === "bitter")
          obey(game, { type: "gift", to: id, coin: 50 });
    };
    for (const policy of [squeeze, flatter]) {
      const { coin, tale } = earns(seed, policy);
      // Four islands' worth, from whoever it is that is paying.
      expect(coin).toBeGreaterThan(0);
      expect(coin).toBeLessThanOrEqual(4 * DEALS.bePaid.coin);
      expect(Math.min(...tale.game.powers.map((p) => p.view))).toBeLessThan(-10);
    }
  });

  it("get nothing out of declaring war and stopping it, over and over", () => {
    const { coin, tale } = earns(seed, (game) => {
      for (const id of POWER_IDS) {
        obey(game, { type: "declare", on: id });
        obey(game, { type: "propose", to: id, what: "truce" });
      }
    });
    fair(tale);
    expect(coin).toBeLessThanOrEqual(0);
    for (const { view } of tale.game.powers) expect(view).toBeLessThan(-60);
  });
});

/** Day 30 on a planet the powers have had to themselves, with the player on the six nearest islands exposed to raids. */
function settled(seed: string): Game {
  const game = newGame(seed);
  while (game.tick < 30 * DAY) {
    game.tick += STEP;
    passPowers(game, STEP / DAY);
  }
  const home = landOf(game, game.home);
  const theirs = new Set(game.domains.map((d) => d.island));
  const free = game.world.islands.filter(
    (i) =>
      i !== home &&
      !theirs.has(i.id) &&
      game.world.regions[i.region]?.difficulty !== 0 &&
      game.world.regions[i.region]?.ring !== "hub",
  );
  const near = free.sort((a, b) => dist(a, home) - dist(b, home)).slice(0, 6);
  for (const { id } of near) hold(game, id, { garrison: 10 });
  game.coin = 5000;
  for (const to of POWER_IDS) obey(game, { type: "introduce", to });
  return game;
}

describe("sixty days with the powers as they are", () => {
  it.each(PLANETS)("are quiet behind good walls, and quieter for coin, on planet %s", (seed) => {
    const left = watch(settled(seed), () => {}, passPowers);
    fair(left);
    expect(left.wars).toEqual([]);
    // Two of them help themselves without a war, when they think it will be easy.
    expect(left.attacks).toBeLessThanOrEqual(4);
    const pays = (game: Game) => {
      for (const id of POWER_IDS) obey(game, { type: "propose", to: id, what: "pay" });
    };
    const paid = settled(seed);
    pays(paid);
    expect([...paid.powers.map((p) => p.terms.tribute?.by)]).toEqual(POWER_IDS.map(() => "you"));
    const { attacks, wars } = watch(paid, pays, passPowers);
    expect([attacks, wars]).toEqual([0, []]);
  });
});
