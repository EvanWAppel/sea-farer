import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  DRAWING,
  SITE_ART,
  THEME_ART,
  THEME_LAND,
  THEME_WASH,
  WASH,
} from "../../src/content/drawing";
import { HARBOUR_LEVELS } from "../../src/content/harbour";
import { CONTOUR } from "../../src/content/hills";
import { BUILDING_IDS } from "../../src/content/holdings";
import { THEME_IDS, type ThemeId } from "../../src/content/themes";
import { DAY_SECONDS, TICKS_PER_SECOND } from "../../src/content/tuning";
import { VIEW } from "../../src/content/view";
import type { Camera } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { homeParts, homePicture, homeSpot } from "../../src/render/home";
import { type Picture, sitePicture } from "../../src/render/illustrations";
import { LAND, NIGHT } from "../../src/render/ink";
import { partsOf, settlementPicture, settlementSpot } from "../../src/render/settlements";
import {
  clearingsOn,
  drawThemePictures,
  landOf,
  themePicture,
  themeScatter,
  tiersAt,
  washesIn,
} from "../../src/render/themes";
import { type Game, isNight, newGame } from "../../src/sim/game";
import { polar } from "../../src/sim/geometry";
import { parseSave, writeSave } from "../../src/sim/save";
import { coastRadius, type Island, islandById, type Region } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { setHome } from "../helpers/harbour";
import { hold } from "../helpers/holdings";
import { hullOf, inside, opsOf, painted, pointsOf, strongest } from "../helpers/pictures";
import { biggest, continent, first, lookAt, siteOn, smallest, themed } from "../helpers/themes";

const CLOSE = THEME_ART.fine * 2;
/** Every theme but the one whose bars of sand lie off the coast. */
const ON_LAND = THEME_IDS.filter((id) => id !== "shoals");

function drawn(game: Game, camera: Camera): string[] {
  const { ctx, log } = fakeCanvas();
  drawThemePictures(ctx, game, camera, 1 / camera.zoom);
  return log;
}

function charted(game: Game, camera: Camera): string[] {
  const { ctx, log } = fakeCanvas();
  const scene = { camera, ship: game.ship, wake: [], boats: [], game, dpr: 1 };
  drawChart(ctx, prepareChart(game.world), scene);
  return log;
}

type Point = [number, number];

/** How near the nearest of these comes to any of those, if that is nearer than `far`. */
function nearest(these: readonly Point[], those: readonly Point[], far = 12): number {
  const xs = these.map(([x]) => x);
  const ys = these.map(([, y]) => y);
  const [left, right] = [Math.min(...xs) - far, Math.max(...xs) + far];
  const [top, bottom] = [Math.min(...ys) - far, Math.max(...ys) + far];
  const close = those.filter(([u, v]) => u >= left && u <= right && v >= top && v <= bottom);
  let least = far;
  for (const [x, y] of these)
    for (const [u, v] of close) least = Math.min(least, Math.hypot(x - u, y - v));
  return least;
}

/** The most of the pen in a picture: the ink of whichever coat has most of it. */
function inkOf(picture: Picture): string {
  const inks = opsOf(picture).filter((_, i) => i % 4 === 2);
  const most = inks.sort((a, b) => b.length - a.length)[0];
  if (!most) throw new Error("a picture with no ink in it");
  return most;
}

const pictureOf = (game: Game, island: Island, theme: ThemeId) =>
  themePicture(island, theme, clearingsOn(game, island));

/** Planets enough that what holds on all of them is no accident of one coast. */
const PLANETS = [..."abcdefghijklmnopqrst"];
/** Everything home has by its last level. */
const GREAT = homeParts({ level: HARBOUR_LEVELS.length, going: false });

