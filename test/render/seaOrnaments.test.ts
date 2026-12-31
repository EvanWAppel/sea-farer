import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { SERPENT } from "../../src/content/seaOrnaments";
import { VIEW } from "../../src/content/view";
import { inView, toScreen } from "../../src/render/camera";
import { drawSeaOrnaments, seaOrnaments } from "../../src/render/seaOrnaments";
import { embark } from "../../src/sim/game";
import { dist, polar, TAU } from "../../src/sim/geometry";
import { islandById, regionAt } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";

beforeAll(() => vi.stubGlobal("Path2D", FakePath));
afterAll(() => vi.unstubAllGlobals());

it("engraves the starting waters, leaving room for islands, sites and the ship at the first berth", () => {
  const { world, ship } = embark("Old salts");
  const marks = seaOrnaments(world);
  const first = { ...ship, zoom: VIEW.zoom.start, width: 1024, height: 700 };
  const home = islandById(world, world.home);
  expect(marks.filter((m) => m.kind === "rose")).toHaveLength(1);
  expect(marks.filter((m) => m.kind === "serpent")).toHaveLength(1);
  expect(marks.some((m) => m.kind === "wave")).toBe(true);
  for (const mark of marks) {
    if (mark.kind === "serpent") {
      expect(inView(first, mark, -mark.radius)).toBe(true);
      expect(dist(ship, mark)).toBeGreaterThan(mark.radius + 50);
    }
    for (const island of world.islands.filter((i) => i.seen))
      expect(dist(island, mark)).toBeGreaterThan(mark.radius + island.reach);
    for (const site of world.sites.filter((s) => s.known))
      expect(dist(site, mark)).toBeGreaterThan(mark.radius + 30);
    for (let i = 0; i < 16; i++) {
      const offset = polar((i * TAU) / 16, mark.radius);
      expect(regionAt(world, { x: mark.x + offset.x, y: mark.y + offset.y }).id).toBe(home.region);
    }
  }
});

it("does not give away a hidden coast or unknown site by making space for it", () => {
  const { world } = embark("Water");
  const all = seaOrnaments(world);
  const shown = {
    ...world,
    islands: world.islands.filter((i) => i.seen),
    sites: world.sites.filter((s) => s.known),
  };
  expect(seaOrnaments(shown)).toEqual(all);
  const beast = all.find((m) => m.kind === "serpent");
  const site = world.sites.find((s) => !s.known);
  if (!site || !beast) throw Error("Missing beast or site");
  Object.assign(site, { x: beast.x, y: beast.y, known: true });
  expect(seaOrnaments(world).every((m) => dist(site, m) > m.radius + 30)).toBe(true);
});

it("keeps the engraving off the world overview and out of distant waters", () => {
  const { world, ship } = embark("Horizon");
  const draw = (x: number, zoom: number) => {
    const { ctx, log } = fakeCanvas();
    drawSeaOrnaments(ctx, world, { x, y: ship.y, zoom, width: 1024, height: 700 });
    return log;
  };
  const close = draw(ship.x, VIEW.zoom.start);
  expect(close.some((s) => s.startsWith("stroke("))).toBe(true);
  expect(close.filter((s) => s === "save()").length).toBe(
    close.filter((s) => s === "restore()").length,
  );
  expect(draw(ship.x, 0.03)).toEqual([]);
  expect(draw(ship.x + 10000, VIEW.zoom.start)).toEqual([]);
});

it("prints the sea serpent's fins, scaly back and curling tail in the surf at sailing scale", () => {
  const { world } = embark("Old salts");
  const mark = seaOrnaments(world).find((m) => m.kind === "serpent");
  if (!mark) throw Error("No sea serpent at home");
  const { ctx, log } = fakeCanvas();
  const marks = drawSeaOrnaments(ctx, world, {
    ...mark,
    zoom: VIEW.zoom.start,
    width: 240,
    height: 240,
  });
  expect(marks).toEqual([mark]);
  for (const cut of [SERPENT.fins, SERPENT.body, SERPENT.tail, SERPENT.scales, SERPENT.surf])
    expect(log).toContain(`stroke(${cut})`);
});

it("keeps the opening serpent beside the left HUD on the shared starting chart", () => {
  const { world, ship } = embark("Sounding");
  const mark = seaOrnaments(world).find((m) => m.kind === "serpent");
  if (!mark) throw Error("No serpent on the starting chart");
  const view = { ...ship, zoom: VIEW.zoom.start, width: 1280, height: 800 };
  const at = toScreen(view, mark);
  expect(at.x - mark.radius * view.zoom).toBeGreaterThan(328);
  expect(at.x + mark.radius * view.zoom).toBeLessThan(view.width);
  expect(at.y - mark.radius * view.zoom).toBeGreaterThan(80);
  expect(at.y + mark.radius * view.zoom).toBeLessThan(view.height - 200);
});

it("keeps the compass rose clear of the opening guidance and left rail", () => {
  const { world, ship } = embark("Sounding");
  const rose = seaOrnaments(world).find((m) => m.kind === "rose");
  if (!rose) throw Error("No compass rose at home");
  const view = { ...ship, zoom: VIEW.zoom.start, width: 1280, height: 800 };
  const { x, y } = toScreen(view, rose);
  expect(x - rose.radius * view.zoom).toBeGreaterThan(840);
  expect(y - rose.radius * view.zoom).toBeGreaterThan(80);
  expect(inView(view, rose, -rose.radius)).toBe(true);
});
