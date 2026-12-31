import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DRIVE_IDS, type DriveId } from "../../src/content/drives";
import { HULL_IDS, type HullId } from "../../src/content/hulls";
import { POWER_IDS } from "../../src/content/powers";
import { drawBoatNames, drawBoats, drawShip } from "../../src/render/boats";
import { type Camera, viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { HULL_ART, type Mast } from "../../src/render/hulls";
import { POWER_INK } from "../../src/render/ink";
import { sailMarks, sailPath, stripsLeft, trimOf } from "../../src/render/rigging";
import { noGoods } from "../../src/sim/cargo";
import { type Game, newGame } from "../../src/sim/game";
import { dist, type Vec } from "../../src/sim/geometry";
import type { Sail } from "../../src/sim/sailing";
import { FakePath, fakeCanvas, marksIn } from "../helpers/canvas";
import { addBoat } from "../helpers/fight";
import { noPowers } from "../helpers/game";
import { afloat } from "../helpers/powers";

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

  it("draws each ship with whatever drives it, the player's and everybody else's", () => {
    const game = newGame("drives");
    addBoat(game, "trader", { x: game.ship.x + 100 });
    const chart = (yours: DriveId, theirs: DriveId) => {
      game.ship.drive = yours;
      for (const { ship } of game.boats) ship.drive = theirs;
      const { ctx, log } = fakeCanvas();
      const { boats, ship } = game;
      const camera = near(game);
      drawChart(ctx, prepareChart(game.world), { camera, ship, wake: [], boats, game, dpr: 1 });
      return log.join();
    };
    const looks = DRIVE_IDS.flatMap((id) => [chart(id, "sail"), chart("sail", id)]);
    // Both under sail comes up twice.
    expect(new Set(looks).size).toBe(looks.length - 1);
  });

  it("has as much on the deck of each as there is in its hold", () => {
    const game = newGame("holds");
    const { ship } = addBoat(game, "trader", { x: game.ship.x + 100 });
    /** How much is drawn on it with this many tons aboard. */
    const drawn = (whose: "ours" | "theirs", timber: number) => {
      const { ctx, log } = fakeCanvas();
      const hold = noGoods({ timber });
      if (whose === "ours") drawShip(ctx, { ...game.ship, hold }, game, 3);
      else {
        ship.hold = hold;
        drawBoats(ctx, game.boats, game, viewFor(game.ship, 3, 0, 1280, 800));
      }
      return log.length;
    };
    for (const whose of ["ours", "theirs"] as const) {
      const [none, some, full] = [0, 15, 40].map((n) => drawn(whose, n)) as [
        number,
        number,
        number,
      ];
      expect(some, whose).toBeGreaterThan(none);
      expect(full, whose).toBeGreaterThan(some);
    }
  });

  it("names them close in, and not from high up", () => {
    const game = newGame("names");
    addBoat(game, "pirate");
    const named = (zoom: number) => {
      const { ctx, log } = fakeCanvas();
      drawBoatNames(ctx, game.boats, viewFor(game.ship, zoom, 0, 1280, 800), game);
      return log.some((l) => l.startsWith("fillText(Civil Apology"));
    };
    expect([named(0.62), named(0.2)]).toEqual([true, false]);
  });

  it.each([
    [0.62, 0],
    [0.2, 0],
    [0.62, 1],
  ])("flies the flag of whoever a boat sails for (zoom %d, open %d)", (zoom, open) => {
    const game = newGame("flags");
    noPowers(game);
    const boat = addBoat(game, "trader");
    const signs = () => {
      const { ctx, log } = fakeCanvas();
      const camera = viewFor(game.ship, zoom, open, 1280, 800);
      const { boats, ship } = game;
      drawChart(ctx, prepareChart(game.world), { camera, ship, wake: [], boats, game, dpr: 1 });
      return POWER_IDS.filter((id) => marksIn(log, POWER_INK[id]) > 0);
    };
    expect(signs()).toEqual([]);
    boat.flag = "unmoored";
    expect(signs()).toEqual(["unmoored"]);
  });

  it("marks a fleet once, by its boat if that is in sight", () => {
    const game = newGame("fleet");
    noPowers(game);
    const { id } = afloat(game, { by: "bureau", why: "trade", to: game.home, from: game.home });
    const boat = addBoat(game, "trader", {}, { flag: "bureau", fleet: id });
    const marks = (boats = [boat]) => {
      const { ctx, log } = fakeCanvas();
      const camera = viewFor(game.ship, 0.62, 0, 1280, 800);
      const { ship } = game;
      drawChart(ctx, prepareChart(game.world), { camera, ship, wake: [], boats, game, dpr: 1 });
      return marksIn(log, POWER_INK.bureau);
    };
    expect([marks(), marks([])]).toEqual([1, 1]);
  });

  it("tells the six hulls apart by shape and by size, near and far, whoever's they are", () => {
    /** Everything drawn for a boat, and how big it was drawn. */
    const drawn = (kind: HullId, zoom: number, who: "trader" | "pirate" | "you") => {
      const game = newGame("hulls");
      const { ship } = game;
      Object.assign(ship, { kind, heading: 0, sail: 2 });
      if (who !== "you") addBoat(game, who, { kind, x: ship.x, y: ship.y, heading: 0, sail: 2 });
      const { ctx, log } = fakeCanvas();
      const camera = viewFor(ship, zoom, 0, 1280, 800);
      if (who === "you") drawShip(ctx, ship, game, zoom);
      else drawBoats(ctx, game.boats, game, camera);
      const scales = log.flatMap((l) => l.match(/^scale\(([\d.]+)/)?.[1] ?? []).map(Number);
      return { log, size: scales.reduce((a, b) => a * b, 1) };
    };
    for (const who of ["you", "trader", "pirate"] as const)
      for (const zoom of [0.62, 0.2, 0.08]) {
        const hulls = HULL_IDS.map((kind) => drawn(kind, zoom, who));
        const shapes = HULL_IDS.map((kind) => HULL_ART[kind].path);
        hulls.forEach(({ log }, i) => {
          expect(log.filter((l) => l === `fill(${shapes[i]})`)).toHaveLength(1);
        });
        const sizes = hulls.map((h) => h.size);
        expect(sizes, `${who} at ${zoom}`).toEqual([...sizes].sort((a, b) => a - b));
        expect(new Set(sizes).size).toBe(6);
      }
    expect(new Set(HULL_IDS.map((id) => HULL_ART[id].path)).size).toBe(6);
    const masts = HULL_IDS.map((id) => HULL_ART[id].masts.filter((m) => m.cut !== "jib").length);
    expect(masts).toEqual([1, 1, 2, 2, 3, 4]);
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
    const near = islands.toSorted((a, b) => dist(a, game.ship) - dist(b, game.ship));
    // Every one of the ten nearest islands is known; four of them have a harbour.
    const known = near.slice(0, 10);
    for (const i of known) i.seen = true;
    game.world.ports = game.world.ports.filter((p) => !known.some((i) => i.id === p.island));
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

  it("has no belly in a sail that is slack, and one in a sail that is full", () => {
    // One that hangs across the ship, as the other kind streams the way the wind would fill it.
    const yard = HULL_ART.brig.masts[0] as Mast;
    /** How far the middle of its curve is from the straight line between its ends. */
    const belly = (windTo: number) => {
      const path = sailPath(trimOf(0, windTo, 40, 0), 2, 1, 0, yard);
      const [a, bend, b] = [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({
        x: Number(x),
        y: Number(y),
      })) as [Vec, Vec, Vec];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      return Math.abs((bend.x - a.x) * dy - (bend.y - a.y) * dx) / Math.hypot(dx, dy);
    };
    expect(trimOf(0, Math.PI - 0.3, 40, 0).slack).toBe(true);
    expect(belly(Math.PI - 0.3)).toBeLessThan(0.1);
    expect(belly(Math.PI / 2)).toBeGreaterThan(2);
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

  it("sets a yard across the ship before the wind, and turns it as the wind comes round", () => {
    const yard = HULL_ART.brig.masts[0] as Mast;
    /** The ends of the yard, as how far each is from the mast. */
    const ends = (windTo: number) =>
      [...sailPath(trimOf(0, windTo, 40, 0), 2, 1, 0, yard).matchAll(/(-?[\d.]+) (-?[\d.]+)/g)]
        .map(([, x, y]) => [Number(x) - yard.x, Number(y) - yard.y] as const)
        .filter((_, i) => i !== 1);
    for (const [x, y] of ends(0)) {
      expect(Math.abs(x)).toBeLessThan(0.1);
      expect(Math.abs(y)).toBeGreaterThan(5);
    }
    // With the wind on one side, the end on that side comes forward.
    const [near, far] = ends(Math.PI / 2) as [readonly [number, number], readonly [number, number]];
    expect(Math.sign(near[0] - far[0])).toBe(Math.sign(far[1] - near[1]));
    expect(Math.abs(near[0])).toBeGreaterThan(3);
  });

  it("rolls every sail up along its spar when there is none set", () => {
    for (const kind of HULL_IDS) {
      const marks = (sail: Sail) => sailMarks(kind, trimOf(0, 1, 40, 0), sail, 1, 0, false);
      expect(marks(0).some((m) => m.fill === "cloth")).toBe(false);
      const rolls = marks(0).filter((m) => m.stroke === "cloth");
      expect(rolls.flatMap((m) => m.d.match(/M/g))).toHaveLength(HULL_ART[kind].masts.length);
      const set = marks(2).filter((m) => m.fill === "cloth");
      expect(set.length).toBeGreaterThanOrEqual(HULL_ART[kind].masts.length);
      // Nothing about a rolled sail is the wind's business.
      const other = sailMarks(kind, trimOf(0, -2, 40, 0), 0, 1, 9, false);
      expect(other).toEqual(marks(0));
    }
  });
});
