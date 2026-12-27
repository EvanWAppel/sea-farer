import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { drawBoatNames, drawBoats } from "../../src/render/boats";
import { type Camera, viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { sailPath, stripsLeft, trimOf } from "../../src/render/rigging";
import { noGoods } from "../../src/sim/cargo";
import { type Game, newGame } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { addBoat } from "../helpers/fight";

const near = (game: Game): Camera => viewFor(game.ship, 0.62, 0, 1280, 800);

describe("other boats on the chart", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it("does no drawing for a boat that is out of view", () => {
    const game = newGame("far");
    addBoat(game, "trader", { x: game.ship.x + 5000 });
    const { ctx, log } = fakeCanvas();
    drawBoats(ctx, game.boats, game, near(game));
    expect(log).toEqual([]);
    addBoat(game, "trader");
    drawBoats(ctx, game.boats, game, near(game));
    expect(log).not.toEqual([]);
  });

  it("names them close in, and not from high up", () => {
    const game = newGame("names");
    addBoat(game, "pirate");
    const named = (zoom: number) => {
      const { ctx, log } = fakeCanvas();
      drawBoatNames(ctx, game.boats, viewFor(game.ship, zoom, 0, 1280, 800));
      return log.some((l) => l.startsWith("fillText(Civil Apology"));
    };
    expect([named(0.62), named(0.2)]).toEqual([true, false]);
  });

  it("marks the harbours of islands that have been seen, and no others", () => {
    const game = newGame("harbours");
    const anchors = () => {
      const { ctx, log } = fakeCanvas();
      const camera = viewFor(game.ship, 0.62, 1, 1280, 800);
      const scene = { camera, ship: game.ship, wake: [], boats: [], game, dpr: 1 };
      drawChart(ctx, prepareChart(game.world), scene);
      return log.filter((l) => l.startsWith("arc(0,-6,2.2")).length / 2;
    };
    const { islands } = game.world;
    for (const i of islands) i.seen = false;
    expect(anchors()).toBe(0);
    // Every one of the ten nearest islands is known; four of them have a harbour.
    const known = islands.slice(0, 10);
    for (const i of known) i.seen = true;
    game.world.ports = game.world.ports.filter((p) => p.island >= 10);
    expect(anchors()).toBe(0);
    const port = { stock: noGoods(), usual: noGoods(), makes: [], lacks: [], goodwill: 0 };
    for (const { id } of known.slice(0, 4)) game.world.ports.push({ ...port, island: id });
    expect(anchors()).toBe(4);
  });
});

describe("the rigging", () => {
  it("tears a sail a strip at a time, and leaves something to the last", () => {
    const left = [1, 0.75, 0.6, 0.4, 0.2, 0.1].map((r) => stripsLeft(r).filter(Boolean).length);
    expect(left[0]).toBe(6);
    expect(left).toEqual([...left].sort((a, b) => b - a));
    expect(left.at(-1)).toBe(1);
    const trim = trimOf(0, 1, 40, 0);
    const pieces = (rig: number) => sailPath(trim, 2, rig, 0).split("M").length - 1;
    expect([pieces(1), pieces(0.4), sailPath(trim, 0, 1, 0)]).toEqual([1, left[3], ""]);
  });

  it("swings the boom away from the wind, and lets the sail stream when head to wind", () => {
    // Blowing toward the stern, a ship heading east is head to wind.
    expect(trimOf(0, Math.PI, 40, 0).slack).toBe(true);
    const port = trimOf(0, Math.PI / 2, 40, 0);
    const starboard = trimOf(0, -Math.PI / 2, 40, 0);
    expect(port.slack).toBe(false);
    expect(Math.sin(port.boom)).toBeGreaterThan(0);
    expect(Math.sin(starboard.boom)).toBeLessThan(0);
  });
});
