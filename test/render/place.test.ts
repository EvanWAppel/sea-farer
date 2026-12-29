import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { HARBOUR_LEVELS, PLACE_ART } from "../../src/content/harbour";
import { BUILDING_IDS } from "../../src/content/holdings";
import { homeParts, homePicture } from "../../src/render/home";
import { drawPlace, type Paper, type Place, placeKey, placePicture } from "../../src/render/place";
import { settlementPicture, sizeOn } from "../../src/render/settlements";
import { newGame } from "../../src/sim/game";
import { ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { emptyIslands, hold } from "../helpers/holdings";
import { opsOf, painted, pointsOf } from "../helpers/pictures";

const PAPER: Paper = { width: 990, height: PLACE_ART.tall, dpr: 2 };
const LEVELS = HARBOUR_LEVELS.map((_, i) => i + 1);

function places() {
  const game = newGame("Gasket Proper");
  const island = islandById(game.world, game.home);
  const home = (level: number, ready: number | null = null): Place => ({
    of: "home",
    island,
    harbour: { level, ready },
  });
  const [other] = emptyIslands(game);
  if (!other) throw new Error("no islands");
  const holding = hold(game, other.id, { buildings: ["harbour", "storehouse"] });
  const held: Place = { of: "held", island: other, holding };
  const port: Place = { of: "port", island: other };
  return { game, island, home, other, holding, held, port };
}

function drawn(place: Place, paper = PAPER): string[] {
  const { ctx, log } = fakeCanvas();
  drawPlace(ctx, place, paper);
  return log;
}

/** How many pixels to one of the island's own units the place was drawn at. */
const zoomIn = (log: readonly string[]): number =>
  Number(
    log
      .find((l) => l.startsWith("scale("))
      ?.slice("scale(".length)
      .split(",")[0],
  );

describe("the picture at the top of a harbour's screen", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it("shows home differently at every level, with what was there before still there", () => {
    const { home } = places();
    const pictures = LEVELS.map((level) => opsOf(placePicture(home(level))));
    expect(new Set(pictures.map((ops) => ops.join("|"))).size).toBe(LEVELS.length);
    for (let i = 1; i < pictures.length; i++)
      for (const ops of pictures[i - 1] ?? []) expect(pictures[i]).toContain(ops);
    expect(new Set(LEVELS.map((level) => placeKey(home(level)))).size).toBe(LEVELS.length);
  });

  it("shows the next level going up while it is under way", () => {
    const { home } = places();
    expect(placeKey(home(2, 500))).not.toBe(placeKey(home(2)));
    expect(placeKey(home(2, 500))).toBe(placeKey(home(2, 900)));
    const going = opsOf(placePicture(home(2, 500)));
    expect(going).not.toEqual(opsOf(placePicture(home(2))));
    expect(going).not.toEqual(opsOf(placePicture(home(3))));
  });

  it("is made of the parts the chart draws, as many of them, set on a shore of its own", () => {
    const { game, island, home, other, holding, held } = places();
    const count = (ops: string[]) => ops.filter((o) => o.length > 0).length;
    const chart = opsOf(
      homePicture(island, homeParts({ level: 4, ready: null }), game.world.sites),
    );
    const picture = opsOf(placePicture(home(4)));
    expect(count(picture)).toBe(count(chart));
    expect(picture).not.toEqual(chart);
    const built = holding.buildings.map((kind) => ({ kind, done: true }));
    expect(count(opsOf(placePicture(held)))).toBe(count(opsOf(settlementPicture(other, built))));
  });

  it("shows every building on an island of the player's, and the one going up", () => {
    const { held, holding, game } = places();
    const before = opsOf(placePicture(held));
    holding.building = { id: "fort", ready: game.tick + ticksIn(1) };
    const going = opsOf(placePicture(held));
    expect(going.length).toBeGreaterThan(before.length);
    expect(placeKey(held)).toContain("fort?");
    holding.buildings = [...BUILDING_IDS];
    holding.building = null;
    expect(opsOf(placePicture(held)).length).toBeGreaterThan(going.length);
  });

  it("has nothing standing in a harbour that isn't the player's, as the chart has nothing", () => {
    const { port } = places();
    expect(placePicture(port)).toEqual([]);
    expect(placeKey(port)).toBe("port ");
  });

  it("stands the place about the middle of its paper, and all of it on the paper", () => {
    const { home, held } = places();
    for (const height of [PLACE_ART.tall, 120, 80])
      for (const place of [home(HARBOUR_LEVELS.length), home(3, 100), home(4, 100), held]) {
        const paper = { ...PAPER, height };
        const { width, at } = PLACE_ART[place.of];
        const [middle, stand] = [paper.width * at[0], paper.height * at[1]];
        const log = drawn(place, paper);
        expect(log).toContain(`translate(${middle},${stand})`);
        const zoom = zoomIn(log);
        // One building is as wide as the content says, on paper as tall as the content means.
        expect(zoom * sizeOn(place.island)).toBeCloseTo((width * height) / PLACE_ART.tall);
        const points = pointsOf(placePicture(place));
        const across = points.map(([x]) => middle + x * zoom);
        const down = points.map(([, y]) => stand + y * zoom);
        expect(Math.min(...across)).toBeGreaterThan(0);
        expect(Math.max(...across)).toBeLessThan(paper.width);
        expect(Math.min(...down)).toBeGreaterThan(0);
        expect(Math.max(...down)).toBeLessThan(paper.height);
      }
  });

  it("is smaller on a lower piece of paper, by as much", () => {
    const { home } = places();
    const zoomOn = (height: number) => zoomIn(drawn(home(3), { ...PAPER, height }));
    expect(zoomOn(120) / zoomOn(150)).toBeCloseTo(120 / 150);
  });

  it("draws the shore and the land for every kind of place, and more where more stands", () => {
    const { home, held, port } = places();
    const counts = [port, home(1), home(5)].map((place) => painted(drawn(place)));
    expect(counts[0]).toBeGreaterThan(3);
    expect(counts[1]).toBeGreaterThan(counts[0] as number);
    expect(counts[2]).toBeGreaterThan(counts[1] as number);
    expect(painted(drawn(held))).toBeGreaterThan(counts[0] as number);
  });

  it("marks a harbour that isn't the player's with the chart's anchor, and no other", () => {
    const { home, held, port } = places();
    const arcs = (log: string[]) => log.filter((l) => l.startsWith("arc(")).length;
    expect(arcs(drawn(port))).toBeGreaterThan(0);
    expect(arcs(drawn(home(3)))).toBe(0);
    expect(arcs(drawn(held))).toBe(0);
  });

  it("draws the same thing every time", () => {
    const { home, held, port } = places();
    for (const place of [home(4, 300), held, port]) expect(drawn(place)).toEqual(drawn(place));
  });

  it("starts from a clean piece of paper, at the size it is given", () => {
    const { home } = places();
    const log = drawn(home(2));
    expect(log[0]).toBe("setTransform(2,0,0,2,0,0)");
    expect(log[1]).toBe(`clearRect(0,0,${PAPER.width},${PAPER.height})`);
  });

  it("makes a place's shapes once, and again only when what stands there changes", () => {
    const { home } = places();
    drawn(home(2));
    let made = 0;
    class Counted extends FakePath {
      constructor() {
        super();
        made++;
      }
    }
    vi.stubGlobal("Path2D", Counted);
    drawn(home(2));
    const lines = made;
    drawn(home(2));
    // Only the shore and the lie of the land, which are a few lines.
    expect(made).toBe(lines * 2);
    drawn(home(3));
    expect(made).toBeGreaterThan(lines * 3 + 10);
    vi.stubGlobal("Path2D", FakePath);
  });
});
