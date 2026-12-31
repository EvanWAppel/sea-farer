import { expect, it } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawHamlets, hamlet } from "../../src/render/hamlets";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { embark, obey } from "../../src/sim/game";
import { islandById } from "../../src/sim/world";
import { fakeCanvas } from "../helpers/canvas";
import { coalPort } from "../helpers/coal-port";

it("illustrates the home village, a working farm and extra warehouses only in the starting region", () => {
  const { game, island } = coalPort();
  const home = islandById(game.world, game.home);
  expect(hamlet(game, home)).toMatchObject({ fire: true, farm: false });
  expect(hamlet(game, island)).toMatchObject({ farm: false, warehouse: false });
  obey(game, { type: "warehouse" });
  obey(game, { type: "collector", good: "provisions" });
  expect(hamlet(game, island)).toMatchObject({ farm: true, warehouse: true });
  island.seen = false;
  expect(hamlet(game, island)).toBeNull();
  const far = coalPort(true);
  expect(hamlet(far.game, far.island)).toBeNull();
});

it("curls the chimney smoke in game time, respecting reduced motion and chart scale", () => {
  const { game } = coalPort();
  const home = islandById(game.world, game.home);
  const at = (time: number, zoom = 0.62) => {
    const { ctx, log } = fakeCanvas();
    drawHamlets(ctx, game, viewFor(home, zoom, 0, 1280, 800), time);
    return log.join(" ");
  };
  expect(at(0)).toContain("bezierCurveTo");
  expect(at(0)).not.toBe(at(1));
  expect(at(1, 0.1)).toBe("");
  try {
    setLook({ still: true });
    expect(at(1)).toBe(at(0));
  } finally {
    setLook(USUAL_LOOK);
  }
});

it("keeps the home hamlet above the landing prompt and the central flag on approach", () => {
  const game = embark("Sounding");
  const home = islandById(game.world, game.home);
  const { ctx, log } = fakeCanvas();
  drawHamlets(ctx, game, viewFor(home, 0.62, 0, 1280, 800), 0);
  const base = log.find((op) => op.startsWith(`translate(${home.x},`));
  expect(base).toBeDefined();
  expect(Number(base?.split(",")[1]?.slice(0, -1))).toBeLessThan(home.y - 35 / 0.62);
});
