import { expect, type Page, test } from "@playwright/test";
import { THEME_LAND } from "../src/content/drawing";
import { BUILDING_IDS } from "../src/content/holdings";
import type { SiteKind } from "../src/content/sites";
import { THEME_IDS, type ThemeId } from "../src/content/themes";
import { VIEW } from "../src/content/view";
import { type Game, newGame } from "../src/sim/game";
import { polar } from "../src/sim/geometry";
import { coastRadius, type Island, type Region, regionAt } from "../src/sim/world";
import { anchorBy, noPowers } from "../test/helpers/game";
import { emptyIslands, hold } from "../test/helpers/holdings";
import { open } from "./open";
import { picture, zoom } from "./pictures";

// Twice the pixels, so a small drawing can be judged from a picture of it.
test.use({ deviceScaleFactor: 2 });
test.setTimeout(90_000);

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

const KINDS: readonly SiteKind[] = ["timber", "ore"];

/** Everything in a region seen, and every place to work there known. */
function chart(game: Game, region: number): void {
  for (const island of game.world.islands) if (island.region === region) island.seen = true;
  for (const site of game.world.sites) if (site.region === region) site.known = true;
}

/**
 * A planet whose first small island with nothing on it is in a region of this theme, with two places
 * to work on its coast. The region is charted. Its biggest island comes back as well.
 */
function themed(theme: ThemeId) {
  const game = newGame("Gasket Proper");
  noPowers(game);
  const island = emptyIslands(game)
    .filter((i) => i.reach > 125 && i.reach < 145)
    .at(0);
  if (!island) throw new Error("no island of that size");
  const region = game.world.regions[island.region] as Region;
  region.theme = theme;
  game.world.sites = game.world.sites.filter((s) => s.island !== island.id);
  KINDS.forEach((kind, i) => {
    const angle = 0.9 + (i / KINDS.length) * Math.PI * 2;
    const shore = polar(angle, coastRadius(island, angle));
    const state = { stock: 20, max: 20, unease: 0, shutUntil: null, known: true, home: false };
    const at = { x: island.x + shore.x, y: island.y + shore.y };
    game.world.sites.push({ id: 0, kind, region: region.id, island: island.id, ...at, ...state });
  });
  game.world.sites.forEach((site, id) => {
    site.id = id;
  });
  chart(game, region.id);
  const main = game.world.islands
    .filter((i) => i.region === region.id)
    .sort((a, b) => b.reach - a.reach)[0] as Island;
  return { game, island, main };
}

/** How much of a patch round the middle of the screen is one colour, near enough. */
function share(page: Page, colour: string, dx: number, dy: number) {
  return page.evaluate(
    ([hex, x, y]) => {
      const c = document.querySelector("canvas") as HTMLCanvasElement;
      const dpr = c.width / c.clientWidth;
      const side = Math.round(40 * dpr);
      const left = Math.round((c.clientWidth / 2 + x) * dpr - side / 2);
      const top = Math.round((c.clientHeight / 2 + y) * dpr - side / 2);
      const pixels = c.getContext("2d")?.getImageData(left, top, side, side).data ?? [];
      const want = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
      let same = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (want.every((v, k) => Math.abs((pixels[i + k] ?? 0) - v) < 14)) same++;
      return same / (side * side);
    },
    [colour, dx, dy] as const,
  );
}

for (const theme of THEME_IDS) {
  test(`an island in a region of ${theme} is washed and drawn that way`, async ({ page }) => {
    const { game, island } = themed(theme);
    anchorBy(game, island, 0);
    await open(page, game);
    const start = VIEW.zoom.start;
    // The middle of the island is kept clear, so the wash shows there whatever is drawn round it.
    const dx = (island.x - game.ship.x) * start;
    await expect.poll(() => share(page, THEME_LAND[theme], dx, 0)).toBeGreaterThan(0.3);
    const around = island.reach + 90;
    await picture(page, `theme-${theme}`, game, island, around, start);
    const close = await zoom(page, start, 4);
    await picture(page, `theme-${theme}-close`, game, island, around, close);
    const far = await zoom(page, close, -7);
    await picture(page, `theme-${theme}-coming-in`, game, island, around, far);
  });

  test(`what is built on an island of ${theme} has its room`, async ({ page }) => {
    const { game, island } = themed(theme);
    hold(game, island.id, { buildings: [...BUILDING_IDS] });
    anchorBy(game, island, 0);
    await open(page, game);
    const close = await zoom(page, VIEW.zoom.start, 3);
    await picture(page, `theme-${theme}-held`, game, island, island.reach + 90, close);
  });

  test(`the biggest island of a region of ${theme} is drawn that way too`, async ({ page }) => {
    const { game, main } = themed(theme);
    anchorBy(game, main, 0);
    game.region = regionAt(game.world, game.ship).id;
    await open(page, game);
    await picture(page, `theme-${theme}-main`, game, main, main.reach + 60, VIEW.zoom.start);
  });
}

test("two regions of different themes can be told apart from well out", async ({ page }) => {
  const game = newGame("Gasket Proper");
  noPowers(game);
  const { islands, regions } = game.world;
  const themeOf = (island: Island) => regions[island.region]?.theme ?? null;
  const gap = (a: Island, b: Island) => Math.hypot(a.x - b.x, a.y - b.y) - a.reach - b.reach;
  // The two islands of unlike regions with the least water between them.
  let pair: [Island, Island] | null = null;
  for (const a of islands)
    for (const b of islands) {
      if (a.id >= b.id || a.region === b.region || !themeOf(a) || !themeOf(b)) continue;
      if (themeOf(a) === themeOf(b)) continue;
      if (!pair || gap(a, b) < gap(...pair)) pair = [a, b];
    }
  if (!pair) throw new Error("no two regions differ");
  const [a, b] = pair;
  chart(game, a.region);
  chart(game, b.region);
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const sail = { speed: 0, turn: 0, sail: 0, anchored: true, aground: null };
  Object.assign(game.ship, { ...middle, ...sail });
  game.region = regionAt(game.world, game.ship).id;
  await open(page, game);
  const start = VIEW.zoom.start;
  for (const island of pair) {
    const theme = themeOf(island) as ThemeId;
    const dx = (island.x - game.ship.x) * start;
    const dy = (island.y - game.ship.y) * start;
    if (Math.abs(dx) < 600 && Math.abs(dy) < 360)
      await expect.poll(() => share(page, THEME_LAND[theme], dx, dy)).toBeGreaterThan(0.3);
  }
  await picture(page, "themes-side-by-side-near", game, middle, 2000, start);
  const out = await zoom(page, start, -3);
  await picture(page, "themes-side-by-side", game, middle, 4000, out);
  const far = await zoom(page, out, -3);
  await picture(page, "themes-side-by-side-far", game, middle, 6000, far);
});
