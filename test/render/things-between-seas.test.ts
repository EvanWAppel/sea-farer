import { afterEach, expect, it, vi } from "vitest";
import { rules as breath } from "../../src/content/seas/breathes-out";
import { rules as midnight } from "../../src/content/seas/over-my-dead-body-words";
import { drawBeam } from "../../src/render/breathes-out";
import { viewFor } from "../../src/render/camera";
import { prepareChart } from "../../src/render/chart";
import { drawJoin } from "../../src/render/over-my-dead-body";
import { xpFor } from "../../src/sim/experience";
import { embark, obey } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { anchorBy } from "../helpers/game";

afterEach(() => vi.unstubAllGlobals());
it.each([
  ["Moan", drawBeam, breath.near, breath.lamp],
  ["Curfew", drawJoin, midnight.vision, midnight.lamp],
] as const)(
  "lights a wider circle at %s after buying the big lamp at Tinder",
  (island, draw, near, lamp) => {
    vi.stubGlobal("Path2D", FakePath);
    let g = embark("lantern");
    function paint(name: string) {
      const i = g.world.islands.find((i) => i.name === name);
      if (!i) throw Error(name);
      anchorBy(g, i);
      g.region = i.region;
      const { ctx, log } = fakeCanvas();
      draw(ctx, prepareChart(g.world), g, viewFor(g.ship, 0.6, 0, 1280, 800), 0);
      return log
        .filter((s) => s.startsWith(`stop ${g.ship.x},${g.ship.y},`))
        .map((s) => Number(s.split(" ")[1]?.split(",")[5]));
    }
    expect(paint(island)).toContain(near);
    const tinder = g.world.islands.find((i) => i.name === "Tinder");
    if (!tinder) throw Error("Tinder");
    g.region = tinder.region;
    anchorBy(g, tinder);
    g.coin = 1000;
    g.xp = xpFor(6);
    expect(obey(g, { type: "ur-buy", what: "lamp" })).toEqual([]);
    g = parseSave(writeSave(g));
    expect(lamp).toBeGreaterThan(near);
    expect(paint(island)).toContain(lamp);
  },
);
