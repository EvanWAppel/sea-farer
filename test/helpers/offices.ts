import { GUARD, REGION } from "../../src/content/holdings";
import type { Game } from "../../src/sim/game";
import { officeIn } from "../../src/sim/offices";
import { regionOf } from "../../src/sim/regions";
import type { Holding } from "../../src/sim/state";
import { bareGame, hold, islandsOut, pass } from "./upkeep";

/** Well guarded, and with nothing to eat. */
const guarded: Partial<Holding> = { garrison: GUARD.inner };

/** Too unhappy for about two weeks to send its office anything, and in no danger of revolt. */
export const idle: Partial<Holding> = {
  garrison: 0,
  how: "force",
  stage: "raids",
  stability: 22,
};

/** A region of the player's, with an office on the first island that is about to open. */
export function region(coin = 1000, some: Partial<Holding> = guarded, count: number = REGION.hold) {
  const game = bareGame();
  // Every tick a fresh one, or the first day would be over at once.
  const islands = islandsOut(game, "inner");
  const holdings = islands.slice(0, count).map((id) => hold(game, id, some));
  const [seat, ...others] = holdings as [Holding, Holding, ...Holding[]];
  seat.buildings.push("office");
  game.coin = coin;
  return { game, seat, others, holdings, islands, id: regionOf(game, seat.island) };
}

/** The same, once it has opened. */
export function tended(...given: Parameters<typeof region>) {
  const at = region(...given);
  pass(at.game, 0.01);
  if (!at.game.offices.open.includes(at.id)) throw new Error("it hasn't opened");
  return at;
}

/** A game holding this many regions, each with an open office, and coin for a long while. */
export function realm(regions: number): Game {
  const game = bareGame();
  const outer = game.world.regions.filter(
    (r) => r.ring !== "hub" && r.id !== regionOf(game, game.home),
  );
  for (const { id } of outer.slice(0, regions)) {
    const near = game.world.islands.filter((i) => i.region === id).slice(0, REGION.hold);
    for (const [i, { id: island }] of near.entries())
      hold(game, island, { garrison: 6, ...(i === 0 && { buildings: ["office"] }) });
    if (!officeIn(game, id)) throw new Error("no office");
  }
  game.coin = 100_000;
  pass(game, 0.01);
  return game;
}
