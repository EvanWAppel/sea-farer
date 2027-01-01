import { expect, it } from "vitest";
import { HULLS } from "../../src/content/hulls";
import { RADIUS, ROUGH, TICKS_PER_SECOND } from "../../src/content/tuning";
import { keepCompany, passBoats } from "../../src/sim/boats";
import { givePassage } from "../../src/sim/deep-passage";
import { canGetTo, crossingWear, tooDeepAt } from "../../src/sim/deeps";
import {
  canReach,
  crossingAt,
  depthAt,
  isWithin,
  passageTo,
  reachedFrom,
  watersOf,
} from "../../src/sim/depths";
import { canHappen } from "../../src/sim/events";
import { fieldAround } from "../../src/sim/field";
import { trackOf } from "../../src/sim/fleets";
import { embark } from "../../src/sim/game";
import { dist, polar, wrap } from "../../src/sim/geometry";
import { handlingOf, windOver } from "../../src/sim/handling";
import { attack, hail } from "../../src/sim/meeting";
import { following, reasonable, windFor } from "../../src/sim/reasonableSea";
import { passSky, weatherAt } from "../../src/sim/sky";
import { accessOf, fitness, sector, withinRim } from "../../src/sim/waterway";
import { homeBorder, pastEdge } from "../helpers/deeps";
import { addBoat } from "../helpers/fight";
import { freshGame } from "../helpers/game";
import { emptyRealm, give } from "../helpers/powers";
import { addWeather } from "../helpers/weather";

it("opens three rim seas each way to a brig and one to a steam skiff", () => {
  const game = freshGame("water");
  for (const r of game.world.regions.filter((r) => r.ring === "rim")) {
    Object.assign(game.ship, { kind: "brig", drive: "sail" });
    expect(canGetTo(game, r), r.name).toBe(r.difficulty <= 3);
    Object.assign(game.ship, { kind: "skiff", drive: "steam" });
    expect(canGetTo(game, r), r.name).toBe(r.difficulty <= 1);
  }
  expect(tooDeepAt(pastEdge(300, "cutter"))).toBe(0);
});

it("gives a sail a following wind on every heading at home", () => {
  const game = freshGame("water");
  const field = () => fieldAround(game, game.ship, game.ship).wind;
  const shared = field();
  for (const heading of [-2, 0, 2]) {
    game.ship.heading = heading;
    const other = addBoat(game, "trader", { heading: -heading });
    expect(windOver(game, other.ship).to).toBeCloseTo(-heading);
    expect(windOver(game, game.ship).to).toBeCloseTo(heading);
    expect(windOver(game, game.ship).strength).toBeGreaterThanOrEqual(0.8);
    expect(field()).toEqual(shared);
  }
});

it("leaves no storm force in the Reasonable Sea", () => {
  const game = freshGame("water");
  const spent = addWeather(game, { strength: 3 });
  expect(weatherAt(game, game.ship).force).toBe(0);
  const cloud = addWeather(game, { kind: "cloud" });
  game.tick = TICKS_PER_SECOND / 2;
  passSky(game);
  expect(game.sky.systems).toContain(cloud);
  expect(game.sky.systems).toContain(spent);
  expect(spent.kind).toBe("cloud");
  expect(game.sky.systems.some((s) => s.kind === "storm" && reasonable(game.world, s))).toBe(false);
});

it("counts the drive and one set of strakes, with the ocean reserved for frigates and up", () => {
  const game = embark("fit");
  for (const [drive, bonus] of Object.entries({
    sail: 0,
    steam: 1,
    solar: 1,
    diesel: 2,
    nuclear: 2,
  })) {
    Object.assign(game.ship, { kind: "brig", drive, gear: ["strakes", "strakes"] });
    expect(fitness(game.ship)).toBe(4 + bonus);
  }
  const deep = game.world.regions.find((r) => r.ring === "deep");
  if (!deep) throw Error("no ocean");
  expect(canGetTo(game, deep)).toBe(false);
  for (const kind of ["frigate", "leviathan"] as const) {
    Object.assign(game.ship, { kind, drive: "sail", gear: [] });
    expect(fitness(game.ship)).toBe(6);
    expect(canGetTo(game, deep)).toBe(false);
    givePassage(game);
    expect(canGetTo(game, deep)).toBe(true);
    game.deep.order = [];
    game.deep.sent = false;
  }
});

