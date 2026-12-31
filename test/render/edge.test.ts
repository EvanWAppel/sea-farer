import { describe, expect, it } from "vitest";
import { BEASTS, HAZARD_KINDS, HAZARDS, LIGHT, RELICS } from "../../src/content/rim";
import { SITES, TICKS_PER_SECOND } from "../../src/content/tuning";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import type { Game } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { addBeast, addHazard, addRelic, outThere } from "../helpers/edge";

globalThis.Path2D ??= FakePath as unknown as typeof Path2D;

function drawing(game: Game, open = 0): string[] {
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    camera: viewFor(game.ship, 0.62, open, 1280, 800),
    ship: game.ship,
    wake: [],
    boats: [],
    game,
    dpr: 1,
  });
  return log;
}
const names = (log: string[]) =>
  log.flatMap((l) => (l.startsWith("fillText(") ? [l.slice(9).split(",")[0]] : []));

describe("the edge on the chart", () => {
  it("has nothing on it that isn't known", () => {
    const game = outThere();
    const empty = drawing(game);
    for (const kind of HAZARD_KINDS) addHazard(game, kind, 100, 0, { known: false });
    addRelic(game, "ear", { known: false });
    addBeast(game, "follower", 230, { known: false });
    expect(drawing(game)).toEqual(empty);
  });

  it("names every hazard, relic and beast there is any telling of, near and on the whole chart", () => {
    for (const open of [0, 1]) {
      const game = outThere();
      const all = [];
      for (const kind of HAZARD_KINDS) {
        addHazard(game, kind, 100);
        all.push(HAZARDS[kind].name);
      }
      addRelic(game, "bellows");
      addBeast(game, "hush", 300);
      all.push(RELICS.bellows.name, BEASTS.hush.name);
      expect(names(drawing(game, open))).toEqual(expect.arrayContaining(all));
    }
  });

  it("turns the light by the clock", () => {
    const game = outThere();
    addHazard(game, "light", 100, 0, { reach: 555 });
    const beam = (tick: number) =>
      drawing({ ...game, tick }).find((l) => l.startsWith("arc(0,0,555,") && !l.includes("6.28"));
    const at = (log?: string) => Number(log?.split(",")[3]);
    const quarter = (LIGHT.round * TICKS_PER_SECOND) / 4;
    expect(at(beam(quarter)) - at(beam(0))).toBeCloseTo(Math.PI / 2);
  });

  it("lets an ear that is going hear a beast nobody has seen", () => {
    const game = outThere();
    addBeast(game, "follower", 300, { known: false });
    const ear = addRelic(game, "ear", { until: null });
    expect(names(drawing(game))).not.toContain(BEASTS.follower.name);
    ear.until = game.tick + 5000;
    expect(names(drawing(game))).toContain(BEASTS.follower.name);
  });

  it("puts a second ring round a rich site", () => {
    const game = outThere();
    const { x, y } = game.ship;
    const rings = (max: number) => {
      const site = { id: 0, kind: "glow" as const, region: game.region, island: null, x, y, max };
      game.world.sites = [
        { ...site, stock: max, unease: 0, shutUntil: null, known: true, home: false },
      ];
      return drawing(game).filter((l) => l.startsWith("arc(")).length;
    };
    expect(rings(SITES.rich.stock.hard[0])).toBe(rings(20) + 1);
  });
});
