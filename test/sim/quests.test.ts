import { expect, it } from "vitest";
import { claimCards, passClaims } from "../../src/sim/claiming";
import { embark } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { questOn } from "../../src/sim/quests";
import { remember, written } from "../../src/sim/sea-memory";
import type { Game } from "../../src/sim/state";
import { anchorBy, anchorHome } from "../helpers/game";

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

it("keeps the mark of a request that has been taken on, wherever the ship is", () => {
  for (const name of ["Widow's Kettle", "Tideline", "Long Face", "Crape", "Phantom"]) {
    const game = embark("cork");
    const land = named(game, name);
    game.claims.problems.push({ island: land.id, step: 1, since: 0, claimed: false });
    anchorBy(game, land);
    expect(questOn(game, land), `${name}, at anchor`).toBe("open");
    game.ship.anchored = false;
    expect(questOn(game, land), `${name}, under way`).toBe("open");
    anchorHome(game);
    expect(questOn(game, land), `${name}, from home`).toBe("open");
  }
});

it("counts an island as done once it is bought and its contact can't ask again", () => {
  const game = embark("cork");
  const lisa = named(game, "Widow's Kettle");
  game.claims.problems.push({ island: lisa.id, step: 0, since: 0, claimed: true });
  expect(questOn(game, lisa)).toBe("done");
});

it("sends the player to the three who know about the sword before the shop", () => {
  const game = embark("cork");
  const shop = named(game, "Redeemable");
  const knows = ["No Offence", "Breath", "Offence"].map((n) => named(game, n));
  for (const land of knows) takeIsland(game, land.id, "force");
  for (const { id } of knows)
    if (!game.claims.problems.some((p) => p.island === id))
      game.claims.problems.push({ island: id, step: 0, since: 0, claimed: true });
  if (!game.claims.conflicts.some((c) => c.island === shop.id))
    game.claims.conflicts.push({ island: shop.id, result: null });
  const { facts } = remember(game, { sea: "Up to the Hilt" });
  expect(knows.map((l) => questOn(game, l))).toEqual(["open", "open", "open"]);
  expect(questOn(game, shop)).toBeNull();
  for (const { id } of knows) facts[`heard${id}`] = true;
  expect(knows.map((l) => questOn(game, l))).toEqual(["done", "done", "done"]);
  expect(questOn(game, shop)).toBe("open");
});

it("says nothing while an island takes its day to come round", () => {
  const game = embark("cork");
  const birch = named(game, "Birch Landing");
  game.claims.problems.push({ island: birch.id, step: 0, since: 0, claimed: false });
  const { facts } = remember(game, { sea: "Fixing To" });
  facts[`due${birch.id}`] = game.tick + 10;
  expect(questOn(game, birch)).toBeNull();
  game.tick += 10;
  expect(questOn(game, birch)).toBe("open");
});

it("doesn't call an island done while its contact is still waiting to ask", () => {
  const game = embark("cork");
  const nakhod = named(game, "Nakhod");
  game.claims.problems.push({ island: nakhod.id, step: 0, since: 0, claimed: true });
  expect(questOn(game, nakhod)).toBeNull();
  remember(game, { sea: "Kopekiya" }).facts.folder = true;
  expect(questOn(game, nakhod)).toBe("open");
});
