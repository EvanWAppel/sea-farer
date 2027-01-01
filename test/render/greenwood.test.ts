import { afterEach, expect, it, vi } from "vitest";
import { BOARD } from "../../src/content/seas/greenwood";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { drawGreenwood } from "../../src/render/greenwood";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { embark } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { passWater } from "../../src/sim/seas/greenwood-water";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { anchorBy } from "../helpers/game";

afterEach(() => {
  vi.unstubAllGlobals();
  setLook(USUAL_LOOK);
});
it("pins a blurred photo without losing the island, only on the corkboard", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("cork");
  const inn = game.world.islands.find((i) => i.name === "Twisted Pines Inn");
  if (!inn) throw Error("missing inn");
  const camera = viewFor(inn, 0.62, 0, 1280, 800);
  const art = prepareChart(game.world);
  setLook({ text: 2, still: true });
  const paint = () => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, { game, camera, ship: game.ship, boats: [], wake: [], dpr: 1 });
    return log;
  };
  const faint = `globalAlpha=${1 / BOARD.blur.length}`;
  expect(paint()).toContain(faint);
  const pins = () => {
    const { ctx, log } = fakeCanvas();
    drawGreenwood(ctx, game, camera);
    return log;
  };
  const still = pins();
  game.tick++;
  expect(pins()).toEqual(still);
  inn.seen = true;
  expect(paint().some((s) => s.includes("FREE FRUNKLE"))).toBe(true);
  for (const island of game.world.islands) if (island.region === inn.region) island.seen = true;
  expect(pins()).toContain(faint);
  const { ctx, log } = fakeCanvas();
  drawGreenwood(ctx, game, viewFor(game.ship, 0.62, 0, 1280, 800));
  expect(log).toEqual([]);
  game.region = inn.region;
  anchorBy(game, inn);
  passWater(game);
  const restored = parseSave(writeSave(game), game.testing);
  const shot = fakeCanvas();
  drawGreenwood(shot.ctx, restored, viewFor(inn, 1, 0, 320, 240));
  expect(shot.log).not.toContain(faint);
  expect(shot.log.some((s) => s.includes("FREE FRUNKLE"))).toBe(true);
});
it("shows Slice on its own shore alongside the orchard encounter", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("orchard");
  const slice = game.world.islands.find((i) => i.name === "Slice");
  if (!slice) throw Error("missing Slice");
  slice.seen = true;
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    game,
    ship: game.ship,
    boats: [],
    wake: [],
    dpr: 1,
    camera: viewFor(slice, 0.62, 0, 1280, 800),
  });
  expect(log.some((l) => l.startsWith("fillText(Slice,"))).toBe(true);
});

it("hangs yarn from pin to pin, over the photos and the fog", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("cork");
  const inn = game.world.islands.find((i) => i.name === "Twisted Pines Inn");
  if (!inn) throw Error("missing inn");
  game.region = inn.region;
  anchorBy(game, inn);
  const { ctx, log } = fakeCanvas();
  drawGreenwood(ctx, game, viewFor(inn, 0.2, 0, 1280, 800));
  const last = (text: string) => log.lastIndexOf(text);
  const yarn = log.indexOf(`strokeStyle=${BOARD.string}`);
  expect(yarn).toBeGreaterThan(last(`fillStyle=${BOARD.picture}`));
  expect(yarn).toBeGreaterThan(last(`fillStyle=${BOARD.fog}`));
  expect(log.indexOf(`fillStyle=${BOARD.pin}`)).toBeGreaterThan(yarn);
  // The shadow goes down first, and everything below is the curve of the yarn itself.
  expect(log.indexOf(`strokeStyle=${BOARD.yarn.shade}`)).toBeLessThan(yarn);
  const ends = log.slice(yarn).filter((l) => /^(moveTo|quadraticCurveTo)/.test(l));
  const at = (l = "") => (l.match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number);
  let hung = 0;
  for (let i = 0; ends[i + 1]?.startsWith("quadratic"); i += 2) {
    const [x0 = 0, y0 = 0] = at(ends[i]);
    const [, pull = 0, x1 = 0, y1 = 0] = at(ends[i + 1]);
    if (Math.abs(x1 - x0) < Math.abs(y1 - y0)) continue;
    expect(pull).toBeGreaterThan((y0 + y1) / 2);
    hung++;
  }
  expect(hung).toBeGreaterThan(0);
});
