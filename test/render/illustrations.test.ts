import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DRAWING, SITE_ART, WASH } from "../../src/content/drawing";
import { SITE_KIND_IDS, type SiteKind } from "../../src/content/sites";
import { DISC } from "../../src/content/tuning";
import type { Camera } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import {
  drawSitePictures,
  fadeAt,
  paintPicture,
  sitePicture,
  spotsOn,
} from "../../src/render/illustrations";
import { LAND } from "../../src/render/ink";
import { embark, type Game } from "../../src/sim/game";
import { dist, polar } from "../../src/sim/geometry";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Site } from "../../src/sim/sites";
import { coastRadius, type Island } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { emptyIslands } from "../helpers/holdings";
import { opsOf, painted, pointsOf, strongest } from "../helpers/pictures";
import { bareGame } from "../helpers/upkeep";

const AT_SEA: readonly SiteKind[] = ["fish", "wreck"];
/** Lit water has its light. */
const PLAIN: readonly SiteKind[] = ["glow"];
const DRAWN = SITE_KIND_IDS.filter((kind) => !PLAIN.includes(kind));
const CLOSE = DRAWING.zoom.full * 2;

/** A planet with one place to work, known, on an island that has been seen or off its coast. */
function scene(kind: SiteKind, more: Partial<Site> = {}) {
  const game = kind === "bitumen" ? embark("drawn") : bareGame("drawn");
  const island =
    kind === "bitumen" ? game.world.islands.find((i) => i.name === "Qarit") : emptyIslands(game)[0];
  if (!island) throw new Error("no islands");
  if (kind === "bitumen") game.claims.burned.push(island.id);
  island.seen = true;
  const angle = 4;
  const off = polar(angle, coastRadius(island, angle) + (AT_SEA.includes(kind) ? 300 : 0));
  const site: Site = {
    id: 0,
    kind,
    region: island.region,
    island: AT_SEA.includes(kind) ? null : island.id,
    x: island.x + off.x,
    y: island.y + off.y,
    stock: 20,
    max: 20,
    unease: 0,
    shutUntil: null,
    known: true,
    home: false,
    ...more,
  };
  game.world.sites = [site];
  return { game, island, site };
}

const view = (at: { x: number; y: number }, zoom = CLOSE): Camera => ({
  x: at.x,
  y: at.y,
  zoom,
  width: 1280,
  height: 800,
});

function drawn(game: Game, camera: Camera): string[] {
  const { ctx, log } = fakeCanvas();
  drawSitePictures(ctx, game.world, camera, 1 / camera.zoom);
  return log;
}

const pictureOf = (site: Site, island: Island) => {
  const picture = sitePicture(site, site.island === null ? null : island);
  if (!picture) throw new Error(`no picture of ${site.kind}`);
  return picture;
};