it("charges for the whole way between shelves, in both directions and at each hull's usual speed", () => {
  const game = embark("wear");
  const { ship, world } = game;
  const stretches = watersOf(world).crossings;
  expect(stretches.map((s) => s.roughness)).toEqual([1, 2, 3, 4, 5, 6, 6, 5, 4, 3, 2, 1]);
  for (const c of stretches) {
    const { start, end, roughness } = c;
    for (const kind of ["skiff", "cutter", "sloop"] as const) {
      Object.assign(ship, {
        kind,
        hands: HULLS[kind].minHands,
        anchored: false,
        hull: 100,
        rig: 100,
      });
      const n = Math.max(0, roughness - fitness(ship));
      const share = ROUGH.speed[n] as number;
      const base = handlingOf(game, c.from).speed;
      const speed = ((ROUGH.usual * HULLS[kind].speed) / HULLS.skiff.speed) * share;
      const ticks = Math.round((dist(start, end) / speed) * TICKS_PER_SECOND);
      const stride = TICKS_PER_SECOND;
      for (let i = 0; i < ticks; i += stride) {
        const at = (i + Math.min(stride, ticks - i) / 2) / ticks;
        ship.x = start.x + at * (end.x - start.x);
        ship.y = start.y + at * (end.y - start.y);
        // The whole-gap rate is unchanged. Inside a stop's shelf the ship gets a rest.
        const stop = watersOf(world).stops.get(c)?.shelf;
        const sheltered = stop && isWithin(stop, ship.x, ship.y);
        if (crossingAt(world, ship) !== (sheltered ? undefined : c)) throw Error("gap in crossing");
        if (sheltered) expect(tooDeepAt(game)).toBe(0);
        if (i === 0) expect(handlingOf(game).speed / base).toBeCloseTo(share);
        // Measure the uncapped rate separately from refusal and the homeward floor.
        ship.hull -=
          (crossingWear(ship, c, {
            x: ship.x - (end.x - start.x) / ticks,
            y: ship.y - (end.y - start.y) / ticks,
          }) *
            Math.min(stride, ticks - i)) /
          TICKS_PER_SECOND;
      }
      expect(100 - ship.hull).toBeCloseTo([0, 55, 110, 200, 320, 480, 640][n] as number, 1);
      if (n > 0)
        expect(crossingWear({ ...ship, anchored: true }, c)).toBeLessThan(crossingWear(ship, c));
    }
  }
});

it("agrees about passage and wear on each sea's own bearing", () => {
  const game = embark("bearing");
  const { world, ship } = game;
  const radius = watersOf(world).outer.reach + 10;
  for (const kind of ["cutter", "sloop", "brig"] as const) {
    ship.kind = kind;
    for (const side of [-1, 1]) {
      const at = polar(side * fitness(ship) * sector - Math.PI / 2, radius);
      expect(canReach(world, ship, at, accessOf(ship))).toBe(tooDeepAt(game, at) === 0);
    }
  }
});

it("takes the open arc past home when the shorter arc crosses the far side", () => {
  const game = embark("arc");
  const { world, ship } = game;
  Object.assign(ship, { kind: "brig", drive: "steam" });
  const access = accessOf(ship);
  const ends = world.regions
    .filter((r) => r.difficulty === 4)
    .map((r) => world.islands.find((i) => i.region === r.id));
  const [a, b] = ends;
  if (!a || !b) throw Error("no ends");
  const via = passageTo(world, a, b, access);
  expect(canReach(world, a, b, access)).toBe(true);
  expect(via.y).toBeLessThan(a.y);
  const track = trackOf(game, { from: a.id, to: b.id, left: 0, lands: 500 }, access);
  for (let t = 0; t <= 500; t++) {
    expect(tooDeepAt(game, track(t))).toBe(0);
    expect(depthAt(world, track(t))).not.toBe("ocean");
  }
  const seen = reachedFrom(world, a, access);
  for (const shelf of watersOf(world).shelves)
    expect(seen.has(shelf)).toBe(canReach(world, a, shelf, access));
});

