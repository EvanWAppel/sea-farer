import { REGION } from "../content/holdings";
import { newGame } from "../sim/game";
import { dist } from "../sim/geometry";
import { domainOn, holdingOn, takeIsland } from "../sim/holdings";
import { regionsHeld } from "../sim/hub";
import { heldIn, landOf, regionOf } from "../sim/regions";
import type { Game, Holding } from "../sim/state";
import { type Ambition, DAY, handsFor } from "./outlook";
import { FROZEN, newLuck } from "./planets";
import { arm, desert, type Loss, type Progress, reign } from "./reign";

/** Whether the planet can be won at all: one bot, one region after another, for as long as it takes. */
export const WANT: Ambition = {
  islands: null,
  ways: ["outpost", "agreement", "force"],
  builds: ["office", "fort"],
  // With four it held fewer regions on day 200: 5.3 against 7.2, over the same six planets.
  captains: 1,
  patrols: 0,
  campaign: true,
};

/** How things stood on one day, counted from the start of the game, and since the one before. */
export interface Mark {
  day: number;
  regions: number;
  offices: number;
  islands: number;
  captains: number;
  hull: string;
  /** Coin in hand, made in a day after costs, and made in a day from sales. */
  coin: number;
  gain: number;
  sales: number;
  lost: Partial<Record<Loss, number>>;
  /** Coin made and spent in a day, by the order that did it, and ships lost. */
  purse: Record<string, number>;
  wrecks: number;
  /** Powers it is at war with, and coin a day it pays any of them. */
  wars: number;
  tribute: number;
  /** Share of the time spent on each sort of errand. */
  time: Record<string, number>;
  /** The last errand, if it got nowhere for a long time. */
  stuck: string | null;
  refused: number;
}

export interface Campaign {
  seed: string;
  marks: Mark[];
  progress: Progress;
  /** After everybody left: how many islands there were, the day on which each of them went, and regions still held. */
  alone: { had: number; gone: number[]; regions: number } | null;
}

/** Coin that comes with regions it is given, and how long they are left alone for afterwards. */
const GIFT = 500;
const LEFT = 60;

/**
 * Hand the bot this many regions, home's and then the nearest, with as many islands as control them,
 * guarded, making something where they can, and an office in each. It asks only whether that can be held.
 */
export function endowRegions(game: Game, regions: number, coin: number): void {
  const { world, home } = game;
  const from = landOf(game, home);
  const makes = (id: number) => world.sites.some((s) => s.island === id);
  const near = world.regions
    .filter((r) => r.ring === "rim" || r.ring === "inner")
    .sort((a, b) => dist(a, from) - dist(b, from));
  const its = regionOf(game, home);
  for (const { id } of near
    .sort((a, b) => Number(b.id === its) - Number(a.id === its))
    .slice(0, regions)) {
    const free = world.islands
      .filter((i) => i.region === id && i.id !== home && !domainOn(game, i.id))
      .filter((i) => !world.ports.some((p) => p.island === i.id))
      .sort((a, b) => dist(a, from) - dist(b, from))
      .sort((a, b) => Number(makes(b.id)) - Number(makes(a.id)));
    for (const [i, { id: island }] of free.slice(0, REGION.hold - heldIn(game, id)).entries()) {
      landOf(game, island).seen = true;
      takeIsland(game, island, "outpost");
      const holding = holdingOn(game, island) as Holding;
      holding.garrison = handsFor(game, holding);
      if (i === 0) holding.buildings.push("office");
    }
  }
  game.coin += coin;
}

/** Add the days of a later stretch. What was reached twice was reached the first time. */
export function keep(all: Progress, later: Progress): void {
  for (const [regions, day] of later.regions.entries())
    if (day !== undefined) all.regions[regions] ??= day;
  all.answered ??= later.answered;
}

/** `frozen-3` is the planet everybody plays on, with its third lot of luck. */
function gameOf(seed: string): Game {
  const [on, luck] = seed.split("-");
  return on === FROZEN ? newLuck(FROZEN, "sail", Number(luck)) : newGame(seed);
}

/**
 * Play one planet, and look at how it is going on each of these days. With `given`, it starts with
 * that many regions, and is left alone for `LEFT` days at the end.
 */
export function campaign(seed: string, days: readonly number[], given = 0): Campaign {
  const from = arm(seed, undefined, gameOf(seed));
  const { game } = from;
  if (given > 0) endowRegions(game, given, GIFT);
  const report: Campaign = {
    seed,
    marks: [],
    progress: { regions: [], answered: null },
    alone: null,
  };
  for (const day of days) {
    const { progress, coin, sales, lost, time, stuck, refused, purse, wrecks } = reign(
      from,
      WANT,
      day - game.tick / DAY,
    );
    keep(report.progress, progress);
    const causes: Mark["lost"] = {};
    for (const { cause } of lost) causes[cause] = (causes[cause] ?? 0) + 1;
    report.marks.push({
      day,
      regions: regionsHeld(game),
      offices: game.offices.open.length,
      islands: game.holdings.length,
      captains: game.captains.length,
      hull: game.ship.kind,
      coin: game.coin,
      gain: coin,
      sales,
      lost: causes,
      time,
      purse,
      wrecks,
      wars: game.powers.filter((p) => p.terms.kind === "war").length,
      tribute: game.powers.reduce(
        (sum, { terms: { tribute } }) => sum + (tribute?.by === "you" ? tribute.coin : 0),
        0,
      ),
      stuck,
      refused: refused.length,
    });
  }
  if (given > 0) {
    const gone = desert(game, LEFT, true);
    report.alone = {
      had: report.marks.at(-1)?.islands ?? 0,
      gone: gone.map((g) => g.day),
      regions: regionsHeld(game),
    };
  }
  return report;
}
