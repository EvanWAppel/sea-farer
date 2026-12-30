import { expect, it } from "vitest";
import { CLAIM } from "../../src/content/holdings";
import { noGoods } from "../../src/sim/cargo";
import { obey } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { parseSave, writeSave } from "../../src/sim/save";
import { coalPort } from "../helpers/coal-port";
import { anchorAt } from "../helpers/game";
import { shipping } from "../helpers/shipping";

function vacant() {
  const { game, seam, island } = coalPort();
  game.holdings = [];
  anchorAt(game, seam);
  game.ship.hold = noGoods({ planks: 2 });
  game.stores = noGoods(CLAIM.outpost);
  return { game, island };
}
it("pays aboard first then uses just the shortfall from home and provides a local command only once", () => {
  const { game, island } = vacant();
  const hands = game.ship.hands;
  expect(obey(game, { type: "claim", how: "outpost" })).toContainEqual({
    type: "claimed",
    how: "outpost",
    island: island.id,
  });
  expect(game.ship.hands).toBe(hands - 1);
  expect(game.ship.hold.planks).toBe(0);
  expect(game.stores).toEqual(noGoods({ planks: 2 }));
  expect(game.captains).toHaveLength(1);
  const skipper = game.captains[0];
  expect(skipper).toMatchObject({
    origin: island.id,
    island: island.id,
    ship: { kind: "skiff", drive: "sail" },
  });
  expect(skipper?.ship.logbook?.crew.every((c) => c.origin === island.id)).toBe(true);
  expect(skipper?.ship.hands).toBeGreaterThan(0);
  const copy = parseSave(writeSave(game));
  copy.holdings = [];
  takeIsland(copy, island.id, "force");
  expect(copy.captains).toHaveLength(1);
});
it("keeps the same crew and ship when reclaiming an island after a save", () => {
  const { game, island } = vacant();
  const command = { type: "claim", how: "outpost" } as const;
  expect(obey(game, command)).toContainEqual({
    type: "claimed",
    how: "outpost",
    island: island.id,
  });
  const restored = parseSave(writeSave(game));
  restored.holdings = [];
  restored.stores = noGoods(CLAIM.outpost);
  expect(obey(restored, command)).toContainEqual({
    type: "claimed",
    how: "outpost",
    island: island.id,
  });
  expect(restored.captains).toEqual(game.captains);
  expect(restored.stores).toEqual(noGoods());
});
it("refuses unaffordable claims without debiting either store", () => {
  const { game } = vacant();
  game.stores.canvas = 0;
  const before = writeSave(game);
  expect(obey(game, { type: "claim", how: "outpost" })).toMatchObject([
    { type: "refused", why: "short" },
  ]);
  expect(writeSave(game) === before).toBe(true);
});
it("migrates v18 with existing claims counted and no surprise ships", () => {
  const { game, a } = shipping();
  const old = JSON.parse(writeSave(game));
  old.version = 18;
  delete old.game.claimedSkiffs;
  delete old.game.flotilla;
  delete old.game.ship.logbook;
  const copy = parseSave(JSON.stringify(old));
  expect(copy.flotilla?.name).toBeTruthy();
  expect(copy.ship.logbook?.crew).toHaveLength(game.ship.hands);
  expect(copy.claimedSkiffs).toContain(a.island);
  expect(copy.captains).toHaveLength(0);
});
