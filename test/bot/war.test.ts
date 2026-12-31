import { describe, expect, it } from "vitest";
import { WANT } from "../../src/bot/campaign";
import { prizesOf } from "../../src/bot/claims";
import { hear, isPointless, newLandlord } from "../../src/bot/empire";
import { isFairTarget, parley } from "../../src/bot/envoys";
import type { Landlord } from "../../src/bot/outlook";
import { ashore } from "../../src/bot/quay";
import { chooseFoe, isOver, type War, wage } from "../../src/bot/war";
import { REGION } from "../../src/content/holdings";
import type { PowerId } from "../../src/content/powers";
import { type Game, newGame, obey } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { domainOn, holdingOn } from "../../src/sim/holdings";
import type { Port } from "../../src/sim/market";
import { powerOf } from "../../src/sim/powers";
import { landOf, regionOf } from "../../src/sim/regions";
import { type Domain, type Holding, ticksIn } from "../../src/sim/state";
import { type Island, islandById, type Region } from "../../src/sim/world";
import { agreed, atWar, neighbours } from "../helpers/dealings";
import { anchorBy } from "../helpers/game";
import { hold, islandsIn } from "../helpers/upkeep";

/** The region next door is the bureau's, all of it, and everywhere else is somebody much stronger's. */
function crowded(strength = 5): { game: Game; me: Landlord; theirs: number[] } {
  const game = neighbours(0);
  game.world.ports = [];
  Object.assign(game.ship, {
    kind: "sloop",
    drive: "diesel",
    hands: 16,
    gear: ["muskets", "sails", "hold"],
  });
  Object.assign(game, { coin: 2000 });
  for (const land of game.world.islands) land.seen = true;
  const [first, second, next] = game.world.regions
    .filter((r) => r.ring === "rim" && r.id !== regionOf(game, game.home))
    .map((r) => r.id) as [number, number, number];
  for (const region of [first, second])
    for (const [i, id] of islandsIn(game, region).slice(0, REGION.hold).entries())
      hold(game, id, { garrison: 6, stability: 90, buildings: i === 0 ? ["office"] : [] });
  game.offices.open = [first, second];
  const theirs = islandsIn(game, next);
  game.domains = game.world.islands
    .filter((i) => i.id !== game.home && !holdingOn(game, i.id) && i.region !== 0)
    .map((i): Domain => {
      const near = theirs.includes(i.id);
      const by: PowerId = near ? "bureau" : "attendants";
      return { island: i.id, by, strength: near ? strength : 90, since: 0 };
    });
  return { game, me: newLandlord(WANT), theirs };
}

const warOn = (game: Game, on: PowerId, some: Partial<War> = {}): War => ({
  on,
  region: 0,
  planned: game.tick,
  begun: null,
  last: game.tick,
  won: 0,
  lost: 0,
  ...some,
});

describe("whether to go to war", () => {
  it("is thought of once there is nothing left to take without one, against whoever is weak and near", () => {
    const { game, me, theirs } = crowded();
    expect(chooseFoe(game, me)).toMatchObject({
      on: "bureau",
      region: regionOf(game, theirs[0] as number),
    });
    // Not with one next to it going free.
    const near = regionOf(game, theirs[0] as number) + 1;
    game.domains = game.domains.filter((d) => regionOf(game, d.island) !== near);
    expect(chooseFoe(game, me)).toBeNull();
  });

  it("is with whoever comes cheapest, whichever of them that is", () => {
    const picks = (near: PowerId, far: PowerId) => {
      const { game, me, theirs } = crowded();
      const home = landOf(game, game.home);
      const away = (region: number) => dist(game.world.regions[region] as Region, home);
      const its = regionOf(game, theirs[0] as number);
      const [last] = game.world.regions
        .filter((r) => r.ring === "rim" && r.difficulty <= 4 && r.id !== its)
        .sort((a, b) => away(b.id) - away(a.id));
      for (const d of game.domains) {
        const region = regionOf(game, d.island);
        if (region === its) d.by = near;
        if (region === last?.id) Object.assign(d, { by: far, strength: 5 });
      }
      return chooseFoe(game, me)?.on;
    };
    expect(picks("bureau", "salvage")).toBe("bureau");
    expect(picks("salvage", "bureau")).toBe("salvage");
  });

  it("isn't with somebody whose walls are too good for the ship", () => {
    const { game, me } = crowded(15);
    expect(chooseFoe(game, me)).toBeNull();
  });

  it("isn't without a crew of the size a sloop has, or the coin to pay for it", () => {
    const small = crowded();
    small.game.ship.kind = "cutter";
    small.game.ship.hands = 10;
    expect(chooseFoe(small.game, small.me)).toBeNull();
    const poor = crowded();
    poor.game.coin = 150;
    expect(chooseFoe(poor.game, poor.me)).toBeNull();
  });

  it("isn't with somebody it has a treaty with", () => {
    for (const kind of ["pact", "truce"] as const) {
      const { game, me } = crowded();
      agreed(game, "bureau", { kind, until: kind === "truce" ? game.tick + ticksIn(3) : null });
      expect(chooseFoe(game, me)).toBeNull();
    }
  });
});

