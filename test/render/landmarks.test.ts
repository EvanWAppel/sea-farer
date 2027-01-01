import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LANDMARKS, MARK_IDS, MARKS, type MarkId } from "../../src/content/tales";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { drawLandmarks, writeHearsay } from "../../src/render/landmarks";
import { QUEST_MARK } from "../../src/render/marks";
import type { Box } from "../../src/render/names";
import { embark, type Game, newGame } from "../../src/sim/game";
import { polar } from "../../src/sim/geometry";
import { islandById } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { anchorBy } from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";

function drawing(game: Game, zoom: number, open: number): string[] {
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    camera: viewFor(game.ship, zoom, open, 1280, 800),
    ship: game.ship,
    wake: [],
    boats: game.boats,
    game,
    dpr: 1,
  });
  return log;
}

/** A game with one landmark, on an island right beside the ship. */
function by(id: MarkId, seen: boolean): Game {
  const game = newGame("drawn");
  for (const l of game.world.landmarks) islandById(game.world, l.island).name = "Somewhere Else";
  const [island] = emptyIslands(game);
  if (!island) throw new Error("no empty islands");
  Object.assign(island, { seen, name: MARKS[id].name });
  Object.assign(game.ship, { x: island.x + island.reach + 200, y: island.y });
  game.world.landmarks = [{ id, island: island.id, told: false }];
  return game;
}

/** About how wide a letter is, in pixels. */
const WIDE = 8;

/** Only what the landmarks themselves add. */
function onItsOwn(game: Game): string[] {
  const { ctx: pen, log } = fakeCanvas();
  const ctx = new Proxy(pen, {
    get: (to, key) =>
      key === "measureText"
        ? (text: string) => ({ width: text.length * WIDE })
        : Reflect.get(to, key),
  });
  drawLandmarks(ctx, game, viewFor(game.ship, 0.62, 0, 1280, 800), false);
  return log;
}

/** Where these words are written, in pixels from the middle of the screen, which is where the ship is. */
function boxOf(log: string[], text: string): { x: number; top: number; bottom: number } {
  const line = log.find((l) => l.startsWith(`fillText(${text},`)) ?? "";
  const [x, y] = line.slice(`fillText(${text},`.length, -1).split(",").map(Number) as [
    number,
    number,
  ];
  return { x: x - 640, top: y - 400 - 15, bottom: y - 400 + 5 };
}

const says = (log: string[], text: string) =>
  log.filter((l) => l.startsWith(`fillText(${text},`)).length;

