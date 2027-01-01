import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { embark, obey } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { anchorBy } from "../helpers/game";

afterEach(() => {
  vi.unstubAllGlobals();
  setLook(USUAL_LOOK);
});
it("seals unseen islands only here and shows the fog, hearses and mourning border", () => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ text: 2, still: true });
  const game = embark("black"),
    art = prepareChart(game.world);
  const stop = game.world.regions.find((r) => r.name === "Not Amused");
  if (!stop) throw Error("Not Amused");
  function chart(point: { x: number; y: number }) {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(point, 0.7, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log.join(" ");
  }
  const seal = "fillStyle=#893629";
  expect(chart(game.ship)).not.toContain(seal);
  const log = chart(stop);
  expect(log).toContain(seal);
  expect(log).toContain("strokeStyle=#171414");
  expect(log).toContain("A hearse has right of way over everything. You have to stop.");
  for (const i of game.world.islands) if (i.region === stop.id) i.seen = true;
  expect(chart(stop)).not.toContain(seal);
  const crape = game.world.islands.find((i) => i.name === "Crape");
  if (!crape) throw Error("Crape");
  anchorBy(game, crape);
  expect(chart(crape)).toContain("Black fog from the dye works. You can't see very far.");
  game.coin = 1000;
  obey(game, { type: "sea-buy", item: "black-sails" });
  game.ship.sail = 1;
  expect(chart(game.ship)).toContain("fillStyle=#090808");
});
