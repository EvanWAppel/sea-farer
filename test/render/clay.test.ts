import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { embark } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { clearTheSky } from "../helpers/game";
import { contrast } from "../helpers/sight";

let art: ReturnType<typeof prepareChart>;
beforeEach(() => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ still: true, text: 2 });
  for (const island of here) island.seen = false;
  art = prepareChart(game.world);
});
afterEach(() => {
  vi.unstubAllGlobals();
  setLook(USUAL_LOOK);
});

// Hold the actual weather still while advancing the chart clock.
const game = clearTheSky(embark("wet clay"));
const sea = game.world.regions.find((r) => r.name === "Ur-Gamesh");
if (!sea) throw Error("missing sea");
const here = game.world.islands.filter((i) => i.region === sea.id);
function chart(at: { x: number; y: number }, open = 0, zoom = 0.62) {
  const { ctx, log } = fakeCanvas();
  const camera = viewFor(at, zoom, open, 1280, 800);
  drawChart(ctx, art, {
    camera,
    game,
    ship: game.ship,
    boats: [],
    wake: [],
    dpr: 1,
  });
  return log;
}

it("clips the glazed border to Ur-Gamesh at both scales and keeps it off the home screen", () => {
  const glaze = "strokeStyle=#184986";
  expect(chart(game.ship)).not.toContain(glaze);
  for (const open of [0, 1]) {
    const log = chart(sea, open);
    expect(log).toContain(glaze);
    expect(log.slice(0, log.indexOf(glaze)).some((op) => op.startsWith("clip(moveTo("))).toBe(true);
  }
});

it("uses a solid pale backing for lapis lettering at double text size", () => {
  expect(contrast("#142e58", "#ffebbe")).toBeGreaterThanOrEqual(4.5);
  const gamesh = here.find((i) => i.name === "Gamesh");
  if (!gamesh) throw Error("no Gamesh");
  gamesh.seen = true;
  for (const [open, zoom, text] of [
    [1, 0.62, "Ur-Gamesh"],
    [0, 0.62, "Gamesh"],
    [0, 0.1, "Gamesh"],
  ] as const) {
    const log = chart(gamesh, open, zoom);
    const end = log.findIndex((op) => op.startsWith(`fillText(${text},`));
    expect(end).toBeGreaterThan(0);
    const label = log.slice(end - 12, end);
    expect(label).toContain("fillStyle=#142e58");
    expect(label).toContain("strokeStyle=#ffebbe");
    expect(label).toContain("globalAlpha=1");
  }
});

it("shows nine distinct fixed drawings only after discovery", () => {
  const drawings = new Set<string>();
  for (const island of here) {
    island.seen = false;
    const cuts = () =>
      chart(island).filter((op) => op.startsWith("fill(M") || op.startsWith("stroke(M"));
    const hidden = cuts();
    island.seen = true;
    const drawn = cuts().filter((op) => !hidden.includes(op));
    expect(drawn.length, island.name).toBeGreaterThan(2);
    drawings.add(drawn.join());
    game.tick += 50;
    expect(cuts().filter((op) => !hidden.includes(op))).toEqual(drawn);
    island.seen = false;
  }
  expect(drawings.size).toBe(9);
});

it("marks the first ruin, then only the live temples with smoke or every shore with people", () => {
  const king = here.find((i) => i.name === "Gamesh");
  const other = here.find((i) => i !== king);
  if (!king || !other) throw Error("missing temples");
  king.seen = other.seen = true;
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext = () => fakeCanvas().ctx;
    },
  );
  const shell = "fillStyle=#20191d",
    smoke = "fillStyle=#554953",
    people = "fillStyle=#fdf1ce";
  try {
    game.claims.burned = [king.id];
    expect(chart(king)).toContain(shell);
    expect(chart(other)).not.toContain(smoke);
    game.claims.conflicts = [{ island: king.id, result: "kept" }];
    expect(chart(king)).not.toContain(smoke);
    const plume = chart(other);
    expect(plume).toContain(smoke);
    game.tick += 50;
    const marks = (ops: string[]) => ops.slice(ops.indexOf(smoke), ops.indexOf(smoke) + 8);
    expect(marks(chart(other))).toEqual(marks(plume));
    game.claims.burned = here.map((i) => i.id);
    game.claims.conflicts = [{ island: king.id, result: "burned" }];
    for (const i of here) {
      i.seen = true;
      const ops = chart(i);
      expect(ops).toContain(shell);
      expect(ops).toContain(people);
      expect(ops).not.toContain(smoke);
    }
  } finally {
    game.claims.burned = [];
    game.claims.conflicts = [];
  }
});