describe("the letters of somebody who means to be at war", () => {
  it("offer its foe nothing, and everybody else what they were offered before", () => {
    const game = neighbours();
    const paid = (war: War | null) => {
      const letter = parley(game, war);
      return letter && "to" in letter ? letter.to : null;
    };
    expect(paid(null)).toBe("salvage");
    expect(paid(warOn(game, "salvage"))).toBe("unmoored");
    powerOf(game, "salvage").wants = { what: "tribute", coin: 5, until: game.tick + ticksIn(1) };
    expect(parley(game, warOn(game, "salvage"))).toEqual({
      type: "answer",
      to: "salvage",
      yes: false,
    });
  });

  it("wait until what was promised has run out before it attacks", () => {
    const { game, me, theirs } = crowded();
    const [island] = theirs as [number];
    me.war = warOn(game, "bureau");
    agreed(game, "bureau", { tribute: { by: "you", coin: 9, until: game.tick + ticksIn(4) } });
    expect(isFairTarget(game, me, island)).toBe(false);
    agreed(game, "bureau", {});
    expect(isFairTarget(game, me, island)).toBe(true);
    atWar(game, "bureau");
    expect(isFairTarget(game, me, island)).toBe(true);
  });
});

describe("when a war is over", () => {
  const over = (change: (game: Game, war: War) => void) => {
    const { game, theirs } = crowded();
    atWar(game, "bureau");
    const region = regionOf(game, theirs[0] as number);
    const war = warOn(game, "bureau", { region, begun: game.tick });
    change(game, war);
    return isOver(game, war);
  };

  it("has what it came for, is losing, is getting nowhere, or they have made peace", () => {
    expect(over(() => {})).toBe(false);
    expect(
      over((game, { region }) => {
        for (const id of islandsIn(game, region).slice(0, REGION.hold)) hold(game, id);
      }),
    ).toBe(true);
    expect(over((_, war) => Object.assign(war, { lost: 2 }))).toBe(true);
    expect(over((_, war) => Object.assign(war, { lost: 2, won: 1 }))).toBe(false);
    expect(over((game) => (game.tick += ticksIn(7)))).toBe(true);
    expect(over((game) => agreed(game, "bureau", { kind: "truce", until: game.tick + 9 }))).toBe(
      true,
    );
  });

  it("isn't followed by another at once, and is stopped by paying", () => {
    const { game, me } = crowded();
    atWar(game, "bureau");
    me.war = warOn(game, "bureau", { begun: game.tick, lost: 3 });
    wage(game, me);
    expect(me.war).toBeNull();
    game.tick += ticksIn(1);
    wage(game, me);
    expect(me.war).toBeNull();
    expect(chooseFoe(game, me)).toMatchObject({ on: "bureau" });
    for (const d of game.domains) if (d.by === "bureau") d.strength = 2;
    powerOf(game, "bureau").view = -100;
    expect(parley(game, me.war)).toMatchObject({ type: "propose", to: "bureau" });
  });

  it("counts what it has won and lost to that power only", () => {
    const { game, me } = crowded();
    me.war = warOn(game, "bureau");
    game.tick += 100;
    hear(game, me, [
      { type: "terms", power: "bureau", kind: "war", by: "you" },
      { type: "claimed", island: 3, how: "force" },
      { type: "claimed", island: 4, how: "outpost" },
      { type: "holding-lost", island: 5, why: "bureau" },
      { type: "holding-lost", island: 6, why: "salvage" },
    ]);
    expect(me.war).toMatchObject({ begun: game.tick, last: game.tick, won: 1, lost: 1 });
  });
});

describe("an island of its foe's", () => {
  it("is wanted by however strong the ship is with a full crew, and attacked only with one", () => {
    const { game, me, theirs } = crowded(8);
    const [island] = theirs as [number];
    me.war = warOn(game, "bureau");
    game.ship.hands = 8;
    const wanted = prizesOf(game, me).filter((p) => domainOn(game, p.project.island) !== null);
    expect(wanted.map((p) => p.project.island)).toContain(island);
    const project = { what: "claim", how: "force", island, needs: {} } as const;
    expect(isPointless(game, me, project)).toBe(false);
    anchorBy(game, islandById(game.world, island));
    const attacks = (hands: number) => {
      game.ship.hands = hands;
      me.project = project;
      for (let i = 0; i < 40; i++) {
        const order = ashore(game, me);
        if (!order) return false;
        if (order.type === "assault") return true;
        obey(game, order);
      }
      throw new Error("going in circles");
    };
    expect([attacks(9), attacks(16)]).toEqual([false, true]);
  });

  it("is worth a full crew, which nothing else is", () => {
    const hires = (how: "force" | "outpost") => {
      const { game, me, theirs } = crowded();
      const port = game.world.islands.find((i) => i.id === theirs[1]) as Island;
      game.world.ports.push({ ...(newGame("treaty").world.ports[0] as Port), island: port.id });
      anchorBy(game, port);
      game.ship.hands = 15;
      me.war = warOn(game, "bureau");
      me.project = { what: "claim", how, island: theirs[0] as number, needs: {} };
      for (let i = 0; i < 40; i++) {
        const order = ashore(game, me);
        if (!order) return false;
        if (order.type === "hire") return true;
        obey(game, order);
      }
      throw new Error("going in circles");
    };
    expect([hires("force"), hires("outpost")]).toEqual([true, false]);
  });

  it("has whoever can be spared left on it as soon as it is taken", () => {
    const leaves = (some: Partial<Holding>) => {
      const { game, me, theirs } = crowded();
      const [island] = theirs as [number];
      hold(game, island, { garrison: 0, stability: 35, ...some });
      anchorBy(game, islandById(game.world, island));
      game.ship.hands = 10;
      game.ship.hold.provisions = 0;
      return ashore(game, me);
    };
    expect(leaves({ how: "force" })).toMatchObject({ type: "station" });
    expect(leaves({ how: "outpost" })).not.toMatchObject({ type: "station" });
  });
});