describe("drawings of places to work", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it.each(DRAWN)("draws %s once it is known", (kind) => {
    const { game, site } = scene(kind);
    expect(painted(drawn(game, view(site)))).toBeGreaterThan(0);
    site.known = false;
    expect(drawn(game, view(site))).toEqual([]);
  });

  it("draws each kind its own way", () => {
    const pictures = DRAWN.map((kind) => {
      const { site, island } = scene(kind);
      return opsOf(pictureOf(site, island)).join("|");
    });
    expect(new Set(pictures).size).toBe(DRAWN.length);
    for (const ops of pictures) expect(ops.length).toBeGreaterThan(200);
  });

  it.each(PLAIN)("draws no picture for %s, near or far", (kind) => {
    const { game, site, island } = scene(kind);
    expect(sitePicture(site, island)).toBeNull();
    for (const zoom of [CLOSE, DRAWING.zoom.full, DRAWING.zoom.from])
      expect(drawn(game, view(site, zoom))).toEqual([]);
  });

  it.each(["coal", "oil", "bitumen"] as const)(
    "still marks known %s on the chart, whole and close",
    (kind) => {
      const { game, site } = scene(kind);
      const chart = (camera: Camera) => {
        const { ctx, log } = fakeCanvas();
        const { ship } = game;
        drawChart(ctx, prepareChart(game.world), {
          camera,
          ship,
          wake: [],
          boats: [],
          game,
          dpr: 1,
        });
        return log;
      };
      for (const camera of [
        view({ x: 0, y: 0 }, 400 / DISC.radius),
        view(site, 0.62),
        view(site),
      ]) {
        site.known = true;
        const marked = chart(camera);
        site.known = false;
        expect(marked.length).toBeGreaterThan(chart(camera).length);
      }
    },
  );

  it("draws nothing on an island nobody has seen", () => {
    const { game, site, island } = scene("timber");
    island.seen = false;
    expect(drawn(game, view(site))).toEqual([]);
  });

  it("draws nothing below the zoom it starts at, and comes in above it", () => {
    const { game, site } = scene("ore");
    const { from, full } = DRAWING.zoom;
    expect(drawn(game, view(site, from * 0.99))).toEqual([]);
    expect(drawn(game, view(site, from))).toEqual([]);
    const faint = strongest(drawn(game, view(site, (from + full) / 2)));
    const whole = strongest(drawn(game, view(site, full)));
    expect(faint).toBeGreaterThan(0);
    expect(faint).toBeLessThan(whole);
    expect(strongest(drawn(game, view(site, full * 3)))).toBe(whole);
    expect([fadeAt(from * 0.5), fadeAt(from), fadeAt(full), fadeAt(9)]).toEqual([0, 0, 1, 1]);
    expect(fadeAt((from + full) / 2)).toBeCloseTo(0.5);
  });

  it("leaves out what is too small to show while it is coming in", () => {
    const { game, site } = scene("garden");
    const { from, full } = DRAWING.zoom;
    const faint = drawn(game, view(site, (from + full) / 2));
    const whole = drawn(game, view(site, full));
    expect(whole).toContain(`fillStyle=${LAND}`);
    expect(faint).not.toContain(`fillStyle=${LAND}`);
    expect(painted(faint)).toBeLessThan(painted(whole));
    expect(faint.filter((l) => l.startsWith("stroke("))).toEqual(
      whole.filter((l) => l.startsWith("stroke(")),
    );
  });

  it("draws nothing for a site that is off the screen", () => {
    const { game, site } = scene("garden");
    const away = (SITE_ART.margin + 1) / CLOSE + 640 / CLOSE + 1;
    expect(drawn(game, view({ x: site.x + away, y: site.y }))).toEqual([]);
    expect(painted(drawn(game, view({ x: site.x + 600 / CLOSE, y: site.y })))).toBeGreaterThan(0);
  });

  it("is fainter while a site is shut or worked out", () => {
    const { game, site } = scene("fibre");
    const open = strongest(drawn(game, view(site)));
    site.stock = 0;
    expect(strongest(drawn(game, view(site)))).toBeCloseTo(open * SITE_ART.spent);
    Object.assign(site, { stock: 20, shutUntil: 99 });
    expect(strongest(drawn(game, view(site)))).toBeCloseTo(open * SITE_ART.spent);
  });

  it.each(DRAWN)("draws %s the same every time, and after a save", (kind) => {
    const { game, site, island } = scene(kind);
    const first = drawn(game, view(site));
    expect(drawn(game, view(site))).toEqual(first);
    expect(opsOf(pictureOf({ ...site }, { ...island }))).toEqual(opsOf(pictureOf(site, island)));
    expect(drawn(parseSave(writeSave(game)), view(site))).toEqual(first);
  });

  it("makes a drawing once and keeps it", () => {
    let made = 0;
    class Counted extends FakePath {
      constructor() {
        super();
        made++;
      }
    }
    vi.stubGlobal("Path2D", Counted);
    const { game, site } = scene("timber");
    drawn(game, view(site));
    const once = made;
    expect(once).toBeGreaterThan(0);
    drawn(game, view(site, CLOSE * 1.3));
    expect(made).toBe(once);
    vi.stubGlobal("Path2D", FakePath);
  });

  it.each(DRAWN)("leaves room for the mark of %s, and stays near it", (kind) => {
    for (const angle of [0.3, 1.6, 3.1, 4.7]) {
      const { site, island } = scene(kind);
      if (site.island !== null) {
        const shore = polar(angle, coastRadius(island, angle));
        Object.assign(site, { x: island.x + shore.x, y: island.y + shore.y });
      }
      const points = pointsOf(pictureOf(site, island));
      const far = points.map(([x, y]) => Math.hypot(x, y));
      expect(Math.min(...far)).toBeGreaterThanOrEqual(SITE_ART.clear);
      expect(Math.max(...far)).toBeLessThanOrEqual(SITE_ART.margin);
    }
  });

  it.each(DRAWN.filter((k) => !AT_SEA.includes(k)))("draws %s inland of its site", (kind) => {
    const { site, island } = scene(kind);
    const points = pointsOf(pictureOf(site, island));
    const middle = {
      x: site.x + points.reduce((sum, [x]) => sum + x, 0) / points.length,
      y: site.y + points.reduce((sum, [, y]) => sum + y, 0) / points.length,
    };
    expect(dist(middle, island)).toBeLessThan(dist(site, island) - SITE_ART.clear);
  });

  it("takes its washes from whoever asks", () => {
    const { game, site } = scene("timber");
    const washes = { ...WASH, timber: "#123456" };
    const { ctx, log } = fakeCanvas();
    drawSitePictures(ctx, game.world, view(site), 1 / CLOSE, () => washes);
    expect(log).toContain("fillStyle=#123456");
    expect(log).not.toContain(`fillStyle=${WASH.timber}`);
    expect(drawn(game, view(site))).toContain(`fillStyle=${WASH.timber}`);
  });

  it("changes nothing in the game", () => {
    const { game, site } = scene("wreck");
    const before = structuredClone(game);
    drawn(game, view(site));
    expect(game).toEqual(before);
  });

  it("paints nothing of a picture that has faded out", () => {
    const { site, island } = scene("timber");
    const { ctx, log } = fakeCanvas();
    paintPicture(ctx, pictureOf(site, island), 1, 0);
    expect(log).toEqual([]);
  });

  it("scatters steady spots over an island, all of them on land", () => {
    const { island } = scene("timber");
    const spots = spotsOn(island, 40, 7, 12);
    expect(spots).toHaveLength(40);
    expect(spotsOn(island, 40, 7, 12)).toEqual(spots);
    expect(spotsOn(island, 40, 8, 12)).not.toEqual(spots);
    for (const { x, y } of spots)
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(coastRadius(island, Math.atan2(y, x)) - 12);
  });

  it("is on the chart under the site's mark, and over the land", () => {
    const { game, site, island } = scene("timber");
    Object.assign(game.ship, { x: site.x + 200, y: site.y });
    const { ctx, log } = fakeCanvas();
    const camera = view(game.ship, 0.62);
    drawChart(ctx, prepareChart(game.world), {
      camera,
      ship: game.ship,
      wake: [],
      boats: [],
      game,
      dpr: 1,
    });
    const ink = opsOf(pictureOf(site, island))[2];
    const at = log.indexOf(`stroke(${ink})`);
    expect(at).toBeGreaterThan(-1);
    const land = log.findIndex((l) => l.startsWith("fill(") && l.includes("quadraticCurveTo"));
    expect(land).toBeGreaterThan(-1);
    expect(land).toBeLessThan(at);
    const mark = log.findIndex((l) => l.startsWith("arc(0,0,12,"));
    expect(mark).toBeGreaterThan(at);
  });
});
