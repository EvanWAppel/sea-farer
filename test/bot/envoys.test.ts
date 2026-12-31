import { describe, expect, it } from "vitest";
import { WANT } from "../../src/bot/campaign";
import { payroll } from "../../src/bot/captains";
import { prizesOf } from "../../src/bot/claims";
import { defend, isPointless, newLandlord, newProject } from "../../src/bot/empire";
import { isThreatened, parley } from "../../src/bot/envoys";
import { daysBetween, handsFor } from "../../src/bot/outlook";
import type { PowerId } from "../../src/content/powers";
import { payPrice, standing } from "../../src/sim/dealings";
import { type Game, obey } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { domainOn } from "../../src/sim/holdings";
import { powerOf } from "../../src/sim/powers";
import { landOf } from "../../src/sim/regions";
import { type Demand, type Holding, ticksIn } from "../../src/sim/state";
import { agreed, atWar, neighbours } from "../helpers/dealings";

const asks = (game: Game, by: PowerId, what: Demand["what"], coin = 5) => {
  powerOf(game, by).wants = { what, coin, until: game.tick + ticksIn(1) };
};

/** Nobody has any reason to do the player harm. */
function quiet(): Game {
  const game = neighbours();
  for (const power of game.powers) power.view = 30;
  return game;
}

/** Everything it has to say, one letter after another. */
function letters(game: Game) {
  const sent = [];
  for (let letter = parley(game); letter; letter = parley(game)) {
    expect(obey(game, letter).filter((e) => e.type === "refused")).toEqual([]);
    sent.push(letter);
    if (sent.length > 20) throw new Error("it won't stop writing");
  }
  return sent;
}

describe("a landlord with neighbours", () => {
  it("pays the ones that prey on it, and nobody else", () => {
    const game = neighbours();
    const paid = letters(game).map((l) => "to" in l && [l.type, l.to]);
    expect(paid).toEqual([
      ["propose", "salvage"],
      ["propose", "unmoored"],
    ]);
    expect(powerOf(game, "salvage").terms.tribute).toMatchObject({ by: "you" });
  });

  it("has nothing to say to anybody who likes it well enough", () => {
    expect(letters(quiet())).toEqual([]);
  });

  it("pays nobody who can't reach it, or before it has enough to take", () => {
    const far = neighbours();
    far.domains = far.domains.filter((d) => d.by !== "salvage");
    const { x, y } = far.world.islands[far.home] as { x: number; y: number };
    const away = far.world.islands.find((i) => i.x * x + i.y * y < -(x * x + y * y) / 2);
    far.domains.push({ island: away?.id as number, by: "salvage", strength: 20, since: 0 });
    expect(letters(far).map((l) => "to" in l && l.to)).toEqual(["unmoored"]);
    expect(letters(neighbours(2))).toEqual([]);
  });

  it("doesn't promise what it can't go on paying", () => {
    const game = neighbours();
    game.coin = payroll(game) + payPrice(game, "salvage");
    expect(letters(game)).toEqual([]);
  });

  it("doesn't pay more than there is to lose", () => {
    const game = neighbours();
    for (const d of game.domains) d.strength = 2000;
    expect(letters(game)).toEqual([]);
  });

  it("answers whoever comes: yes to peace, and to tribute when it is cheaper than the trouble", () => {
    const game = quiet();
    asks(game, "bureau", "tribute");
    expect(parley(game)).toEqual({ type: "answer", to: "bureau", yes: true });
    asks(game, "bureau", "tribute", 150);
    expect(parley(game)).toEqual({ type: "answer", to: "bureau", yes: false });
    atWar(game, "bureau");
    asks(game, "bureau", "truce");
    expect(parley(game)).toEqual({ type: "answer", to: "bureau", yes: true });
    agreed(game, "bureau", {});
    asks(game, "bureau", "pact");
    expect(parley(game)).toEqual({ type: "answer", to: "bureau", yes: true });
  });

  it("asks for a pact with anybody who would agree to one", () => {
    const game = quiet();
    powerOf(game, "attendants").view = 60;
    expect(letters(game)).toEqual([{ type: "propose", to: "attendants", what: "pact" }]);
    expect(powerOf(game, "attendants").terms.kind).toBe("pact");
  });

  it("ends a war for nothing if it can, and buys the end of it if it can't", () => {
    const [free, dear] = [quiet(), quiet()];
    for (const game of [free, dear]) atWar(game, "bureau");
    expect(standing(free, "bureau", "truce")).toBeNull();
    expect(letters(free)[0]).toEqual({ type: "propose", to: "bureau", what: "truce" });
    powerOf(dear, "bureau").view = -60;
    expect(standing(dear, "bureau", "truce")).not.toBeNull();
    expect(letters(dear)).toEqual([{ type: "propose", to: "bureau", what: "pay" }]);
    expect(powerOf(dear, "bureau").terms.kind).toBe("peace");
  });

  it("keeps the coin for whoever it is paying", () => {
    const game = neighbours();
    const before = payroll(game);
    letters(game);
    const paying = game.powers.reduce((sum, p) => sum + (p.terms.tribute?.coin ?? 0), 0);
    expect(paying).toBeGreaterThan(0);
    expect(payroll(game)).toBeGreaterThanOrEqual(before + paying);
  });
});

