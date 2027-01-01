import { expect, it } from "vitest";
import { drawMonument } from "../../src/render/monument";
import { fakeCanvas } from "../helpers/canvas";

it("fits a full name and graffiti to the stone only when carved", () => {
  const { ctx, log } = fakeCanvas();
  drawMonument(ctx, 0, 0, 1);
  expect(log.join(" ")).not.toContain("FREE FRUNKLE");
  const name = "A".repeat(40);
  drawMonument(ctx, 0, 0, 1, ["IN EVERLASTING MEMORY OF", name, "FREE FRUNKLE"]);
  expect(log.filter((op) => op.includes(name))).toHaveLength(1);
  expect(log.join(" ")).toContain("FREE FRUNKLE");
});