describe("what a region is like, drawn on its islands", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it.each(THEME_IDS)("scatters %s over an island that has been seen", (theme) => {
    const { game, island } = themed(theme, first);
    expect(painted(drawn(game, lookAt(island, CLOSE)))).toBeGreaterThan(0);
    expect(pointsOf(pictureOf(game, island, theme)).length).toBeGreaterThan(100);
  });

  it.each(THEME_IDS)("draws nothing of %s on an island nobody has seen", (theme) => {
    const { game, island } = themed(theme, first);
    island.seen = false;
    expect(drawn(game, lookAt(island, CLOSE))).toEqual([]);
    const log = charted(game, lookAt(island, CLOSE));
    expect(log).not.toContain(`fillStyle=${THEME_LAND[theme]}`);
    for (const tint of new Set(Object.values(THEME_WASH[theme])))
      expect(log).not.toContain(`fillStyle=${tint}`);
  });

  it.each(THEME_IDS)("draws %s the same every time, and after a save", (theme) => {
    const { game, island } = themed(theme, first);
    siteOn(game, island, "timber", 1);
    const once = drawn(game, lookAt(island, CLOSE));
    expect(drawn(game, lookAt(island, CLOSE))).toEqual(once);
    expect(opsOf(pictureOf(game, { ...island }, theme))).toEqual(
      opsOf(pictureOf(game, island, theme)),
    );
    expect(drawn(parseSave(writeSave(game)), lookAt(island, CLOSE))).toEqual(once);
  });

  it("draws each theme its own way", () => {
    const pictures = THEME_IDS.map((theme) => {
      const { game, island } = themed(theme, first);
      return opsOf(pictureOf(game, island, theme)).join("|");
    });
    expect(new Set(pictures).size).toBe(THEME_IDS.length);
  });

  it("draws one island unlike the next", () => {
    const { game, island } = themed("rock", first);
    const other = game.world.islands.find((i) => i.region === island.region && i.id !== island.id);
    if (!other) throw new Error("a region of one island");
    expect(opsOf(themePicture({ ...other, coast: island.coast }, "rock"))).not.toEqual(
      opsOf(themePicture(island, "rock")),
    );
  });

  it("leaves the hub as it was", () => {
    const { game } = themed("ruins", first);
    const hub = islandById(game.world, 0);
    expect(game.world.regions[hub.region]?.theme).toBeNull();
    hub.seen = true;
    const site = siteOn(game, hub, "timber", 1);
    expect(drawn(game, lookAt(hub, CLOSE))).toEqual([]);
    expect(drawn(game, lookAt(site, CLOSE))).toEqual([]);
    expect(landOf(game.world, hub)).toBe(LAND);
    expect(washesIn(game.world, { region: hub.region })).toBe(WASH);
    const log = charted(game, lookAt(site, CLOSE));
    expect(log).toContain(`fillStyle=${LAND}`);
    expect(log).toContain(`fillStyle=${WASH.timber}`);
    for (const theme of THEME_IDS) expect(log).not.toContain(`fillStyle=${THEME_LAND[theme]}`);
  });

  it("gives every theme a wash of its own for the land, and none of them the bare paper", () => {
    const lands = THEME_IDS.map((theme) => THEME_LAND[theme]);
    expect(new Set([...lands, LAND]).size).toBe(THEME_IDS.length + 1);
  });

  it.each(THEME_IDS)("washes the land of %s under its contour lines, however far off", (theme) => {
    const { game, island } = themed(theme, first);
    expect(landOf(game.world, island)).toBe(THEME_LAND[theme]);
    for (const zoom of [CLOSE, DRAWING.zoom.from / 2, 0.05]) {
      const log = charted(game, lookAt(island, zoom));
      const wash = log.indexOf(`fillStyle=${THEME_LAND[theme]}`);
      expect(wash).toBeGreaterThan(-1);
      expect(log[wash + 1]).toMatch(/^fill\(.*quadraticCurveTo/);
      // The coast is inked over it, and the land has no other colour under it.
      expect(log.slice(wash + 2).find((l) => l.startsWith("stroke("))).toMatch(/quadraticCurveTo/);
      expect(log).not.toContain(`fillStyle=${LAND}`);
    }
    // The contours come after, close in.
    const log = charted(game, lookAt(island, CLOSE));
    const wash = log.indexOf(`fillStyle=${THEME_LAND[theme]}`);
    expect(log.indexOf(`globalAlpha=${CONTOUR.fine.ink}`, wash)).toBeGreaterThan(wash);
  });

  it.each(THEME_IDS)("gives the places to work in %s that theme's colours", (theme) => {
    const { game, island } = themed(theme, first);
    const site = siteOn(game, island, "timber", 1);
    const washes = washesIn(game.world, site);
    expect(washes).toBe(THEME_WASH[theme]);
    // The very same one each time, or every drawing would be made again each frame.
    expect(washesIn(game.world, site)).toBe(washes);
    const log = charted(game, lookAt(island, CLOSE));
    const ink = opsOf(sitePicture(site, island, washes) ?? [])[2];
    expect(log).toContain(`stroke(${ink})`);
    expect(log).toContain(`fillStyle=${washes.timber}`);
    if (washes.timber !== WASH.timber) expect(log).not.toContain(`fillStyle=${WASH.timber}`);
  });

  it("gives each theme a palette of its own", () => {
    const palettes = THEME_IDS.map((theme) => JSON.stringify(THEME_WASH[theme]));
    expect(new Set([...palettes, JSON.stringify(WASH)]).size).toBe(THEME_IDS.length + 1);
    for (const theme of THEME_IDS)
      expect(Object.keys(THEME_WASH[theme]).sort()).toEqual(Object.keys(WASH).sort());
  });

  it("is on the chart over the land and under the places to work", () => {
    const { game, island } = themed("pinewood", first);
    const site = siteOn(game, island, "ore", 1);
    Object.assign(game.ship, { x: island.x + island.reach + 200, y: island.y });
    const log = charted(game, lookAt(island, CLOSE));
    const at = log.indexOf(`stroke(${inkOf(pictureOf(game, island, "pinewood"))})`);
    expect(at).toBeGreaterThan(-1);
    expect(log.indexOf(`fillStyle=${THEME_LAND.pinewood}`)).toBeLessThan(at);
    expect(log.indexOf("globalAlpha=0.32")).toBeLessThan(at);
    const place = opsOf(sitePicture(site, island, THEME_WASH.pinewood) ?? [])[2];
    expect(log.indexOf(`stroke(${place})`)).toBeGreaterThan(at);
  });

  it("draws nothing below the zoom drawings start at, and comes in above it", () => {
    const { game, island } = themed("gardens", first);
    const { from, full } = DRAWING.zoom;
    const part = (share: number) => from + (full - from) * share;
    expect(drawn(game, lookAt(island, from * 0.99))).toEqual([]);
    expect(drawn(game, lookAt(island, from))).toEqual([]);
    const faint = drawn(game, lookAt(island, part(THEME_ART.first / 2)));
    const whole = drawn(game, lookAt(island, full));
    expect(strongest(faint)).toBeGreaterThan(0);
    expect(strongest(faint)).toBeLessThan(strongest(whole));
    expect(strongest(drawn(game, lookAt(island, full * 3)))).toBe(strongest(whole));
  });

  it("thins out as the chart draws away: the washes and the biggest things last longest", () => {
    const { from, full } = DRAWING.zoom;
    const part = (share: number) => from + (full - from) * share;
    expect(tiersAt(from)).toEqual([0, 0, 0]);
    const [early, late] = tiersAt(part(THEME_ART.first));
    expect(early).toBeCloseTo(1);
    expect(late).toBeCloseTo(0);
    expect(tiersAt(full)).toEqual([1, 1, 0]);
    expect(tiersAt(THEME_ART.fine)).toEqual([1, 1, 1]);
    expect(tiersAt((full + THEME_ART.fine) / 2)[2]).toBeCloseTo(0.5);
    expect(tiersAt(part(THEME_ART.first / 2))[0]).toBeCloseTo(0.5);
    expect(tiersAt(part((1 + THEME_ART.first) / 2))[1]).toBeCloseTo(0.5);
    for (const theme of THEME_IDS) {
      const { game, island } = themed(theme, first);
      const some = drawn(game, lookAt(island, part(THEME_ART.first)));
      const all = drawn(game, lookAt(island, full));
      const inked = (log: string[]) => log.filter((l) => l.startsWith("stroke(") && l.length > 9);
      expect(inked(some).length).toBeGreaterThan(0);
      expect(inked(some).length).toBeLessThan(inked(all).length);
      for (const stroke of inked(some)) expect(all).toContain(stroke);
      // And the small things come last of all, once the chart is nearer still.
      const near = drawn(game, lookAt(island, THEME_ART.fine));
      expect(inked(all).length).toBeLessThan(inked(near).length);
      for (const stroke of inked(all)) expect(near).toContain(stroke);
    }
  });

  it("draws nothing for an island that is off the screen", () => {
    const { game, island } = themed("marsh", first);
    const away = island.reach + THEME_ART.margin + 2 + 640 / CLOSE;
    expect(drawn(game, lookAt({ x: island.x + away, y: island.y }, CLOSE))).toEqual([]);
    expect(
      painted(drawn(game, lookAt({ x: island.x + 600 / CLOSE, y: island.y }, CLOSE))),
    ).toBeGreaterThan(0);
  });

  it.each(THEME_IDS)(
    "draws only the parts of a big island of %s that are on the screen",
    (theme) => {
      const { game, island } = themed(theme, continent);
      const parts = themeScatter(island, theme);
      expect(parts.length).toBeGreaterThan(4);
      // Nothing in a part is farther from its middle than it says, or it would be left out too soon.
      for (const part of parts)
        for (const [x, y] of pointsOf([...part.first, ...part.rest, ...part.fine]))
          expect(Math.hypot(x - part.x, y - part.y)).toBeLessThanOrEqual(part.r);
      const wide = { ...lookAt(island, THEME_ART.fine), width: 8000, height: 8000 };
      const all = drawn(game, wide);
      // Its coast due west, which on a continent is well short of as far as it reaches.
      const west = island.x - coastRadius(island, Math.PI);
      const end = drawn(game, lookAt({ x: west, y: island.y }, VIEW.zoom.max));
      expect(painted(end)).toBeGreaterThan(0);
      expect(painted(end)).toBeLessThan(painted(all) / 2);
    },
  );

  it("makes an island's drawing once and keeps it", () => {
    let made = 0;
    class Counted extends FakePath {
      constructor() {
        super();
        made++;
      }
    }
    vi.stubGlobal("Path2D", Counted);
    const { game, island } = themed("ruins", first);
    siteOn(game, island, "garden", 2);
    drawn(game, lookAt(island, CLOSE));
    const once = made;
    expect(once).toBeGreaterThan(0);
    drawn(game, lookAt(island, CLOSE * 1.3));
    drawn(game, lookAt({ x: island.x + 50, y: island.y }, CLOSE));
    expect(made).toBe(once);
    vi.stubGlobal("Path2D", FakePath);
  });

  it.each(ON_LAND)("keeps %s on the land", (theme) => {
    for (const pick of [first, smallest]) {
      const { game, island } = themed(theme, pick);
      for (const [x, y] of pointsOf(pictureOf(game, island, theme)))
        expect(Math.hypot(x, y)).toBeLessThanOrEqual(coastRadius(island, Math.atan2(y, x)));
    }
  });

  it("lays the shoals' bars of sand just off the coast, and no farther", () => {
    const { game, island } = themed("shoals", first);
    const points = pointsOf(pictureOf(game, island, "shoals"));
    const out = points.map(([x, y]) => Math.hypot(x, y) - coastRadius(island, Math.atan2(y, x)));
    expect(Math.max(...out)).toBeGreaterThan(0);
    expect(Math.max(...out)).toBeLessThanOrEqual(THEME_ART.margin);
  });

  it.each(THEME_IDS)("scales %s to the island's size, up to a point", (theme) => {
    const small = themed(theme, smallest);
    const big = themed(theme, biggest);
    const few = pointsOf(pictureOf(small.game, small.island, theme)).length;
    const many = pointsOf(pictureOf(big.game, big.island, theme)).length;
    expect(few).toBeGreaterThan(60);
    expect(many).toBeGreaterThan(few * 2);
    // There is a most of everything, so that no island costs more to draw than the chart can spare.
    const grown = (by: number) => {
      const coast = big.island.coast.map((r) => r * by);
      return pointsOf(themePicture({ ...big.island, coast, reach: big.island.reach * by }, theme));
    };
    expect(grown(12).length).toBeLessThan(grown(6).length * 1.15);
  });

  it.each(THEME_IDS)(
    "has %s give way to whatever it is told to, and move nothing else",
    (theme) => {
      const { island } = themed(theme, first);
      const bare = pointsOf(themePicture(island, theme));
      const [x, y] = bare[Math.floor(bare.length / 2)] as Point;
      const about = pointsOf(themePicture(island, theme, [{ x, y, r: 30 }]));
      expect(about.length).toBeLessThan(bare.length);
      expect(about.length).toBeGreaterThan(bare.length / 4);
      expect(nearest([[x, y]], about, 31)).toBeGreaterThanOrEqual(30);
      const before = new Set(bare.map(String));
      for (const point of about) expect(before.has(String(point))).toBe(true);
    },
  );

  it.each(THEME_IDS)("keeps %s clear of the drawings of places to work", (theme) => {
    const { game, island } = themed(theme, first);
    const bare = pointsOf(pictureOf(game, island, theme));
    const sites = (["timber", "fibre", "ore", "garden"] as const).map((kind, i) =>
      siteOn(game, island, kind, 0.4 + i * 1.5),
    );
    const about = pointsOf(pictureOf(game, island, theme));
    for (const site of sites) {
      const [dx, dy] = [site.x - island.x, site.y - island.y];
      const place = pointsOf(sitePicture(site, island) ?? []).map(
        ([x, y]) => [x + dx, y + dy] as [number, number],
      );
      expect(nearest(place, about)).toBeGreaterThan(2);
      // And of the mark on the coast.
      expect(nearest([[dx, dy]], about, SITE_ART.clear + 1)).toBeGreaterThan(SITE_ART.clear);
    }
    // What is left is where it was.
    const before = new Set(bare.map(String));
    for (const point of about) expect(before.has(String(point))).toBe(true);
    expect(about.length).toBeGreaterThan(bare.length / 4);
  });

  it("draws over a place to work nobody knows of, which would give it away", () => {
    const { game, island } = themed("pinewood", first);
    const bare = opsOf(pictureOf(game, island, "pinewood"));
    siteOn(game, island, "ore", 2, { known: false });
    expect(opsOf(pictureOf(game, island, "pinewood"))).toEqual(bare);
    const log = drawn(game, lookAt(island, CLOSE));
    expect(log).toContain(`stroke(${inkOf(pictureOf(game, island, "pinewood"))})`);
  });

  it("makes the drawing again when a place to work is found", () => {
    const { game, island } = themed("rock", first);
    const site = siteOn(game, island, "garden", 2, { known: false });
    const before = drawn(game, lookAt(island, CLOSE));
    site.known = true;
    const after = drawn(game, lookAt(island, CLOSE));
    expect(after).not.toEqual(before);
    expect(after).toContain(`stroke(${inkOf(pictureOf(game, island, "rock"))})`);
  });

  it.each(THEME_IDS)(
    "keeps %s clear of a place to work just off the coast, once it is known",
    (theme) => {
      const { game, island } = themed(theme, first);
      const bare = pointsOf(pictureOf(game, island, theme));
      const room = THEME_ART.clear.atSea;
      // Near enough in that some of what is drawn on the island is within the room it is given.
      const off = (angle: number): Point => {
        const { x, y } = polar(angle, coastRadius(island, angle) + room / 4);
        return [x, y];
      };
      const within = (at: Point) =>
        bare.filter(([x, y]) => Math.hypot(x - at[0], y - at[1]) < room).length;
      const angles = Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2);
      const [dx, dy] = angles.map(off).sort((a, b) => within(b) - within(a))[0] as Point;
      expect(within([dx, dy])).toBeGreaterThan(0);
      const at = { island: null, x: island.x + dx, y: island.y + dy };
      const site = siteOn(game, island, "fish", 0, { ...at, known: false });
      const before = drawn(game, lookAt(island, CLOSE));
      expect(pointsOf(pictureOf(game, island, theme))).toEqual(bare);

      site.known = true;
      const about = pointsOf(pictureOf(game, island, theme));
      expect(about.length).toBeLessThan(bare.length);
      expect(nearest([[dx, dy]], about, room + 1)).toBeGreaterThanOrEqual(room);
      const had = new Set(bare.map(String));
      for (const point of about) expect(had.has(String(point))).toBe(true);
      // And the chart draws it afresh, as it does for one found on the island.
      const after = drawn(game, lookAt(island, CLOSE));
      expect(after).not.toEqual(before);
      expect(after).toContain(`stroke(${inkOf(pictureOf(game, island, theme))})`);
    },
  );

  it.each(THEME_IDS)(
    "makes the drawing of %s again when the island is taken, and again when it is lost",
    (theme) => {
      // With so much on it that a town has to have something cleared for it.
      const { game, island } = themed(theme, first);
      const bare = drawn(game, lookAt(island, CLOSE));
      const holding = hold(game, island.id);
      const held = drawn(game, lookAt(island, CLOSE));
      expect(held).not.toEqual(bare);
      expect(held).toContain(`stroke(${inkOf(pictureOf(game, island, theme))})`);
      game.holdings = game.holdings.filter((h) => h !== holding);
      expect(drawn(game, lookAt(island, CLOSE))).toEqual(bare);
    },
  );

  it.each(THEME_IDS)(
    "stands a town in %s where the places to work leave it room, and clears the ground there",
    (theme) => {
      const { game, island } = themed(theme, first);
      // A place to work just where the town would stand moves the town on round the coast.
      const alone = settlementSpot(island);
      siteOn(game, island, "ore", alone);
      expect(settlementSpot(island, game.world.sites)).not.toBe(alone);
      const parts = partsOf(hold(game, island.id, { buildings: [...BUILDING_IDS] }));
      const town = settlementPicture(island, parts, game.world.sites);
      const unmoved = settlementPicture(island, parts);
      expect(inkOf(town)).not.toBe(inkOf(unmoved));
      // The chart draws it there, and not where it would have stood.
      const log = charted(game, lookAt(island, CLOSE));
      expect(log).toContain(`stroke(${inkOf(town)})`);
      expect(log).not.toContain(`stroke(${inkOf(unmoved)})`);
      // And that is the ground the theme leaves bare for it.
      expect(nearest(pointsOf(town), pointsOf(pictureOf(game, island, theme)))).toBeGreaterThan(2);
    },
  );

  it("paints every drawing under the night, like the land it stands on", () => {
    const { game, island } = themed("pinewood", first);
    game.tick = 1.8 * DAY_SECONDS * TICKS_PER_SECOND;
    expect(isNight(game)).toBe(true);
    const site = siteOn(game, island, "ore", settlementSpot(island) + 2);
    const parts = partsOf(hold(game, island.id, { buildings: [...BUILDING_IDS] }));
    const home = islandById(game.world, game.home);
    home.seen = true;
    const shed = homePicture(home, [{ kind: "shed", done: true }], game.world.sites);
    const spot = homeSpot(home, game.world.sites);
    const town = polar(spot, coastRadius(home, spot));
    const drawings: [Picture, Camera][] = [
      [pictureOf(game, island, "pinewood"), lookAt(island, CLOSE)],
      [sitePicture(site, island, THEME_WASH.pinewood) ?? [], lookAt(island, CLOSE)],
      [settlementPicture(island, parts, game.world.sites), lookAt(island, CLOSE)],
      [shed, lookAt({ x: home.x + town.x, y: home.y + town.y }, CLOSE)],
    ];
    for (const [picture, camera] of drawings) {
      const log = charted(game, camera);
      const night = log.indexOf(`fillStyle=${NIGHT}`);
      expect(night).toBeGreaterThan(-1);
      const at = log.indexOf(`stroke(${inkOf(picture)})`);
      expect(at).toBeGreaterThan(-1);
      expect(at).toBeLessThan(night);
      // By day there is no night to be under.
      const day = charted({ ...game, tick: 0 }, camera);
      expect(day).not.toContain(`fillStyle=${NIGHT}`);
    }
  });

  it.each(THEME_IDS)("keeps %s clear of what is built on an island that is held", (theme) => {
    const { game, island } = themed(theme, first);
    const holding = hold(game, island.id, { buildings: [...BUILDING_IDS] });
    const town = pointsOf(settlementPicture(island, partsOf(holding), game.world.sites));
    expect(nearest(town, pointsOf(pictureOf(game, island, theme)))).toBeGreaterThan(2);
    expect(drawn(game, lookAt(island, CLOSE))).toContain(
      `stroke(${inkOf(pictureOf(game, island, theme))})`,
    );
  });

  it("keeps the same room at home, where a harbour stands from the start", () => {
    const { game } = themed("gardens", first);
    const home = islandById(game.world, game.home);
    expect(clearingsOn(game, home).length).toBeGreaterThan(1);
    const town = pointsOf(homePicture(home, GREAT, game.world.sites));
    expect(nearest(town, pointsOf(pictureOf(game, home, "gardens")))).toBeGreaterThan(2);
  });

  // The town and each building's outline are the same for every theme.
  const drawHomes = () =>
    PLANETS.map((seed) => {
      const game = newGame(seed);
      const home = islandById(game.world, game.home);
      const town = pointsOf(homePicture(home, GREAT, game.world.sites));
      const buildings = GREAT.map((part) => ({
        part,
        hull: hullOf(pointsOf(homePicture(home, [part], game.world.sites))),
      }));
      return { seed, game, home, town, buildings };
    });

  let homes: ReturnType<typeof drawHomes>;

  it.each(THEME_IDS)(
    "keeps %s out of everything home has by its last level, on any planet",
    (theme) => {
      homes ??= drawHomes();
      for (const { seed, game, home, town, buildings } of homes) {
        const scatter = pointsOf(pictureOf(game, home, theme));
        expect(scatter.length, seed).toBeGreaterThan(100);
        expect(nearest(town, scatter), seed).toBeGreaterThan(2);
        // Nothing of the theme's stands inside a part either, where no line of the part is near it.
        for (const { part, hull } of buildings) {
          const within = scatter.filter((point) => inside(point, hull));
          expect(within, `${seed}, the ${part.kind}`).toEqual([]);
        }
      }
    },
  );

  it("leaves home the room for every level from the first, so that building one moves nothing", () => {
    const game = newGame("d");
    const home = islandById(game.world, game.home);
    const theme = game.world.regions[home.region]?.theme;
    if (!theme) throw new Error("home in a region with no theme");
    setHome(game, 1);
    const first = opsOf(pictureOf(game, home, theme));
    for (const [n] of HARBOUR_LEVELS.entries()) {
      setHome(game, n + 1);
      expect(opsOf(pictureOf(game, home, theme))).toEqual(first);
      if (n + 1 < HARBOUR_LEVELS.length) game.jobs = [{ level: n + 2, ticks: 100 }];
      expect(opsOf(pictureOf(game, home, theme))).toEqual(first);
    }
  });

  it("draws the home island by its region's theme, like any other", () => {
    const { game } = themed("gardens", first);
    const home = islandById(game.world, game.home);
    home.seen = true;
    for (const theme of ["marsh", "ruins"] as const) {
      (game.world.regions[home.region] as Region).theme = theme;
      const log = drawn(game, lookAt(home, CLOSE));
      expect(log).toContain(`stroke(${inkOf(pictureOf(game, home, theme))})`);
      expect(charted(game, lookAt(home, CLOSE))).toContain(`fillStyle=${THEME_LAND[theme]}`);
    }
  });

  it("leaves the middle of an island clear, for the flag that may fly there", () => {
    for (const theme of THEME_IDS) {
      const { game, island } = themed(theme, first);
      const far = pointsOf(pictureOf(game, island, theme)).map(([x, y]) => Math.hypot(x, y));
      expect(Math.min(...far)).toBeGreaterThanOrEqual(THEME_ART.clear.middle);
    }
  });

  it("changes nothing in the game", () => {
    const { game, island } = themed("shoals", first);
    siteOn(game, island, "wreck", 3);
    const before = structuredClone(game);
    drawn(game, lookAt(island, CLOSE));
    expect(game).toEqual(before);
  });
});
