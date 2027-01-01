import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ANSWERS } from "../../src/content/hub";
import { HUB_MARK } from "../../src/content/hub-words";
import { DISC } from "../../src/content/tuning";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { FOAM } from "../../src/render/ink";
import type { Game, Hub } from "../../src/sim/state";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { hubGame } from "../helpers/hub";

function drawing(game: Game, open: number): string[] {
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    camera: viewFor(game.ship, 0.62, open, 1280, 800),
    ship: game.ship,
    wake: [],
    boats: [],
    game,
    dpr: 1,
  });
  return log;
}
const marks = (log: string[]) => log.filter((l) => l.startsWith(`fillText(${HUB_MARK},`)).length;

describe("the hub on the chart", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it("is marked on the whole chart from when it opens until it is settled", () => {
    const at = (stage: Hub["stage"]) => {
      const game = hubGame(0, { stage });
      if (stage === "settled") Object.assign(game.hub, { answer: "keep", settled: 1 });
      game.world.landmarks = [];
      return [marks(drawing(game, 1)), marks(drawing(game, 0))];
    };
    expect(at("sealed")).toEqual([0, 0]);
    expect(at("open")).toEqual([1, 0]);
    expect(at("asking")).toEqual([1, 0]);
    expect(at("settled")).toEqual([0, 0]);
  });

  it("is marked in the middle of it", () => {
    const line = drawing(hubGame(), 1).find((l) => l.startsWith(`fillText(${HUB_MARK},`));
    const [x, y] = (line?.match(/-?[\d.]+/g) ?? []).map(Number) as [number, number];
    expect(Math.hypot(x - 640, y - 400)).toBeLessThan(60);
  });
});

describe("the current, once it has been told to slow down", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  /** How far out the bit of sea has got that goes over the edge furthest round from the ship. */
  const over = (slack: number, tick: number) => {
    const game = hubGame();
    game.tick = tick;
    Object.assign(game.ship, { x: DISC.radius - 200, y: 0 });
    game.world.slack = slack;
    const log = drawing(game, 0);
    const from = log.slice(log.indexOf("strokeStyle=#8cc4c0"));
    const starts = from
      .filter((l) => l.startsWith("stroke(moveTo"))
      .flatMap((l) => [...l.matchAll(/moveTo\((-?[\d.]+),(-?[\d.]+)\)/g)])
      .map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
    const [first] = starts.sort((a, b) => Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x));
    if (!first) throw new Error("nothing goes over the edge");
    return Math.hypot(first.x, first.y);
  };

  type Stroke = { x: number; y: number; long: number };

  /** The strokes in the colour of foam, out where it is strong, with this much of it left. */
  const flow = (slack: number, tick = 0): Stroke[] => {
    const game = hubGame();
    Object.assign(game, { tick });
    Object.assign(game.ship, { x: DISC.radius - 1300, y: 0 });
    game.world.slack = slack;
    const strokes: Stroke[] = [];
    let isFoam = false;
    let from = { x: 0, y: 0 };
    for (const line of drawing(game, 0)) {
      if (line.startsWith("strokeStyle=")) isFoam = line === `strokeStyle=${FOAM}`;
      const [, how, x, y] = line.match(/^(moveTo|lineTo)\((-?[\d.]+),(-?[\d.]+)\)$/) ?? [];
      const at = { x: Number(x), y: Number(y) };
      if (how === "moveTo") from = at;
      if (isFoam && how === "lineTo")
        strokes.push({ ...from, long: Math.hypot(at.x - from.x, at.y - from.y) });
    }
    return strokes;
  };
  const length = (all: Stroke[]) => all.reduce((sum, s) => sum + s.long, 0) / all.length;
  /** How far the first of them goes in a few ticks. */
  const moved = (slack: number) => {
    const [a, b] = [flow(slack)[0], flow(slack, 3)[0]];
    if (!a || !b) throw new Error("there is no current here");
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  it("is drawn in shorter strokes, that go as much slower", () => {
    const { current } = ANSWERS.slow;
    expect(length(flow(current))).toBeLessThan(length(flow(1)) * 0.9);
    expect(moved(1)).toBeGreaterThan(1);
    expect(moved(current) / moved(1)).toBeCloseTo(current, 5);
  });

  it("goes over the edge as much slower", () => {
    const { current } = ANSWERS.slow;
    const fallen = (slack: number) => over(slack, 3) - over(slack, 0);
    expect(fallen(1)).toBeGreaterThan(1);
    expect(fallen(current) / fallen(1)).toBeCloseTo(current, 5);
  });
});
