import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { embark } from "../../src/sim/game";
import { written } from "../../src/sim/sea-memory";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => vi.unstubAllGlobals());
it("keeps the postcard and the wet brick in their own seas", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("postcard");
  const art = prepareChart(game.world);
  for (const name of ["Tell Ushmu", "Proof", "Arcadia"]) {
    const island = game.world.islands.find((i) => i.name === name);
    if (!island) throw Error(name);
    island.seen = true;
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(island, 0.62, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    expect(log.includes("fillStyle=#ffe2ae")).toBe(name === "Proof");
    expect(log.some((s) => s.includes("FREE FRUNKLE"))).toBe(name === "Tell Ushmu");
    if (name === "Proof") {
      const colours = written(game.world, island.region)?.colours;
      if (!colours) throw Error("missing nameplate");
      const light = (hex: string) =>
        [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => {
          const x = Number.parseInt(hex.slice(i * 2 + 1, i * 2 + 3), 16) / 255;
          return sum + w * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
        }, 0.05);
      expect(light(colours.plate) / light(colours.words)).toBeGreaterThanOrEqual(4.5);
    }
  }
});
