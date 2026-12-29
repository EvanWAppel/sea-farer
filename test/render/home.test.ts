import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DRAWING, SETTLEMENT, SITE_ART } from "../../src/content/drawing";
import { HARBOUR_ART, HARBOUR_LEVELS } from "../../src/content/harbour";
import type { Camera } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import {
  drawHome,
  HOME_KINDS,
  homeParts,
  homePicture,
  homeRooms,
  homeSpot,
} from "../../src/render/home";
import { sitePicture, siteSpot } from "../../src/render/illustrations";
import { settlementSpot } from "../../src/render/settlements";
import { type Game, newGame } from "../../src/sim/game";
import { dist, polar, TAU, wrap } from "../../src/sim/geometry";
import { builtAt } from "../../src/sim/harbour";
import { parseSave, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { coastRadius, islandById } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { anchorHome } from "../helpers/game";
import { setHome } from "../helpers/harbour";
import { hullOf, inside, opsOf, painted, pointsOf, strongest } from "../helpers/pictures";

const CLOSE = DRAWING.zoom.full * 2;
const LEVELS = HARBOUR_LEVELS.map((_, i) => i + 1);

/** A game with home at a level, and perhaps the next one under way. */
function scene(level = 1, improving = false) {
  const game = newGame("Gasket Proper");
  setHome(game, level);
  if (improving) game.jobs = [{ level: level + 1, ticks: ticksIn(1) }];
  return { game, island: islandById(game.world, game.home) };
}

const view = (at: { x: number; y: number }, zoom = CLOSE): Camera => ({
  x: at.x,
  y: at.y,
  zoom,
  width: 1280,
  height: 800,
});

/** Where on the chart home's settlement stands. */
function townOf(game: Game) {
  const island = islandById(game.world, game.home);
  const spot = homeSpot(island, game.world.sites);
  const shore = polar(spot, coastRadius(island, spot));
  return { x: island.x + shore.x, y: island.y + shore.y };
}

function drawn(game: Game, camera = view(townOf(game))): string[] {
  const { ctx, log } = fakeCanvas();
  drawHome(ctx, game, camera, 1 / camera.zoom);
  return log;
}

/** Planets enough that what holds on all of them is no accident of one coast. */
const PLANETS = [..."abcdefghijklmnopqrst"];
/** Everything home has by its last level. */
const GREAT = homeParts({ level: HARBOUR_LEVELS.length, going: false });

/** Every point of the drawings of the places to work on an island, about the middle of it. */
function workedOn(game: Game, island: { id: number; x: number; y: number; reach: number }) {
  return game.world.sites
    .filter((site) => site.island === island.id)
    .flatMap((site) =>
      pointsOf(sitePicture(site, island) ?? []).map(
        ([x, y]) => [x + site.x - island.x, y + site.y - island.y] as [number, number],
      ),
    );
}

const pictureAt = (level: number, improving = false) => {
  const { game, island } = scene(level, improving);
  return opsOf(homePicture(island, homeParts(builtAt(game)), game.world.sites));
};

describe("home drawn at its level", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it("has a part for every level to put up, a drawing for every part and a place for each", () => {
    const put = HARBOUR_LEVELS.flatMap(({ id }) => [...HARBOUR_ART.parts[id]]);
    expect([...put].sort()).toEqual([...HOME_KINDS].sort());
    expect(new Set(put).size).toBe(put.length);
    expect(Object.keys(HARBOUR_ART.slots).sort()).toEqual([...HOME_KINDS].sort());
    expect(Object.keys(HARBOUR_ART.room).sort()).toEqual([...HOME_KINDS].sort());
    for (const { id } of HARBOUR_LEVELS) expect(HARBOUR_ART.parts[id].length).toBeGreaterThan(0);
  });

  it("starts as a beach, a post and a shed, and has everything by the last level", () => {
    expect(homeParts({ level: 1, going: false })).toEqual(
      ["beach", "post", "shed"].map((kind) => ({ kind, done: true })),
    );
    const last = homeParts({ level: HARBOUR_LEVELS.length, going: false });
    expect(last.map((p) => p.kind).sort()).toEqual([...HOME_KINDS].sort());
    expect(last.every((p) => p.done)).toBe(true);
  });

  it("draws every level differently from the one before, with everything that was there still there", () => {
    const pictures = LEVELS.map((level) => pictureAt(level));
    expect(new Set(pictures.map((ops) => ops.join("|"))).size).toBe(LEVELS.length);
    for (let i = 1; i < pictures.length; i++) {
      const [before, after] = [pictures[i - 1] ?? [], pictures[i] ?? []];
      expect(after.length).toBeGreaterThan(before.length);
      for (const ops of before) expect(after).toContain(ops);
    }
  });

  it("draws each part its own way, and half built another way again", () => {
    const { island } = scene();
    const pictures = HOME_KINDS.flatMap((kind) =>
      // Home begins with the first level's parts, so nobody sees those going up.
      (HARBOUR_ART.parts.landing as readonly string[]).includes(kind)
        ? [opsOf(homePicture(island, [{ kind, done: true }])).join("|")]
        : [true, false].map((done) => opsOf(homePicture(island, [{ kind, done }])).join("|")),
    );
    expect(new Set(pictures).size).toBe(pictures.length);
    for (const ops of pictures) expect(ops.length).toBeGreaterThan(100);
  });

  it("draws the next level's parts going up while it is under way", () => {
    for (const level of LEVELS.slice(0, -1)) {
      const next = HARBOUR_LEVELS[level]?.id;
      if (!next) throw new Error("no next level");
      const parts = homeParts({ level, going: true });
      expect(parts.filter((p) => !p.done).map((p) => p.kind)).toEqual([...HARBOUR_ART.parts[next]]);
      const going = pictureAt(level, true);
      expect(going).not.toEqual(pictureAt(level));
      expect(going).not.toEqual(pictureAt(level + 1));
      for (const ops of pictureAt(level)) expect(going).toContain(ops);
    }
  });

  it("has nothing going up at the last level, whatever the state says", () => {
    const last = HARBOUR_LEVELS.length;
    expect(homeParts({ level: last, going: true })).toEqual(
      homeParts({ level: last, going: false }),
    );
  });

  it("keeps to the coast, about its spot", () => {
    const { game, island } = scene(HARBOUR_LEVELS.length);
    const town = townOf(game);
    const spot = { x: town.x - island.x, y: town.y - island.y };
    const far = SETTLEMENT.size.max * HARBOUR_ART.reach;
    for (const [x, y] of pointsOf(homePicture(island, homeParts(builtAt(game)), game.world.sites)))
      expect(dist({ x, y }, spot)).toBeLessThan(far);
  });

  it("keeps every part inside the room it says it takes, built or half built", () => {
    for (const seed of PLANETS.slice(0, 8)) {
      const game = newGame(seed);
      const island = islandById(game.world, game.home);
      const rooms = homeRooms(island, game.world.sites);
      expect(new Set(rooms.map((room) => room.kind))).toEqual(new Set(HOME_KINDS));
      for (const kind of HOME_KINDS)
        for (const done of [true, false]) {
          const own = rooms.filter((room) => room.kind === kind);
          for (const [x, y] of pointsOf(homePicture(island, [{ kind, done }], game.world.sites)))
            expect(
              own.some((room) => dist({ x, y }, room) <= room.r),
              `${seed}: the ${kind}${done ? "" : ", going up"}, at ${x},${y}`,
            ).toBe(true);
        }
    }
  });

  it("stands where a settlement would, unless a place to work is in the way of what it will have", () => {
    const moved: string[] = [];
    for (const seed of PLANETS) {
      const game = newGame(seed);
      const island = islandById(game.world, game.home);
      const { sites } = game.world;
      const spot = homeSpot(island, sites);
      if (spot !== settlementSpot(island, sites)) moved.push(seed);
      // The same every time, on a copy of the island, and after a save.
      expect(homeSpot(island, sites)).toBe(spot);
      expect(homeSpot({ ...island }, [...sites])).toBe(spot);
      const saved = parseSave(writeSave(game));
      expect(homeSpot(islandById(saved.world, saved.home), saved.world.sites)).toBe(spot);
      // Clear of every place to work on the island and of its drawing, by the room it wants.
      const want = HARBOUR_ART.apart * SETTLEMENT.size.max - 1e-6;
      for (const room of homeRooms(island, sites)) {
        expect(Math.abs(wrap(Math.atan2(room.y, room.x) - Math.PI / 2))).toBeGreaterThanOrEqual(
          SETTLEMENT.name * TAU,
        );
        for (const site of sites.filter((one) => one.island === island.id)) {
          const at = { x: site.x - island.x, y: site.y - island.y };
          const drawing = siteSpot(site, island);
          const middle = { x: at.x + drawing.x, y: at.y + drawing.y };
          expect(dist(room, at) - room.r - SITE_ART.clear, seed).toBeGreaterThanOrEqual(want);
          expect(dist(room, middle) - room.r - drawing.r, seed).toBeGreaterThanOrEqual(want);
        }
      }
    }
    // Some of them had to move, and most of them hadn't.
    expect(moved.length).toBeGreaterThan(0);
    expect(moved.length).toBeLessThan(PLANETS.length / 2);
  });

  it("doesn't move when a place to work is found, or a level is built", () => {
    const { game, island } = scene(1);
    const spot = homeSpot(island, game.world.sites);
    for (const site of game.world.sites) site.known = !site.known;
    setHome(game, HARBOUR_LEVELS.length);
    expect(homeSpot(island, game.world.sites)).toBe(spot);
    expect(homeSpot({ ...island }, game.world.sites)).toBe(spot);
  });

  it("keeps clear of the drawings of its own places to work, on any planet", () => {
    for (const seed of PLANETS) {
      const game = newGame(seed);
      const island = islandById(game.world, game.home);
      const worked = workedOn(game, island);
      expect(worked.length, seed).toBeGreaterThan(100);
      for (const part of GREAT) {
        const points = pointsOf(homePicture(island, [part], game.world.sites));
        const hull = hullOf(points);
        expect(
          worked.filter((point) => inside(point, hull)),
          `${seed}, the ${part.kind}`,
        ).toEqual([]);
        // Nor does any line of one come up against a line of the other.
        const xs = points.map(([x]) => x);
        const ys = points.map(([, y]) => y);
        const [left, right] = [Math.min(...xs) - 2, Math.max(...xs) + 2];
        const [top, bottom] = [Math.min(...ys) - 2, Math.max(...ys) + 2];
        const by = worked.filter(([u, v]) => u > left && u < right && v > top && v < bottom);
        const touching = by.filter(([u, v]) =>
          points.some(([x, y]) => Math.hypot(x - u, y - v) <= 2),
        );
        expect(touching, `${seed}, by the ${part.kind}`).toEqual([]);
      }
    }
  });

  it("is drawn on the chart at home, more of it at each level", () => {
    const counts = LEVELS.map((level) => painted(drawn(scene(level).game)));
    expect(counts[0]).toBeGreaterThan(0);
    for (let i = 1; i < counts.length; i++)
      expect(counts[i]).toBeGreaterThan(counts[i - 1] as number);
    const { game, island } = scene(2);
    expect(drawn(game)).toContain(`translate(${island.x},${island.y})`);
  });

  it("draws what is going up as well, and differently once it is up", () => {
    const { game } = scene(2, true);
    const going = drawn(game);
    expect(painted(going)).toBeGreaterThan(painted(drawn(scene(2).game)));
    setHome(game, 3);
    expect(drawn(game)).not.toEqual(going);
  });

  it("draws the same thing every time, and after a save", () => {
    const { game } = scene(3, true);
    const first = drawn(game);
    expect(painted(first)).toBeGreaterThan(0);
    expect(drawn(game)).toEqual(first);
    expect(drawn(parseSave(writeSave(game)))).toEqual(first);
  });

  it("draws nothing if home has not been seen", () => {
    const { game, island } = scene(4);
    island.seen = false;
    expect(drawn(game)).toEqual([]);
  });

  it("draws nothing below the zoom drawings start at, and comes in above it", () => {
    const { game } = scene(3);
    const { from, full } = DRAWING.zoom;
    const at = townOf(game);
    expect(drawn(game, view(at, from * 0.99))).toEqual([]);
    const faint = strongest(drawn(game, view(at, (from + full) / 2)));
    expect(faint).toBeGreaterThan(0);
    expect(faint).toBeLessThan(strongest(drawn(game, view(at, full))));
  });

  it("draws nothing when home is off the screen", () => {
    const { game, island } = scene(5);
    const away = island.reach + SETTLEMENT.size.max * HARBOUR_ART.reach + (640 + 50) / CLOSE;
    expect(drawn(game, view({ x: island.x + away, y: island.y }))).toEqual([]);
  });

  it("makes its shapes once, and again only when the level changes or work begins or ends", () => {
    let made = 0;
    class Counted extends FakePath {
      constructor() {
        super();
        made++;
      }
    }
    vi.stubGlobal("Path2D", Counted);
    const { game } = scene(2);
    drawn(game);
    const once = made;
    expect(once).toBeGreaterThan(0);
    drawn(game, view(townOf(game), CLOSE * 1.3));
    game.tick += 500;
    drawn(game);
    expect(made).toBe(once);
    game.jobs = [{ level: game.harbour.level + 1, ticks: ticksIn(2) }];
    drawn(game);
    const going = made;
    expect(going).toBeGreaterThan(once);
    // A day nearer to done is the same picture.
    game.tick += ticksIn(1);
    drawn(game);
    expect(made).toBe(going);
    setHome(game, 3);
    drawn(game);
    expect(made).toBeGreaterThan(going);
    vi.stubGlobal("Path2D", FakePath);
  });

  it("changes nothing in the game", () => {
    const { game } = scene(3, true);
    const before = structuredClone(game);
    drawn(game);
    expect(game).toEqual(before);
  });

  it("is on the chart, over the land", () => {
    const { game, island } = scene(1);
    anchorHome(game);
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, prepareChart(game.world), {
      camera: view(townOf(game), 0.62),
      ship: game.ship,
      wake: [],
      boats: [],
      game,
      dpr: 1,
    });
    const shed = opsOf(homePicture(island, [{ kind: "shed", done: true }], game.world.sites))[2];
    const at = log.indexOf(`stroke(${shed})`);
    expect(at).toBeGreaterThan(-1);
    const land = log.findIndex((l) => l.startsWith("fill(") && l.includes("quadraticCurveTo"));
    expect(land).toBeGreaterThan(-1);
    expect(land).toBeLessThan(at);
  });
});
