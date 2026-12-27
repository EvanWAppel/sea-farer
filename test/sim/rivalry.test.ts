import { describe, expect, it } from "vitest";
import { type PowerId, REALM, RIVALRY, VIEW } from "../../src/content/powers";
import { findFault } from "../../src/sim/faults";
import { landFleets } from "../../src/sim/fleets";
import type { Game } from "../../src/sim/game";
import { powerOf } from "../../src/sim/powers";
import { landOf } from "../../src/sim/regions";
import { passRivalry } from "../../src/sim/rivalry";
import { afloat, emptyRealm, give, islandsWith, war } from "../helpers/powers";

const FAR = REALM.reach + 1000;

/** One island each for some of the powers, strung out across the sea with this much between them. */
function lined(powers: PowerId[], gap: number): Game {
  const game = emptyRealm();
  const islands = islandsWith(game, "rim", false);
  powers.forEach((id, i) => {
    const { id: island } = islands[i] as { id: number };
    Object.assign(landOf(game, island), { x: -8000 + gap * i, y: 8000 });
    give(game, id, island);
  });
  return game;
}

const views = (game: Game, a: PowerId, b: PowerId) => [
  powerOf(game, a).toward[b],
  powerOf(game, b).toward[a],
];

describe("what the powers think of each other", () => {
  it("wears off, for good and ill", () => {
    const game = lined(["bureau", "salvage"], FAR);
    powerOf(game, "bureau").toward.salvage = 40;
    powerOf(game, "salvage").toward.bureau = -40;
    passRivalry(game);
    const left = 40 * (1 - RIVALRY.fades);
    expect(views(game, "bureau", "salvage")).toEqual([left, -left]);
  });

  it("suffers from living close by, by as much of it as does", () => {
    const game = lined(["bureau", "salvage"], RIVALRY.close - 100);
    passRivalry(game);
    expect(views(game, "bureau", "salvage")).toEqual([-RIVALRY.borders, -RIVALRY.borders]);
    const half = lined(["bureau", "salvage", "bureau"], RIVALRY.close - 100);
    // Three in a row, but the third is a long way off.
    const [, , third] = half.domains;
    Object.assign(landOf(half, third?.island ?? -1), { x: 8000, y: -8000 });
    powerOf(half, "bureau").toward.salvage = 0;
    passRivalry(half);
    expect(powerOf(half, "bureau").toward.salvage).toBeCloseTo(-RIVALRY.borders / 2);
  });

  it("is worst of the largest, in proportion to how large it is", () => {
    const against = (extra: number) => {
      const game = lined(["bureau", "salvage", "unmoored"], FAR);
      for (const { id } of islandsWith(game, "inner", false).slice(0, extra))
        give(game, "salvage", id);
      passRivalry(game);
      expect(powerOf(game, "salvage").toward.bureau).toBeGreaterThan(-0.001);
      expect(powerOf(game, "bureau").toward.unmoored).toBeGreaterThan(-0.001);
      expect(powerOf(game, "unmoored").toward.salvage).toBe(powerOf(game, "bureau").toward.salvage);
      return powerOf(game, "bureau").toward.salvage;
    };
    // Four of six is twice the average, and seven of nine is two and a third times.
    expect(against(3)).toBeCloseTo(-RIVALRY.envy);
    expect(against(6)).toBeCloseTo((-RIVALRY.envy * 4) / 3);
  });

  it("is better for an enemy in common", () => {
    // Within reach, or the wars would be over, and not close.
    const game = lined(["bureau", "unmoored", "salvage"], REALM.reach - 1);
    // None of them has had enough yet.
    powerOf(game, "unmoored").toward = { bureau: -90, salvage: -90, unmoored: 0, attendants: 0 };
    war(game, "bureau", "unmoored");
    passRivalry(game);
    expect(powerOf(game, "bureau").toward.salvage).toBeCloseTo(0);
    war(game, "salvage", "unmoored");
    passRivalry(game);
    expect(powerOf(game, "bureau").toward.salvage).toBeCloseTo(RIVALRY.shared);
  });

  it("falls when somebody takes an island, most of all in whoever had it", () => {
    const game = lined(["bureau", "salvage", "unmoored"], 1000);
    war(game, "bureau", "salvage");
    const to = powerOf(game, "salvage").seat as number;
    afloat(game, { by: "bureau", why: "attack", to, strength: 100 });
    game.tick += 15;
    landFleets(game);
    expect(powerOf(game, "salvage").toward.bureau).toBe(-RIVALRY.robbed);
    expect(powerOf(game, "unmoored").toward.bureau).toBe(-RIVALRY.seen);
    expect(powerOf(game, "bureau").toward).toEqual(emptyRealm().powers[0]?.toward);
  });

  it("never goes past what there is to think", () => {
    const game = lined(["bureau", "salvage"], 1000);
    powerOf(game, "bureau").toward.salvage = -VIEW.most;
    const to = powerOf(game, "bureau").seat as number;
    war(game, "bureau", "salvage");
    afloat(game, { by: "salvage", why: "attack", to, strength: 100 });
    game.tick += 15;
    landFleets(game);
    expect(powerOf(game, "bureau").toward.salvage).toBe(-VIEW.most);
    expect(findFault(game)).toBeNull();
  });
});

describe("a war", () => {
  const atWar = (a: number, b: number, gap = 1000) => {
    const game = lined(["bureau", "salvage"], gap);
    war(game, "bureau", "salvage");
    powerOf(game, "bureau").toward.salvage = a;
    powerOf(game, "salvage").toward.bureau = b;
    return game;
  };
  const peace = { type: "powers-peace", between: ["bureau", "salvage"] };

  it("tires both, however close they live", () => {
    const game = atWar(-80, -60);
    expect(passRivalry(game)).toEqual([]);
    expect(views(game, "bureau", "salvage")).toEqual([-80 + RIVALRY.tires, -60 + RIVALRY.tires]);
  });

  it("is over when both have had enough, and not when one has", () => {
    const game = atWar(RIVALRY.peace, -60);
    expect(passRivalry(game)).toEqual([]);
    powerOf(game, "salvage").toward.bureau = RIVALRY.peace;
    expect(passRivalry(game)).toEqual([peace]);
    expect(game.powers.map((p) => p.wars)).toEqual([[], [], [], []]);
  });

  it("is over when neither can reach the other", () => {
    expect(passRivalry(atWar(-90, -90, REALM.reach - 1))).toEqual([]);
    expect(passRivalry(atWar(-90, -90, REALM.reach + 1))).toEqual([peace]);
  });

  it("is the shorter for every fleet it costs", () => {
    const game = atWar(-80, -80);
    const to = powerOf(game, "salvage").seat as number;
    for (const domain of game.domains) domain.strength = 100;
    game.rng = { s: 1 };
    afloat(game, { by: "bureau", why: "attack", to, strength: 1 });
    game.tick += 15;
    expect(landFleets(game)).toEqual([]);
    expect(views(game, "bureau", "salvage")).toEqual([-80 + RIVALRY.cost, -80]);
  });
});