describe("landmarks on the chart", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it.each(MARK_IDS)("%s has its name on it once seen, and once only", (id) => {
    const game = by(id, true);
    const { name, note } = MARKS[id];
    for (const open of [0, 1])
      expect(says(drawing(game, 0.62, open), name), `${open}`).toBe(
        open === 0 || MARKS[id].continent ? 1 : 0,
      );
    expect(says(drawing(by(id, false), 0.62, 0), name)).toBe(0);
    if (!MARKS[id].continent) expect(says(drawing(game, 0.62, 0), note)).toBe(1);
  });

  it("reserves no hearsay box for a sea off screen", () => {
    const { ctx, log } = fakeCanvas();
    const camera = viewFor({ x: 0, y: 0 }, 1, 0, 1280, 800);
    const sea = { id: 0, x: 640, y: -100, wide: 60, tall: 20, lines: [], size: 1 };
    const taken: Box[] = [];
    writeHearsay(ctx, "Rumour", sea, taken, camera);
    expect(taken).toHaveLength(0);
    expect(says(log, "Rumour")).toBe(0);
  });

  it("have a drawing each, all of them different", () => {
    const small = MARK_IDS.filter((id) => !MARKS[id].continent);
    const drawn = small.map((id) =>
      onItsOwn(by(id, true))
        .filter((l) => !l.startsWith("fillText(") && !l.startsWith("strokeText("))
        .join(),
    );
    expect(new Set(drawn).size).toBe(small.length);
  });

  const ZOOM = 0.62;
  // The smallest islands there are, and some of the largest.
  it.each([95, 160, 240, 420])(
    "have names clear of the ship, the coast and the drawing: %d",
    (reach) => {
      const game = by("stairs", true);
      const land = islandById(game.world, game.world.landmarks[0]?.island ?? -1);
      const share = reach / land.reach;
      Object.assign(land, { reach, coast: land.coast.map((c) => c * share) });
      for (const id of MARK_IDS.filter((id) => !MARKS[id].continent))
        for (let k = 0; k < 16; k++) {
          game.world.landmarks = [{ id, island: land.id, told: false }];
          anchorBy(game, land, (k / 16) * Math.PI * 2);
          const { name, note } = MARKS[id];
          const log = onItsOwn(game);
          const [x, y] = [(land.x - game.ship.x) * ZOOM, (land.y - game.ship.y) * ZOOM];
          const drawn = log.find((l) => l.startsWith("translate(")) ?? "";
          const [, at] = drawn.slice("translate(".length, -1).split(",").map(Number) as [
            number,
            number,
          ];
          for (const text of [name, note]) {
            const box = boxOf(log, text);
            const half = (text.length * WIDE) / 2;
            const says = `${text}, ship at ${k}`;
            // The skiff is about 20 pixels from end to end.
            const isOnShip = Math.abs(box.x) < half + 12 && box.top < 12 && box.bottom > -12;
            expect(isOnShip, says).toBe(false);
            expect(box.top > at - 400 + 14 || box.bottom < at - 400 - 14, says).toBe(true);
            // Marks of places to work are on the coast, and 15 pixels across the radius.
            for (let a = 0; a < 40; a++) {
              const shore = polar((a / 40) * Math.PI * 2, (land.coast[a] ?? 0) * ZOOM);
              const across = Math.abs(x + shore.x - box.x) < half + 15;
              const down = y + shore.y > box.top - 15 && y + shore.y < box.bottom + 15;
              expect(across && down, says).toBe(false);
            }
          }
        }
    },
  );

  it("are written on the land where there is room for it", () => {
    const game = by("stairs", true);
    const land = islandById(game.world, game.world.landmarks[0]?.island ?? -1);
    Object.assign(land, { reach: 420, coast: land.coast.map(() => 420) });
    anchorBy(game, land, Math.PI / 2);
    const { top, bottom } = boxOf(onItsOwn(game), LANDMARKS.stairs.name);
    const y = (land.y - game.ship.y) * ZOOM;
    expect(top).toBeGreaterThan(y);
    expect(bottom).toBeLessThan(y + 100);
  });

  it("keep out of the way of the region's name on the whole chart", () => {
    for (const id of MARK_IDS.filter((id) => MARKS[id].continent))
      for (const [off, hinted] of [
        [-900, false],
        [-200, true],
        [0, false],
        [200, true],
        [900, false],
      ] as const) {
        const game = by(id, true);
        const land = islandById(game.world, game.world.landmarks[0]?.island ?? -1);
        const region = game.world.regions[land.region];
        if (!region) throw new Error("no region");
        region.name = "Strait of Borrowed Weather";
        Object.assign(land, { x: region.x, y: region.y + off, reach: 2000 });
        const other = game.world.islands.find((i) => i.region === land.region && i !== land);
        if (hinted && other) {
          other.seen = false;
          game.world.landmarks.push({ id: "stairs", island: other.id, told: false });
        }
        const log = drawing(game, ZOOM, 1);
        const mine = boxOf(log, MARKS[id].name);
        const theirs = ["Strait of", "Borrowed Weather"].map((l) => boxOf(log, l));
        if (hinted) theirs.push(boxOf(log, `“${LANDMARKS.stairs.note}”`));
        for (const box of theirs)
          expect(mine.top > box.bottom || mine.bottom < box.top, `${id} ${off}`).toBe(true);
      }
  });

  it("are nowhere to be seen from close by before that", () => {
    const game = by("stairs", false);
    const before = drawing(game, 0.62, 0);
    game.world.landmarks = [];
    expect(drawing(game, 0.62, 0)).toEqual(before);
  });

  it("are hinted at on the whole chart until seen, without saying where", () => {
    const hint = `“${LANDMARKS.stairs.note}”`;
    const game = by("stairs", false);
    // It is the same wherever in the region it is.
    const [here] = game.world.landmarks;
    if (!here) throw new Error("no landmark");
    const { region } = islandById(game.world, here.island);
    const other = game.world.islands.find(
      (i) => i.region === region && i.id !== game.home && i.id !== here.island,
    );
    if (!other) throw new Error("no other island");
    other.seen = false;
    const whole = drawing(game, 0.62, 1);
    expect(says(whole, hint)).toBe(1);
    expect(says(drawing(game, 0.62, 0), hint)).toBe(0);
    here.island = other.id;
    expect(drawing(game, 0.62, 1)).toEqual(whole);
    other.seen = true;
    expect(says(drawing(game, 0.62, 1), hint)).toBe(0);
  });
});

it("hangs a quest mark by a landmark's name, as by any other island's", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("marked");
  const land = game.world.islands.find((i) => i.name === "Monument Island");
  if (!land) throw Error("missing Monument Island");
  land.seen = true;
  anchorBy(game, land);
  const mark = new FakePath(QUEST_MARK.open.path).ops.join(";");
  expect(onItsOwn(game)).toContain(`stroke(${mark})`);
  vi.unstubAllGlobals();
});