describe("islands that belong to a power", () => {
  /** Whether it would think of taking the bureau's islands. */
  const covets = (change: (game: Game) => void) => {
    const game = neighbours();
    Object.assign(game.ship, { kind: "sloop", hands: 16, gear: ["muskets"] });
    for (const land of game.world.islands) land.seen = true;
    for (const d of game.domains) d.strength = 3;
    change(game);
    const theirs = prizesOf(game, newLandlord(WANT)).filter(
      ({ project }) => domainOn(game, project.island)?.by === "bureau",
    );
    return theirs.length > 0;
  };

  it("are left alone in peace, and in a war with somebody mightier", () => {
    expect(covets(() => {})).toBe(false);
    expect(covets((game) => atWar(game, "bureau"))).toBe(true);
    expect(
      covets((game) => {
        atWar(game, "bureau");
        for (const d of game.domains) if (d.by === "bureau") d.strength = d.island % 2 ? 3 : 90;
      }),
    ).toBe(false);
  });

  it("aren't gone after any more once the war is over", () => {
    const game = neighbours();
    Object.assign(game.ship, { kind: "sloop", hands: 16, gear: ["muskets"] });
    const island = game.domains.find((d) => d.by === "bureau")?.island as number;
    const project = { what: "claim", how: "force", island, needs: {} } as const;
    Object.assign(game.domains.find((d) => d.island === island) ?? {}, { strength: 3 });
    game.coin = 5000;
    for (const h of game.holdings) h.stage = "calm";
    atWar(game, "bureau");
    expect(isPointless(game, newLandlord(WANT), project)).toBe(false);
    agreed(game, "bureau", {});
    expect(isPointless(game, newLandlord(WANT), project)).toBe(true);
  });
});

describe("an island a power could come for", () => {
  it("gets walls before any more are taken, and keeps all its hands behind them", () => {
    const game = neighbours();
    const [holding] = game.holdings as [Holding];
    const walled = { ...holding, buildings: ["fort" as const] };
    expect(isThreatened(game, holding)).toBe(true);
    const full = handsFor(game, holding);
    expect(handsFor(game, walled)).toBe(full);
    letters(game);
    expect(isThreatened(game, holding)).toBe(false);
    expect(handsFor(game, walled)).toBeLessThan(full);
  });

  it("isn't in danger from one that is too far off", () => {
    const game = neighbours();
    const [holding] = game.holdings as [Holding];
    const mine = landOf(game, holding.island);
    const farthest = [...game.world.islands].sort((a, b) => dist(b, mine) - dist(a, mine))[0];
    game.domains = [{ island: farthest?.id as number, by: "salvage", strength: 20, since: 0 }];
    expect(isThreatened(game, holding)).toBe(false);
  });

  it("is what a campaign builds a fort for", () => {
    const builds = (paid: boolean) => {
      const game = neighbours();
      Object.assign(game.ship, { kind: "sloop", hands: 12, gear: ["muskets", "sails", "hold"] });
      for (const land of game.world.islands) land.seen = true;
      if (paid) letters(game);
      // Too little for an office, which comes first.
      game.coin = 0;
      const { building } = { building: null, ...newProject(game, newLandlord(WANT)) };
      return building === "fort";
    };
    expect([builds(false), builds(true)]).toEqual([true, false]);
  });

  it("is worth going farther for than one that would only be robbed", () => {
    const goes = (by: PowerId | null) => {
      const game = neighbours();
      Object.assign(game.ship, { kind: "sloop", hands: 14, gear: ["muskets"] });
      const [holding] = game.holdings as [Holding];
      const { x, y } = landOf(game, holding.island);
      Object.assign(game.ship, { x: x + 6000, y });
      const sail = daysBetween(game, game.ship, { x, y });
      expect(sail).toBeGreaterThan(0.3);
      expect(sail).toBeLessThan(0.8);
      const lands = game.tick + ticksIn(sail + 0.2);
      holding.raid = { lands, strength: 5, ...(by && { by }) };
      holding.garrison = 0;
      return defend(game, newLandlord(WANT)) !== null;
    };
    expect([goes("salvage"), goes(null)]).toEqual([true, false]);
  });
});
