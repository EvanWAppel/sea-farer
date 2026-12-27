import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LANDMARK_IDS, LANDMARKS, type LandmarkId } from "../../src/content/tales";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { drawLandmarks } from "../../src/render/landmarks";
import { type Game, newGame } from "../../src/sim/game";
import { islandById } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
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
function by(id: LandmarkId, seen: boolean): Game {
  const game = newGame("drawn");
  for (const l of game.world.landmarks) islandById(game.world, l.island).name = "Somewhere Else";
  const [island] = emptyIslands(game);
  if (!island) throw new Error("no empty islands");
  Object.assign(island, { seen, name: LANDMARKS[id].name });
  Object.assign(game.ship, { x: island.x + island.reach + 200, y: island.y });
  game.world.landmarks = [{ id, island: island.id, told: false }];
  return game;
}

/** Only what the landmarks themselves add. */
function onItsOwn(game: Game): string[] {
  const { ctx, log } = fakeCanvas();
  drawLandmarks(ctx, game, viewFor(game.ship, 0.62, 0, 1280, 800), false);
  return log;
}

const says = (log: string[], text: string) =>
  log.filter((l) => l.startsWith(`fillText(${text},`)).length;

describe("landmarks on the chart", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it.each(LANDMARK_IDS)("%s has its name on it once seen, and once only", (id) => {
    const game = by(id, true);
    const { name, note } = LANDMARKS[id];
    for (const open of [0, 1])
      expect(says(drawing(game, 0.62, open), name), `${open}`).toBe(
        open === 0 || "continent" in LANDMARKS[id] ? 1 : 0,
      );
    expect(says(drawing(by(id, false), 0.62, 0), name)).toBe(0);
    if (!("continent" in LANDMARKS[id])) expect(says(drawing(game, 0.62, 0), note)).toBe(1);
  });

  it("have a drawing each, all of them different", () => {
    const small = LANDMARK_IDS.filter((id) => !("continent" in LANDMARKS[id]));
    const drawn = small.map((id) =>
      onItsOwn(by(id, true))
        .filter((l) => !l.startsWith("fillText(") && !l.startsWith("strokeText("))
        .join(),
    );
    expect(new Set(drawn).size).toBe(small.length);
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
    const whole = drawing(game, 0.62, 1);
    expect(says(whole, hint)).toBe(1);
    expect(says(drawing(game, 0.62, 0), hint)).toBe(0);
    // It is the same wherever in the region it is.
    const [here] = game.world.landmarks;
    if (!here) throw new Error("no landmark");
    const { region } = islandById(game.world, here.island);
    const other = game.world.islands.find(
      (i) => i.region === region && !i.seen && i.id !== here.island,
    );
    if (!other) throw new Error("no other island");
    here.island = other.id;
    expect(drawing(game, 0.62, 1)).toEqual(whole);
    other.seen = true;
    expect(says(drawing(game, 0.62, 1), hint)).toBe(0);
  });
});
