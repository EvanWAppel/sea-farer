import { isValidElement } from "preact";
import { afterEach, expect, it, vi } from "vitest";
import { inherentVice } from "../../src/content/seas/inherent-vice";
import { people, words } from "../../src/content/seas/inherent-vice-words";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { embark } from "../../src/sim/game";
import { narration } from "../../src/ui/inherent-vice";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { contrast } from "../helpers/sight";

afterEach(() => {
  setLook(USUAL_LOOK);
  vi.unstubAllGlobals();
});
it("clips blinds and the painted horizon to one sea, beneath chart labels", () => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ text: 2, still: true });
  const game = embark("heat");
  const sea = game.world.regions.find((r) => r.name === "Inherent Vice");
  if (!sea) throw Error("missing sea");
  const art = prepareChart(game.world);
  function draw(at: { x: number; y: number }) {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(at, 0.32, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log;
  }
  expect(draw(game.ship)).not.toContain("fillStyle=#512909");
  const local = draw(sea);
  expect(local).toContain("fillStyle=#512909");
  expect(local).toContain("fillStyle=#efac52");
  expect(local).toContain("strokeStyle=#ad5c1a");
});

it("uses a high-contrast nameplate and italicises spoken narration only", () => {
  const palette = inherentVice.colours;
  if (!palette) throw Error("missing plate");
  expect(contrast(palette.words, palette.plate)).toBeGreaterThanOrEqual(4.5);
  for (const text of [
    people.Lucky.greeting,
    words.cross,
    words.pier,
    words.coral,
    words.buck,
    words.fern,
    people.Magnus.greeting,
  ]) {
    const parts = narration(text);
    expect(Array.isArray(parts) && parts.some((p) => isValidElement(p) && p.type === "em")).toBe(
      true,
    );
  }
  expect(narration(people.Dot.greeting)).toBe(people.Dot.greeting);
});
