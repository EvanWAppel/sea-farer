import { expect, it } from "vitest";
import { drawDrift, drawRivers } from "../../src/render/birch";
import { embark } from "../../src/sim/game";
import type { Island } from "../../src/sim/world";
import { fakeCanvas } from "../helpers/canvas";

it("sends stray logs out of Birch Landing’s rivers only after discovery, on the game clock", () => {
  const game = embark("lumber");
  const birch = game.world.islands.find((i) => i.name === "Birch Landing");
  if (!birch) throw Error("missing Birch Landing");
  function picture(i: Island, seconds: number) {
    const { ctx, log } = fakeCanvas();
    drawRivers(ctx, i);
    drawDrift(ctx, i, seconds);
    return log;
  }
  expect(picture({ ...birch, seen: false }, 0)).toEqual([]);
  expect(picture({ ...birch, seen: true, name: "Arcadia" }, 0)).toEqual([]);
  birch.seen = true;
  const before = structuredClone(birch);
  const start = picture(birch, 0);
  expect(start.filter((line) => line.startsWith("bezierCurveTo(")).length).toBeGreaterThan(1);
  expect(start.filter((line) => line.startsWith("ellipse(")).length).toBeGreaterThan(3);
  expect(picture(birch, 0)).toEqual(start);
  expect(picture(birch, 2)).not.toEqual(start);
  expect(birch).toEqual(before);
});