it("still lets the player pick a fight with a trader", () => {
  const game = embark("quarrel");
  Object.assign(game.ship, { gear: ["muskets"], anchored: false, sail: 0 });
  const trader = addBoat(game, "trader");
  expect(hail(game, trader.id)).toEqual([]);
  expect(attack(game).some((e) => e.type === "battle-joined")).toBe(true);
});

it("breaks pursuit at the border even in wartime, and admits no hostile arrivals or events", () => {
  const game = embark("safety");
  const { world } = game;
  const home = world.regions.find((r) => r.difficulty === 0);
  const next = world.regions.find((r) => r.difficulty === 1);
  const power = game.powers[0];
  if (!home || !next || !power) throw Error("missing neighbours");
  power.terms.kind = "war";
  const pos = (s: number) => ({
    x: home.x + (next.x - home.x) * s,
    y: home.y + (next.y - home.y) * s,
  });
  expect(following(world, pos(0.51))).toBeGreaterThan(0);
  expect(following(world, pos(0.51))).toBeLessThan(1);
  Object.assign(game.ship, pos(0.499));
  const pirate = addBoat(game, "pirate", { ...pos(0.501), anchored: true }, { mood: "chasing" });
  for (const kind of ["patrol", "pirate", "warden", "raider", "trader"] as const)
    addBoat(game, kind, pos(0.49), { flag: power.id });
  game.tick = 1;
  passBoats(game);
  expect(game.boats).toEqual([pirate]);
  expect(pirate.mood).toBe("sailing");
  for (const id of ["rain", "tablecloth"] as const)
    expect(canHappen(game, id, ["sea"])).toBe(false);
  Object.assign(game.ship, { x: home.x, y: home.y, kind: "frigate", hands: 16 });
  game.boats = [];
  keepCompany(game);
  expect(game.boats.length).toBeGreaterThan(0);
  expect(game.boats.every((b) => !reasonable(world, b.ship) || b.kind === "trader")).toBe(true);
});

it("keeps patrols and flagged traders out of home waters even near a power", () => {
  const g = emptyRealm();
  const { at } = homeBorder(g);
  const seat = g.world.islands.find((i) => g.world.regions[i.region]?.difficulty === 1);
  if (!seat) throw Error("Missing seat");
  Object.assign(seat, at(50));
  give(g, "bureau", seat.id);
  Object.assign(g.ship, at(-3000), { kind: "frigate" });
  keepCompany(g);
  const home = g.boats.filter((b) => reasonable(g.world, b.ship));
  expect(home.length).toBeGreaterThan(0);
  for (const b of home) {
    expect(b.kind).toBe("trader");
    expect(b.flag).toBeUndefined();
  }
});

it("eases the wind through the shorter turn over 600 units outside home", () => {
  const g = freshGame("water");
  const { at } = homeBorder(g);
  const wind = { to: Math.PI - 1, strength: 1 };
  const heading = 1 - Math.PI;
  const direction = (off: number) => windFor(wind, heading, following(g.world, at(off))).to;
  expect(direction(-1)).toBeCloseTo(heading);
  expect(wrap(direction(1))).toBeCloseTo(heading);
  expect(wrap(direction(150) - Math.PI)).toBeGreaterThan(0.5);
  expect(Math.abs(direction(300))).toBeCloseTo(Math.PI);
  expect(direction(599)).toBeCloseTo(wind.to);
  expect(direction(600)).toBe(wind.to);
});

it("includes the centre bearing of the last open sea on either side", () => {
  for (const side of [-1, 1]) {
    for (let n = 1; n <= 5; n++) {
      const centre = side * n * sector - Math.PI / 2;
      expect(withinRim(polar(centre, RADIUS.rim), n)).toBe(true);
      expect(withinRim(polar(centre + side * 0.001, RADIUS.rim), n)).toBe(false);
    }
  }
});
