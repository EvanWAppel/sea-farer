import { expect, type Page, test } from "@playwright/test";
import { SITE_ART } from "../src/content/drawing";
import { BUILDING_IDS, BUILDINGS } from "../src/content/holdings";
import type { SiteKind } from "../src/content/sites";
import { settlementSpot } from "../src/render/settlements";
import { landOf } from "../src/render/themes";
import { type Game, newGame } from "../src/sim/game";
import { polar, type Vec } from "../src/sim/geometry";
import type { Site } from "../src/sim/sites";
import { ticksIn } from "../src/sim/state";
import { coastRadius, type Island } from "../src/sim/world";
import { anchorBy, noPowers } from "../test/helpers/game";
import { emptyIslands, hold } from "../test/helpers/holdings";
import { open } from "./open";

// Twice the pixels, so a small drawing can be judged from a picture of it.
test.use({ deviceScaleFactor: 2 });
// Pictures at that size take a while on a busy machine, and the first test takes seven of them.
test.setTimeout(90_000);
const SHOT = 20_000;

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

// Where the helm's zoom starts, and what one press of + or − does to it (`src/ui`).
const START_ZOOM = 0.62;
const STEP = 1.2;

/** Whether an island's ground is no greener than it is red, so that green on it is something drawn there. */
function isPlain(game: Game, island: Island): boolean {
  const [red = 0, green = 0] = (landOf(game.world, island).match(/[0-9a-f]{2}/g) ?? []).map((c) =>
    Number.parseInt(c, 16),
  );
  return green <= red;
}

/**
 * At anchor off a small island that has one of every place to work on its coast, a shoal and a wreck
 * off it, and whatever is built on it. Everything is known, and nothing about the ground is green.
 */
function illustrated(
  built: (typeof BUILDING_IDS)[number][],
  going: (typeof BUILDING_IDS)[number] | null,
) {
  const game = newGame("Gasket Proper");
  noPowers(game);
  const island = emptyIslands(game)
    .filter((i) => i.reach > 125 && i.reach < 145 && isPlain(game, i))
    .at(0);
  if (!island) throw new Error("no island of that size on plain ground");
  island.seen = true;
  game.world.sites = game.world.sites.filter((s) => s.island !== island.id);
  const spot = settlementSpot(island);
  const place = (kind: SiteKind, at: Vec, land: boolean) => {
    const rest = { stock: 20, max: 20, unease: 0, shutUntil: null, known: true, home: false };
    const site: Site = {
      id: 0,
      kind,
      region: island.region,
      island: land ? island.id : null,
      ...at,
      ...rest,
    };
    game.world.sites.push(site);
    return site;
  };
  const shore = (angle: number, off = 0): Vec => {
    const out = polar(angle, coastRadius(island, angle) + off);
    return { x: island.x + out.x, y: island.y + out.y };
  };
  const sites = {
    timber: place("timber", shore(spot + 1.3), true),
    fibre: place("fibre", shore(spot + 2.5), true),
    ore: place("ore", shore(spot + 3.7), true),
    garden: place("garden", shore(spot + 4.9), true),
    fish: place("fish", shore(-2.05, 60), false),
    wreck: place("wreck", shore(2.05, 60), false),
  };
  game.world.sites.forEach((site, id) => {
    site.id = id;
  });
  if (built.length > 0 || going)
    hold(game, island.id, {
      buildings: built,
      building: going && { id: going, ready: game.tick + ticksIn(BUILDINGS[going].days) },
    });
  return { game, island, sites };
}

/** Where on its coast an island's buildings gather. */
function townOf(game: Game, island: Island): Vec {
  const spot = settlementSpot(island, game.world.sites);
  const shore = polar(spot, coastRadius(island, spot));
  return { x: island.x + shore.x, y: island.y + shore.y };
}

/** Lie at anchor east of the island, clear of it, so that the whole of it is on the screen. */
function anchorOff(game: Game, island: Island): void {
  anchorBy(game, island, 0);
}

/** Zoom in so many steps, or out for fewer than none, and say what the zoom is then. */
async function zoom(page: Page, from: number, steps: number): Promise<number> {
  for (let i = 0; i < Math.abs(steps); i++)
    await page.keyboard.press(steps > 0 ? "Equal" : "Minus");
  await page.waitForTimeout(150);
  return from * STEP ** steps;
}

