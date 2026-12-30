import { expect, it } from "vitest";
import { forSaving, parkHarvest } from "../../src/app/edition";
import { mergeGames, previousGames } from "../../src/app/library";
import { obey, step } from "../../src/sim/game";
import { parseSave, writeSave } from "../../src/sim/save";
import { anchorAt, homeSite } from "../helpers/game";
import { commission } from "../helpers/routes";
import { shipping } from "../helpers/shipping";
import { FakeStorage } from "../helpers/storage";

it("keeps a stable game, fills a free place, never doubles a copy and preserves the original", () => {
  const { game } = shipping();
  const stable = new FakeStorage(),
    dev = new FakeStorage();
  const key = "sea-farer:save";
  stable.setItem(key, writeSave(game, 10));
  game.called = "North Star";
  const text = writeSave(game, 20);
  dev.setItem(key, text);
  dev.setItem("sea-farer:owner", "other");
  dev.setItem("sea-farer:test:save", writeSave({ ...game, testing: true }, 22));
  const list = previousGames(dev);
  expect(list).toHaveLength(2);
  expect(mergeGames(stable, list)).toEqual([]);
  expect(mergeGames(stable, list)).toEqual([]);
  expect(stable.getItem(key)).not.toBe(text);
  expect(stable.getItem(`${key}:2`)).toBe(text);
  expect(stable.getItem(`${key}:3`)).toBeNull();
  expect(stable.getItem("sea-farer:owner")).toBeNull();
  expect(stable.getItem("sea-farer:test:save")).toBe(dev.getItem("sea-farer:test:save"));
  expect(dev.getItem(key)).toBe(text);
  stable.setItem(`${key}:2`, writeSave(game, 30));
  expect(mergeGames(stable, list)).toEqual([]);
  expect(stable.getItem(`${key}:3`)).toBeNull();
});

it("keeps full, invalid and incompatible slots safe and reports which originals still need attention", () => {
  const { game } = shipping();
  const stable = new FakeStorage(),
    dev = new FakeStorage();
  for (const key of [
    "sea-farer:save",
    "sea-farer:save:2",
    "sea-farer:save:3",
    "sea-farer:save:4",
    "sea-farer:save:5",
  ])
    stable.setItem(key, "occupied");
  dev.setItem("sea-farer:save", writeSave(game, 1));
  dev.setItem("sea-farer:test:save", writeSave(game, 3));
  expect(mergeGames(stable, previousGames(dev))).toEqual([1, "test"]);
  expect(stable.getItem("sea-farer:test:save")).toBeNull();
  stable.removeItem("sea-farer:save:3");
  expect(mergeGames(stable, previousGames(dev))).toEqual(["test"]);
  expect(stable.getItem("sea-farer:save:3")).toBe(dev.getItem("sea-farer:save"));
});

it("suspends both ships on stable, preserves jobs in a save and never revives a replaced course", () => {
  const { game } = shipping();
  const site = homeSite(game, "coal");
  anchorAt(game, site);
  const c = commission(game, game.home);
  for (const id of [null, c.id])
    obey(game, { type: "course", id, speed: 1, to: site, site: site.id });
  step(game, []);
  const progress = game.course?.harvest?.progress;
  expect(progress).toBeGreaterThan(0);
  parkHarvest(game);
  expect(game.work).toBeNull();
  expect(game.course?.harvest).toBeUndefined();
  expect(c.course?.harvest).toBeUndefined();
  for (let i = 0; i < 120; i++) step(game, []);
  expect(game.ship.hold.coal).toBe(0);
  const restored = parseSave(writeSave(forSaving(game)));
  expect(restored.course?.harvest?.progress).toBe(progress);
  expect(restored.captains[0]?.course?.harvest?.site).toBe(site.id);
  expect(game.course?.harvest).toBeUndefined();
  obey(game, { type: "resume", id: c.id });
  obey(game, { type: "resume", id: null });
  const changed = forSaving(game);
  expect(changed.course).toBeUndefined();
  expect(changed.captains[0]?.course).toBeUndefined();
});
