import { expect, it } from "vitest";
import { UNEASE } from "../../src/content/tuning";
import { noGoods } from "../../src/sim/cargo";
import type { Game } from "../../src/sim/game";
import { outerBand } from "../../src/sim/regions";
import { moodOf, passSites, type Site, work } from "../../src/sim/sites";
import { coalPort } from "../helpers/coal-port";
import { homeSite } from "../helpers/game";

function load(game: Game, site: Site) {
  game.work = { site: site.id, progress: 0.9999 };
  game.ship.hold = noGoods();
  return work(game, 1);
}

it("a calm claim clears old warnings and never strikes, even at the next load", () => {
  const { game, seam, holding } = coalPort();
  seam.unease = 0.99;
  expect(moodOf(seam, game)).toBe(0);
  const before = game.rng.s;
  const stock = seam.stock;
  expect(load(game, seam)).toEqual([]);
  expect(seam.stock).toBe(stock - 1);
  expect(game.ship.hold.coal).toBe(1);
  expect(game.rng.s).toBe(before);
  expect(seam).toMatchObject({ unease: 0, shutUntil: null });
  holding.stage = "grumbling";
  load(game, seam);
  expect(seam.unease).toBeCloseTo(1 / 24);
  holding.stage = "calm";
  passSites(game, 0.01);
  expect(seam.unease).toBe(0);
  const home = homeSite(game, "coal");
  load(game, home);
  expect(home.unease).toBe(0);
});

it("ordinary sites in home waters take twice as many loads to turn, and still warn before danger", () => {
  const { game, seam } = coalPort();
  game.holdings = [];
  seam.stock = 30;
  for (let i = 1; i <= 16; i++) {
    expect(load(game, seam)).not.toContainEqual({ type: "site-shut", site: seam.id });
    expect(seam.unease).toBeCloseTo(i / 24);
    if (i === 15) expect(moodOf(seam)).toBe(2);
  }
  seam.unease = 23 / 24;
  expect(load(game, seam)).toContainEqual({ type: "site-shut", site: seam.id });
});

it("halves the chance of a strike on a risky load in home waters", () => {
  const { game, seam } = coalPort();
  game.holdings = [];
  let hits = 0;
  for (let i = 0; i < 1000; i++) {
    Object.assign(seam, { stock: 12, unease: 0.8, shutUntil: null });
    game.trades = [];
    game.rng.s = i * 7919;
    load(game, seam);
    if (seam.shutUntil !== null) hits++;
  }
  expect(hits / 1000).toBeGreaterThan(0.07);
  expect(hits / 1000).toBeLessThan(0.13);
});

it("leaves harvesting in other regions unchanged, even on a calm claim", () => {
  const { game, seam } = coalPort(true);
  load(game, seam);
  expect(seam.unease).toBeCloseTo(1 / UNEASE.patience[outerBand(game, seam.region)]);
});

it("a claim does not shelter the open sea and rich sites retain their longer patience", () => {
  const { game, seam } = coalPort();
  const offshore = game.world.sites.find(
    (s) => !s.home && s.region === seam.region && s.island === null,
  );
  if (!offshore) throw Error("No offshore site");
  Object.assign(offshore, { stock: 80, max: 80 });
  load(game, offshore);
  expect(offshore.unease).toBeCloseTo(1 / 40, 6);
});
