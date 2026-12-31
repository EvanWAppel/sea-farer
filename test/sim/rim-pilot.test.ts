import { expect, it } from "vitest";
import { HULLS, type HullId } from "../../src/content/hulls";
import { DISC, LANDING, TICKS_PER_SECOND as S } from "../../src/content/tuning";
import { siteBerth } from "../../src/sim/approach";
import { moor } from "../../src/sim/berth";
import { sameWaters } from "../../src/sim/depths";
import { embark, type Game, newGame } from "../../src/sim/game";
import { dist, type Vec } from "../../src/sim/geometry";
import { handlingFor } from "../../src/sim/handling";
import { LARGE, steerFor } from "../../src/sim/pilot";
import { type Ship, sail } from "../../src/sim/sailing";
import { islandById } from "../../src/sim/world";

const frozen = embark("s");
const gap = (p: Vec) => DISC.radius - Math.hypot(p.x, p.y);

function voyage(
  { world }: Game,
  ship: Ship,
  to: Vec,
  mark: Vec,
  reach: number,
  start: number,
  leads: boolean,
) {
  const how = handlingFor(ship, false);
  const near = { ...world };
  for (let t = 0; t < S * (leads ? 7200 : 600); t++) {
    if (t % (5 * S) === 0) {
      near.islands = world.islands.filter(
        (i) => i.reach >= LARGE || dist(ship, i) < 3000 + i.reach,
      );
      sameWaters(world, near);
    }
    const time = start + t / S;
    if (t % (leads ? 6 : 8) === 0)
      Object.assign(
        ship,
        steerFor({ world: near, ship, how, time, leads, draft: HULLS[ship.kind].draft }, to),
      );
    sail(ship, near, time, how);
    if (gap(ship) < 0) return "lost";
    if (dist(ship, mark) <= reach) return "arrived";
  }
  return "late";
}

it.each([60, 40])(
  "keeps a laden sloop with %d percent rig and hull on the disc for all 48 rim passages",
  (condition) => {
    const { world } = frozen;
    const rim = world.regions
      .filter((r) => r.ring === "rim")
      .map((r) => {
        const island = world.islands.find((i) => i.region === r.id);
        if (!island) throw Error("empty sea");
        return island;
      });
    const unfinished: string[] = [];
    expect(rim).toHaveLength(12);
    for (const [i, from] of rim.entries())
      for (const direction of [-1, 1])
        for (const start of [0, 2770]) {
          const to = rim[(i + direction + rim.length) % rim.length];
          if (!to) throw Error("no neighbour");
          const heading = Math.atan2(to.y - from.y, to.x - from.x);
          const ship: Ship = {
            ...frozen.ship,
            kind: "sloop",
            hands: HULLS.sloop.minHands,
            heading,
            speed: 0,
            anchored: false,
            rig: condition,
            hull: condition,
            hold: { ...frozen.ship.hold, ore: 60 },
          };
          for (let d = 0; ; d += 100) {
            if (d >= 4000) throw Error("no clear start");
            ship.x = from.x + Math.cos(heading) * d;
            ship.y = from.y + Math.sin(heading) * d;
            if (world.islands.every((i) => dist(i, ship) > i.reach + 80)) break;
          }
          expect(handlingFor(ship, false).speed).toBeCloseTo(condition === 60 ? 0.39 : 0.32, 2);
          const result = voyage(frozen, ship, to, to, to.reach + 300, start, true);
          if (result !== "arrived")
            unfinished.push(`${from.name} to ${to.name} at ${start}: ${result}`);
        }
    expect(unfinished).toEqual([]);
  },
);

it.each(["frozen", "a1", "a2"])(
  "reaches the 40 outermost rim berths in three winds on %s",
  (seed) => {
    const game = seed === "frozen" ? frozen : newGame(seed);
    const { world } = game;
    const berths: { kind: HullId; to: Vec; mark: Vec; reach: number }[] = [];
    for (const site of world.sites) {
      const sea = world.regions[site.region];
      if (sea?.ring !== "rim") continue;
      for (const kind of ["sloop", "frigate"] as const)
        berths.push({
          kind,
          to: siteBerth(game, sea, HULLS[kind].radius, site),
          mark: site,
          reach: LANDING,
        });
    }
    for (const port of world.ports) {
      const i = islandById(world, port.island);
      if (world.regions[i.region]?.ring !== "rim") continue;
      for (const kind of ["sloop", "frigate"] as const) {
        const to = moor(i, Math.atan2(i.y, i.x), kind);
        berths.push({ kind, to, mark: to, reach: 90 });
      }
    }
    const nearest = berths.sort((a, b) => gap(a.to) - gap(b.to)).slice(0, 40);
    expect(nearest).toHaveLength(40);
    const missed: string[] = [];
    for (const { kind, to, mark, reach } of nearest)
      for (const start of [200, 1500, 3100]) {
        const ship = {
          ...game.ship,
          kind,
          hands: HULLS[kind].minHands,
          x: to.x * 0.95,
          y: to.y * 0.95,
          heading: 0,
          speed: 0,
          anchored: false,
        };
        while (world.islands.some((i) => dist(i, ship) < i.reach + 120)) {
          if (Math.hypot(ship.x, ship.y) < 1) throw Error("no clear start");
          ship.x *= 0.997;
          ship.y *= 0.997;
        }
        const result = voyage(game, ship, to, mark, reach, start, false);
        if (result !== "arrived")
          missed.push(`${kind} at ${start}, gap ${Math.round(gap(to))}: ${result}`);
      }
    expect(missed).toEqual([]);
  },
);