/** A picture of the chart and nothing else, as far as `reach` from somewhere on it. */
async function picture(page: Page, name: string, game: Game, at: Vec, reach: number, zoom: number) {
  await page.addStyleTag({ content: ".hud { visibility: hidden !important; }" });
  const { width, height } = page.viewportSize() ?? { width: 1280, height: 800 };
  const half = reach * zoom;
  const x = Math.max(0, width / 2 + (at.x - game.ship.x) * zoom - half);
  const y = Math.max(0, height / 2 + (at.y - game.ship.y) * zoom - half);
  const clip = {
    x,
    y,
    width: Math.min(width - x, half * 2),
    height: Math.min(height - y, half * 2),
  };
  await page.screenshot({ path: `shots/${name}.png`, clip, timeout: SHOT });
}

/** How many pixels of a patch of the chart are greener than they are red, as a wash of trees is. */
function greenAt(page: Page, game: Game, at: Vec, zoom: number, across: number): Promise<number> {
  return page.evaluate(
    ([dx, dy, size]) => {
      const c = document.querySelector("canvas") as HTMLCanvasElement;
      const dpr = c.width / c.clientWidth;
      const side = Math.round(size * dpr);
      const left = Math.round((c.clientWidth / 2 + dx) * dpr - side / 2);
      const top = Math.round((c.clientHeight / 2 + dy) * dpr - side / 2);
      const pixels = c.getContext("2d")?.getImageData(left, top, side, side).data ?? [];
      let green = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if ((pixels[i + 1] ?? 0) > (pixels[i] ?? 0) + 8) green++;
      return green / (side * side);
    },
    [(at.x - game.ship.x) * zoom, (at.y - game.ship.y) * zoom, across * zoom] as const,
  );
}

test("places to work are drawn on the chart, and come in as you zoom toward them", async ({
  page,
}) => {
  const { game, island, sites } = illustrated([], null);
  anchorOff(game, island);
  await open(page, game);

  // The middle of the stand of timber, which is inland of its site.
  const { timber } = sites;
  const inland =
    SITE_ART.clear + Math.min(SITE_ART.spread.max, island.reach * SITE_ART.spread.share);
  const far = Math.hypot(island.x - timber.x, island.y - timber.y);
  const stand = {
    x: timber.x + ((island.x - timber.x) / far) * inland,
    y: timber.y + ((island.y - timber.y) / far) * inland,
  };
  // The first frame may not be drawn yet when the page says it is open.
  await expect.poll(() => greenAt(page, game, stand, START_ZOOM, 30)).toBeGreaterThan(0.08);
  const around = island.reach + 150;
  await picture(page, "illustrations", game, island, around, START_ZOOM);

  const close = await zoom(page, START_ZOOM, 5);
  expect(await greenAt(page, game, stand, close, 30)).toBeGreaterThan(0.08);
  await picture(page, "illustrations-close", game, island, around, close);
  await picture(page, "illustrations-closer", game, island, 95, close);
  await picture(page, "illustrations-shoal", game, sites.fish, 80, close);
  await picture(page, "illustrations-wreck", game, sites.wreck, 110, close);

  const coming = await zoom(page, close, -9);
  await picture(page, "illustrations-coming-in", game, island, around, coming);
  const out = await zoom(page, coming, -2);
  expect(await greenAt(page, game, stand, out, 30)).toBeLessThan(0.01);
  await picture(page, "illustrations-far", game, island, around, out);
});

test("a pit and a seep are drawn where there is coal and oil", async ({ page }) => {
  const { game, island, sites } = illustrated([], null);
  sites.ore.kind = "coal";
  sites.garden.kind = "oil";
  anchorOff(game, island);
  await open(page, game);
  await picture(page, "illustrations-fuel", game, island, island.reach + 150, START_ZOOM);
  const close = await zoom(page, START_ZOOM, 5);
  await picture(page, "illustrations-coal", game, sites.ore, 95, close);
  await picture(page, "illustrations-oil", game, sites.garden, 95, close);
});

test("what is built on an island of yours is drawn on it", async ({ page }) => {
  const { game, island } = illustrated([...BUILDING_IDS], null);
  anchorOff(game, island);
  await open(page, game);
  const around = island.reach + 150;
  await picture(page, "settlement", game, island, around, START_ZOOM);
  const close = await zoom(page, START_ZOOM, 5);
  await picture(page, "settlement-close", game, island, around, close);
  await picture(page, "settlement-closer", game, townOf(game, island), 110, close);
});

for (const going of BUILDING_IDS)
  test(`a ${going} going up is drawn half built`, async ({ page }) => {
    const { game, island } = illustrated(
      BUILDING_IDS.filter((id) => id !== going && id !== "hall"),
      going,
    );
    anchorOff(game, island);
    await open(page, game);
    const close = await zoom(page, START_ZOOM, 5);
    await picture(page, `settlement-building-${going}`, game, townOf(game, island), 110, close);
  });
