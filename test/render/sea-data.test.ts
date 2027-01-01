import { afterEach, expect, it, vi } from "vitest";
import { greetingFor } from "../../src/content/reception";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { embark } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";

vi.mock("../../src/content/seas", async (original) => ({
  ...(await original<typeof import("../../src/content/seas")>()),
  extra: {
    sea: "A different sea",
    problems: [],
    contacts: [{ name: "Z", greeting: "Ahoy", island: "Test", portrait: "", description: "Z" }],
    plate: { wash: "#fcde88", ink: "#080283", motifs: ["M0 0L10 10"] },
  },
}));
afterEach(() => vi.unstubAllGlobals());
it("takes a contact's greeting even without an expression sheet", () => {
  expect(greetingFor("Z", "warm")).toEqual({ line: "Ahoy", tile: null });
});
it("paints an added sea's plate from its registration", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("plate");
  const sea = game.world.regions[game.region];
  if (!sea) throw Error("missing region");
  sea.name = "A different sea";
  const art = prepareChart(game.world);
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, art, {
    camera: viewFor(sea, 0.62, 0, 1280, 800),
    game,
    ship: game.ship,
    boats: [],
    wake: [],
    dpr: 1,
  });
  expect(log.includes("fillStyle=#fcde88")).toBe(true);
  expect(log.includes("strokeStyle=#080283")).toBe(true);
});
