import { describe, expect, it } from "vitest";
import { MACHINERY, RELIC_KINDS, RELICS, RIM_SEA } from "../../src/content/rim";
import { DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
import { fieldAround } from "../../src/sim/field";
import { currentAt, windAt } from "../../src/sim/fields";
import { dist, wrap } from "../../src/sim/geometry";
import { anchorOf, handlingAt, handlingOf } from "../../src/sim/handling";
import { canReturn, sailToward } from "../../src/sim/pilot";
import { bandOf, bandOrHub } from "../../src/sim/regions";
import { currentShare, windIn } from "../../src/sim/relics";
import { secondsOf, ticksIn } from "../../src/sim/state";
import { generateWorld, regionAt } from "../../src/sim/world";
import { seaOf } from "../helpers/difficulty";
import { addHazard, addRelic, outThere } from "../helpers/edge";
import { addBoat } from "../helpers/fight";
import { ofType, run } from "../helpers/game";

const fed = (kind: "stiller" | "bellows" | "ear", days = 2) => {
  const game = outThere();
  const relic = addRelic(game, kind, { until: game.tick + ticksIn(days) });
  return { game, relic };
};

describe("where the old machinery is", () => {
  it("is in open water, clear of everything, one to a region at most and nearly always one at the rim", () => {
    const { apart } = RIM_SEA;
    for (const seed of ["one", "two", "three"]) {
      const world = generateWorld(`relics-${seed}`);
      for (const { id, ring } of world.regions) {
        const here = world.relics.filter((r) => r.region === id);
        const most = ring === "hub" ? 0 : RIM_SEA.relics[bandOf(seaOf(world.regions, id))][1];
        expect(here.length).toBeLessThanOrEqual(most);
      }
      const atRim = world.regions.filter((r) => bandOrHub(r) === "hard").length;
      expect(world.relics.length).toBeGreaterThan(atRim - 2);
      expect(new Set(world.relics.map((r) => r.kind)).size).toBe(RELIC_KINDS.length);
      for (const r of world.relics) {
        expect(regionAt(world, r).id).toBe(r.region);
        for (const i of world.islands) expect(dist(i, r) - i.reach).toBeGreaterThan(apart.coast);
        for (const s of world.sites) expect(dist(s, r)).toBeGreaterThan(apart.site);
        for (const h of world.hazards) expect(dist(h, r)).toBeGreaterThan(h.reach);
      }
    }
  });
});

describe("feeding one", () => {
  const beside = () => {
    const game = outThere();
    const relic = addRelic(game, "stiller");
    game.ship.anchored = true;
    game.ship.hold.metal = 20;
    return { game, relic };
  };
  const feed = [{ type: "feed", relic: 0 }] as const;

  it("costs what it eats, and it works for so many days", () => {
    const { game, relic } = beside();
    expect(ofType(run(game, 1, [...feed]), "relic-fed")).toHaveLength(1);
    expect(game.ship.hold.metal).toBe(20 - RELICS.stiller.amount);
    expect((relic.until as number) - game.tick).toBeCloseTo(ticksIn(RELICS.stiller.days), -1);
  });

  it("adds more days each time, up to so many meals", () => {
    const { game, relic } = beside();
    for (let n = 1; n <= MACHINERY.meals; n++) {
      expect(ofType(run(game, 1, [...feed]), "refused")).toEqual([]);
      const days = ((relic.until as number) - game.tick) / ticksIn(1);
      expect(days).toBeCloseTo(n * RELICS.stiller.days, 1);
    }
    expect(run(game, 1, [...feed])).toContainEqual({ type: "refused", why: "not-now" });
    expect(game.ship.hold.metal).toBe(20 - MACHINERY.meals * RELICS.stiller.amount);
  });

  it("is refused from too far, under way, or with too little", () => {
    const why = (change: (g: ReturnType<typeof outThere>) => void) => {
      const { game } = beside();
      change(game);
      return ofType(run(game, 1, [...feed]), "refused")[0]?.why;
    };
    expect(why((g) => (g.ship.x += MACHINERY.reach + 5))).toBe("too-far");
    expect(why((g) => (g.ship.anchored = false))).toBe("not-stopped");
    expect(why((g) => (g.ship.hold.metal = RELICS.stiller.amount - 1))).toBe("short");
  });

  it("stops when it has run down, and says so", () => {
    const { game, relic } = fed("stiller");
    relic.until = game.tick + 5;
    expect(ofType(run(game, 30), "relic-stopped")).toEqual([{ type: "relic-stopped", relic: 0 }]);
    expect(relic.until).toBeNull();
  });
});

describe("the stiller", () => {
  it("takes most of the current out of its region, for everybody, and out of no other", () => {
    const { game } = fed("stiller");
    const { x, y } = game.ship;
    expect(handlingOf(game).current).toBeCloseTo(MACHINERY.still);
    const boat = addBoat(game, "trader");
    expect(handlingAt(game, boat.ship, false).current).toBeCloseTo(MACHINERY.still);
    const drift = () => {
      const from = { ...game.ship };
      run(game, TICKS_PER_SECOND);
      return dist(from, game.ship);
    };
    const slow = drift();
    Object.assign(game.ship, { x, y });
    game.world.relics = [];
    expect(slow).toBeCloseTo(drift() * MACHINERY.still, 1);
    const { game: other } = fed("stiller");
    expect(handlingOf(other, { x: -x, y: -y }).current).toBe(1);
  });

  it("lets an anchor hold where the water has mostly stopped, and brings a ship back", () => {
    const { game, relic } = fed("stiller");
    const out = Math.hypot(relic.x, relic.y);
    const at = {
      x: (relic.x / out) * (DISC.radius - 700),
      y: (relic.y / out) * (DISC.radius - 700),
    };
    if (regionAt(game.world, at).id !== relic.region) throw new Error("another region");
    expect(anchorOf(game, at)).toBeCloseTo(1 / MACHINERY.still);
    expect(canReturn(game, at)).toBe(true);
    game.world.relics = [];
    expect(canReturn(game, at)).toBe(false);
    expect(Math.hypot(currentAt(game.world, at).x, currentAt(game.world, at).y)).toBeGreaterThan(
      63,
    );
  });

  it("stills the water that a fight is fought on", () => {
    const { game, relic } = fed("stiller");
    const out = Math.hypot(relic.x, relic.y);
    const at = {
      x: (relic.x / out) * (DISC.radius - 700),
      y: (relic.y / out) * (DISC.radius - 700),
    };
    // How many turns it takes to be carried a hex.
    const every = () => fieldAround(game, at, at).drift?.every ?? Number.POSITIVE_INFINITY;
    const still = every();
    game.world.relics = [];
    expect(still).toBeGreaterThan(every());
  });

  it("is counted on only for as far as it reaches", () => {
    const { game, relic } = fed("stiller");
    const { x, y } = relic;
    const out = Math.hypot(x, y);
    const far = { x: (-x / out) * (DISC.radius - 400), y: (-y / out) * (DISC.radius - 400) };
    // From inside, a place in another region on the way over the edge is no safer than it was.
    const inside = canReturn(game, far);
    game.world.relics = [];
    expect(inside).toBe(canReturn(game, far));
    expect(inside).toBe(false);
  });

  it("lets the current back in by degrees", () => {
    const { game, relic } = fed("stiller");
    const share = (days: number) =>
      currentShare({ ...game, tick: (relic.until as number) - ticksIn(days) }, relic);
    expect(share(1)).toBeCloseTo(MACHINERY.still);
    expect(share(MACHINERY.fades / 2)).toBeCloseTo((1 + MACHINERY.still) / 2);
    expect(share(0.001)).toBeGreaterThan(0.99);
  });
});

describe("the bellows", () => {
  it("bring the wind round after the ship, at their own pace, and keep it there", () => {
    const { game, relic } = fed("bellows");
    relic.toward = 0;
    game.ship.heading = 2;
    run(game, TICKS_PER_SECOND);
    expect(relic.toward).toBeCloseTo(MACHINERY.comesRound, 1);
    run(game, TICKS_PER_SECOND * 5);
    expect(relic.toward).toBeCloseTo(game.ship.heading, 3);
    const wind = windIn(game.world, game.ship, secondsOf(game));
    expect(wind.to).toBeCloseTo(game.ship.heading, 3);
    expect(wind.strength).toBeGreaterThanOrEqual(MACHINERY.blows);
  });

  it("make any course a good one, so a ship can't be stuck in them", () => {
    for (const way of [0, 1.6, 3.2, 4.8]) {
      const { game, relic } = fed("bellows");
      // The worst start there is: dead into it.
      Object.assign(relic, { toward: wrap(way + Math.PI) });
      game.ship.heading = way;
      const to = { x: relic.x + Math.cos(way) * 900, y: relic.y + Math.sin(way) * 900 };
      let seconds = 0;
      while (dist(game.ship, to) > 80 && seconds++ < 30) run(game, 30, sailToward(game, to));
      expect(seconds).toBeLessThan(18);
    }
  });

  it("are counted on by whoever asks whether there is a way back", () => {
    const { game, relic } = fed("bellows");
    const out = Math.hypot(relic.x, relic.y);
    // Blowing straight out, as they do behind a ship on its way out.
    relic.toward = Math.atan2(relic.y, relic.x);
    let share = 0.8;
    const at = () => ({
      x: (relic.x / out) * (DISC.radius - (1 - share) * 16800),
      y: (relic.y / out) * (DISC.radius - (1 - share) * 16800),
    });
    while (canReturn(game, at())) share += 0.005;
    const led = share;
    relic.until = null;
    game.world.wind = { heading: relic.toward, phases: [0, 0, 0, 0] };
    share = 0.9;
    game.world.wind.heading += relic.toward - windAt(game.world.wind, at(), secondsOf(game)).to;
    share = 0.8;
    while (canReturn(game, at())) share += 0.005;
    expect(led).toBeGreaterThan(share + 0.02);
  });

  it("blow for one region, and give the wind back when they stop", () => {
    const { game, relic } = fed("bellows");
    relic.toward = 3;
    const { world, ship } = game;
    const far = { x: -ship.x, y: -ship.y };
    expect(windIn(world, far, 0).to).not.toBe(3);
    relic.until = null;
    expect(windIn(world, ship, 0).to).not.toBe(3);
  });
});

describe("the ear", () => {
  it("puts what is in its region on the chart, and nothing else", () => {
    const { game } = fed("ear");
    const { x, y } = game.ship;
    const here = addHazard(game, "light", 2000, 0, { known: false });
    const other = addHazard(game, "light", -2 * x, -2 * y, {
      known: false,
      region: game.region + 1,
    });
    const island = game.world.islands[0];
    if (!island) throw new Error("no islands");
    game.world.islands.push({
      ...island,
      id: 900,
      region: game.region,
      x: x + 2500,
      y,
      seen: false,
    });
    run(game, 30);
    expect(here.known).toBe(true);
    expect(other.known).toBe(false);
    expect(game.world.islands.at(-1)?.seen).toBe(true);
  });
});
