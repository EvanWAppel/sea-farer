import { expect, it } from "vitest";
import { forSaving, parkHarvest } from "../../src/app/edition";
import { mergeGames, previousGames } from "../../src/app/library";
import { obey, step } from "../../src/sim/game";
import { localIsland } from "../../src/sim/industry";
import { parseSave, writeSave } from "../../src/sim/save";
import { islandById } from "../../src/sim/world";
import { addBoat } from "../helpers/fight";
import { anchorAt, homeSite } from "../helpers/game";
import { commission } from "../helpers/routes";
import { shipping } from "../helpers/shipping";
import { FakeStorage, stableSave } from "../helpers/storage";

it("imports around a refused game and leaves refused originals untouched", () => {
  const { game } = shipping();
  const shared = new FakeStorage();
  const dev = new FakeStorage();
  const key = "sea-farer:save";
  const text = stableSave(game);
  shared.setItem(key, text);
  dev.setItem(key, writeSave(game, 2));
  dev.setItem(`${key}:3`, `${text}\n`);
  expect(mergeGames(shared, previousGames(dev))).toEqual([3]);
  expect(shared.getItem(key)).toBe(text);
  expect(shared.getItem(`${key}:2`)).toBe(dev.getItem(key));
  expect(shared.getItem(`${key}:3`)).toBeNull();
  expect(dev.getItem(`${key}:3`)).toBe(`${text}\n`);
});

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

it("keeps a chase and market order dormant on the fleet pin, then recovers both in dev", () => {
  const { game } = shipping();
  const target = addBoat(game, "trader");
  const c = commission(game, game.home);
  const port = game.world.ports.find((p) => localIsland(game, p.island));
  if (!port) throw Error("No market");
  islandById(game.world, port.island).seen = true;
  game.visitedMarkets.push(port.island);
  const order = {
    kind: "supply",
    from: game.home,
    to: port.island,
    market: { sell: "timber", budget: 0 },
  } as const;
  c.order = order;
  obey(game, { type: "course", id: null, to: target.ship, speed: 1, chase: target.id });
  expect(game.course?.chase).toBe(target.id);
  parkHarvest(game);
  expect(game.course?.chase).toBeUndefined();
  expect(c.order).toBeNull();
  const back = parseSave(writeSave(forSaving(game)));
  expect(back.course?.chase).toBe(target.id);
  expect(back.captains[0]?.order).toEqual(order);
  c.order = { kind: "escort" };
  expect(forSaving(game).captains[0]?.order).toEqual(c.order);
});

it("can resume a game made by the older fleet build through the shared writer", () => {
  const { game } = shipping();
  Reflect.deleteProperty(game, "player");
  expect(parseSave(writeSave(forSaving(game))).player).toBeNull();
});
