import { describe, expect, it } from "vitest";
import { HULL_IDS, HULLS, type HullId } from "../../src/content/hulls";
import { CREW, REGIONS } from "../../src/content/tuning";
import { moor } from "../../src/sim/berth";
import { givePassage } from "../../src/sim/deep-passage";
import { canReach } from "../../src/sim/depths";
import { type Command, type Game, obey, step } from "../../src/sim/game";
import { dist, TAU, type Vec } from "../../src/sim/geometry";
import { sailToward } from "../../src/sim/pilot";
import { atCoast, coastRadius, type Island, islandById } from "../../src/sim/world";
import { layUp } from "../helpers/fleet";
import { freshGame, ofType } from "../helpers/game";

/** Sailing has to stay sound for ships far bigger than the one the planet was measured for. */

const S = 30;
const angleFrom = (island: Island, at: Vec) => Math.atan2(at.y - island.y, at.x - island.x);

/** A new game, begun by changing to this hull at home, with just enough hands. */
function setOff(kind: HullId, seed: string): Game {
  const game = freshGame(seed);
  game.nextEvent = 1e6;
  layUp(game, kind, { hands: HULLS[kind].minHands - Math.min(3, HULLS[kind].minHands - 1) });
  expect(obey(game, { type: "take-ship", which: 0 })).toEqual([]);
  return game;
}

/** Sail until `there`, with nobody else about and enough to eat. Returns the damage done on the way. */
function sailUntil(game: Game, to: () => Vec, there: () => boolean, seconds: number): number {
  let damage = 0;
  const { ship, world } = game;
  for (let t = 0; t < seconds * S && !there(); t += 5) {
    let orders: Command[] = sailToward(game, to());
    ship.hold.provisions = 5;
    for (let i = 0; i < 5; i++) {
      for (const hit of ofType(step(game, orders), "aground")) damage += hit.damage;
      game.boats = [];
      orders = [];
    }
    for (const island of world.islands) {
      const off = dist(ship, island);
      if (off > island.reach + HULLS[ship.kind].radius) continue;
      const shore = coastRadius(island, angleFrom(island, ship)) + HULLS[ship.kind].radius;
      expect(off).toBeGreaterThan(shore - 0.01);
    }
  }
  expect(there()).toBe(true);
  return damage;
}

const PLANETS = ["hull-0", "hull-3", "hull-5"];

describe.each(HULL_IDS)("a %s", (kind) => {
  it.each(PLANETS)("leaves home, calls at the ports it can get to, and comes back: %s", (seed) => {
    const game = setOff(kind, seed);
    if (HULLS[kind].draft === "ocean") givePassage(game);
    game.quiet = 1e8;
    const { ship, world } = game;
    expect.soft(world.hazards.length).toBeGreaterThan(0);
    expect.soft(world.relics.length).toBeGreaterThan(0);
    expect(game.sky.systems.length).toBeGreaterThan(0);
    expect(game.sky.brews).toBeLessThan(1e9);
    const home = islandById(world, game.home);
    const ports = world.ports
      .map((p) => islandById(world, p.island))
      .filter((i) => canReach(world, home, i, HULLS[kind].draft))
      .sort((a, b) => dist(a, home) - dist(b, home))
      .slice(0, 3);
    expect(ports.length).toBeGreaterThan(1);
    // The last leg home goes back up the slope to the spring.
    if (HULLS[kind].draft !== "shallow") {
      const last = ports.at(-1);
      if (!last) throw Error("missing last port");
      expect(last.region).not.toBe(home.region);
      expect(last.y).toBeGreaterThan(home.y);
    }
    let damage = 0;
    for (const to of [...ports, home]) {
      const road = () => moor(to, angleFrom(to, ship), kind);
      const limit = 600 * Math.max(1, Math.ceil(dist(ship, to) / 8200));
      damage += sailUntil(game, road, () => atCoast(to, ship), limit);
      expect(step(game, [{ type: "anchor", down: true }])).not.toContainEqual({
        type: "anchor-dragged",
      });
    }
    // The big ones may touch a coast as they swing round. Nothing should break.
    expect(damage).toBeLessThan(3);
    expect(game.losses).toBe(0);
  });

  it("turns out of the deepest bays there are, with its nose on the beach", () => {
    const game = setOff(kind, "bay-0");
    const { ship, world } = game;
    const { radius } = HULLS[kind];
    /** The deepest hollow in a coast: which way it lies, and how far it goes in. */
    const hollow = ({ coast }: Island) =>
      coast
        .map((r, i) => {
          const beside = [i + 3, i - 3].map((n) => coast.at(n % coast.length) as number);
          return { angle: (i / coast.length) * TAU, deep: Math.min(...beside) - r };
        })
        .reduce((a, b) => (b.deep > a.deep ? b : a));
    const bays = world.islands
      .filter((i) => i.region !== 0 && world.regions[i.region]?.ring !== "rim")
      .map((island) => ({ island, ...hollow(island) }))
      .sort((a, b) => b.deep - a.deep)
      .slice(0, 6);
    for (const { island, angle } of bays) {
      const at = (off: number) => ({
        x: island.x + Math.cos(angle) * off,
        y: island.y + Math.sin(angle) * off,
      });
      Object.assign(ship, at(coastRadius(island, angle) + radius));
      Object.assign(ship, { heading: angle + Math.PI, speed: 0, turn: 0, aground: island.id });
      const out = at(island.reach + 400);
      sailUntil(
        game,
        () => out,
        () => dist(ship, island) > island.reach + 200,
        240,
      );
    }
  });
});

it("any two of the biggest ship can pass in the narrowest channel", () => {
  const widest = Math.max(...HULL_IDS.map((id) => HULLS[id].radius));
  expect(REGIONS.minChannel).toBeGreaterThan(widest * 2 * 3);
});

it("each hull eats more in a day than the one before, with the least crew that can sail it", () => {
  const eats = HULL_IDS.map((id) => HULLS[id].minHands * CREW.eats);
  for (const [i, n] of eats.entries()) expect(n).toBeGreaterThan(eats[i - 1] ?? 0);
});
