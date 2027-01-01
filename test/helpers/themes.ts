import type { SiteKind } from "../../src/content/sites";
import { CONTINENT } from "../../src/content/tales";
import type { ThemeId } from "../../src/content/themes";
import type { Camera } from "../../src/render/camera";
import type { Game } from "../../src/sim/game";
import { polar } from "../../src/sim/geometry";
import type { Site } from "../../src/sim/sites";
import { coastRadius, type Island, type Region } from "../../src/sim/world";
import { fresh } from "./fresh";
import { emptyIslands } from "./holdings";
import { bareGame } from "./upkeep";

const start = fresh(() => bareGame("themed"));

/** A planet with nothing on it but one island that has been seen, in a region of this theme. */
export function themed(theme: ThemeId | null, pick: (islands: Island[]) => Island | undefined) {
  const game = start();
  const island = pick(
    emptyIslands(game).filter((i) => i.region !== game.world.islands[game.home]?.region),
  );
  if (!island) throw new Error("no such island");
  island.seen = true;
  const region = game.world.regions[island.region] as Region;
  region.theme = theme;
  return { game, island, region };
}

/**
 * A coast with room for four clearings, a continent for the close views and the largest and
 * smallest ordinary islands for testing how much fits on the land.
 */
export const first = (islands: Island[]) =>
  islands.find((i) => Math.min(...i.coast) >= 145 && i.reach < 300);
export const continent = (islands: Island[]) => islands.find((i) => i.reach >= CONTINENT.size[0]);
export const biggest = (islands: Island[]) =>
  [...islands].filter((i) => i.reach < CONTINENT.size[0]).sort((a, b) => b.reach - a.reach)[0];
export const smallest = (islands: Island[]) => [...islands].sort((a, b) => a.reach - b.reach)[0];

/** A place to work on an island's coast at this angle, known unless it says otherwise. */
export function siteOn(
  game: Game,
  island: Island,
  kind: SiteKind,
  angle: number,
  more: Partial<Site> = {},
): Site {
  const shore = polar(angle, coastRadius(island, angle));
  const site: Site = {
    id: game.world.sites.length,
    kind,
    region: island.region,
    island: island.id,
    x: island.x + shore.x,
    y: island.y + shore.y,
    stock: 20,
    max: 20,
    unease: 0,
    shutUntil: null,
    known: true,
    home: false,
    ...more,
  };
  game.world.sites.push(site);
  return site;
}

/** A screen looking straight at somewhere. */
export const lookAt = (at: { x: number; y: number }, zoom: number): Camera => ({
  x: at.x,
  y: at.y,
  zoom,
  width: 1280,
  height: 800,
});
