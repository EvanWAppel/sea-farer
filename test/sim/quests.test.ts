import { expect, it } from "vitest";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { embark } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { questOn } from "../../src/sim/quests";
import { written } from "../../src/sim/sea-memory";
import type { Game } from "../../src/sim/state";
import { anchorBy } from "../helpers/game";

const named = (game: Game, name: string) => {
  const land = game.world.islands.find((i) => i.name === name);
  if (!land) throw Error(name);
  return land;
};

/** Islands whose own request waits for its sea's conflict, but which have a smaller errand at anchor. */
const ERRANDS = ["Alibi", "Ours", "Last Call", "Gamesh"];

it("says there is something to do just where the game would offer it", () => {
  const world = embark("cork");
  for (const { id, name, region } of world.world.islands) {
    if (!written(world.world, region) || ERRANDS.includes(name)) continue;
    const game = structuredClone(world);
    game.memory.introduced = true;
    game.region = region;
    const land = named(game, name);
    anchorBy(game, land);
    passClaims(game);
    const offered = claimCards(game).some((c) => c.island === id);
    expect(questOn(game, land), name).toBe(offered ? "open" : null);
  }
}, 30_000);

it("is done once the request is settled, and open while an old one is unfinished", () => {
  const game = embark("cork");
  const birch = named(game, "Birch Landing");
  expect(questOn(game, birch)).toBe("open");
  const entry = { island: birch.id, step: 1 as number | null, since: 0, claimed: false };
  game.claims.problems.push(entry);
  expect(questOn(game, birch)).toBe("open");
  entry.step = null;
  entry.claimed = true;
  takeIsland(game, birch.id, "agreement");
  expect(questOn(game, birch)).toBe("done");
});

it("is done after the ruler's island is decided, and open while it waits", () => {
  const game = embark("cork");
  const ordan = named(game, "Ordan");
  expect(questOn(game, ordan)).toBeNull();
  game.claims.conflicts.push({ island: ordan.id, result: null });
  expect(questOn(game, ordan)).toBe("open");
  game.claims.conflicts = [{ island: ordan.id, result: true }];
  expect(questOn(game, ordan)).toBe("done");
});

it("leaves an island nobody has written for unmarked", () => {
  const game = embark("cork");
  const plain = game.world.islands.find((i) => !written(game.world, i.region));
  expect(plain && questOn(game, plain)).toBeNull();
});
