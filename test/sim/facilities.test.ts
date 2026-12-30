import { expect, it } from "vitest";
import { obey } from "../../src/sim/game";
import { depotHere } from "../../src/sim/holdings";
import { fullness, passCollectors } from "../../src/sim/industry";
import { parseSave, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { coalPort } from "../helpers/coal-port";

const farm = { type: "collector", good: "provisions" } as const;
it("runs a farm on coal country, regardless of the seam, and saves the next delivery", () => {
  const { game, holding, seam } = coalPort();
  const natural = { type: "collector", site: seam.id } as const;
  expect(obey(game, natural)).toEqual([]);
  const stock = seam.stock;
  expect(obey(game, farm)).toEqual([]);
  expect(game.coin).toBe(400);
  expect(obey(game, farm)).toMatchObject([{ type: "refused" }]);
  expect(game.coin).toBe(400);
  game.tick = ticksIn(0.5);
  passCollectors(game);
  expect(holding.stores.provisions).toBe(0);
  expect(holding.stores.coal).toBe(2);
  const saved = parseSave(writeSave(game));
  saved.tick = ticksIn(1);
  passCollectors(saved);
  expect(saved.holdings[0]?.stores).toMatchObject({ coal: 4, provisions: 1 });
  expect(saved.world.sites[seam.id]?.stock).toBe(stock - 4);
});
it("stops when full and resumes without paying for missed days", () => {
  const { game, holding } = coalPort();
  expect(obey(game, farm)).toEqual([]);
  holding.stores.provisions = 29;
  game.tick = ticksIn(10);
  passCollectors(game);
  expect(holding.stores.provisions).toBe(30);
  const depot = depotHere(game);
  if (!depot) throw Error("No stores");
  expect(fullness(depot)).toBe(1);
  holding.stores.provisions -= 5;
  passCollectors(game);
  expect(holding.stores.provisions).toBe(25);
  game.tick += ticksIn(1);
  passCollectors(game);
  expect(holding.stores.provisions).toBe(26);
});
it("limits new industries to the starting region and rejects unaffordable purchases", () => {
  const far = coalPort(true);
  expect(obey(far.game, farm)).toMatchObject([{ type: "refused" }]);
  const { game } = coalPort();
  game.coin = 59;
  expect(obey(game, farm)).toMatchObject([{ type: "refused", why: "no-coin" }]);
  expect(game.industry).toEqual([]);
  game.coin = 500;
  for (const good of ["coal", "ore", "timber", "fibre", "provisions"] as const)
    expect(obey(game, { type: "collector", good })).toEqual([]);
  expect(game.industry[0]?.collectors).toHaveLength(5);
});
it("opens version 15 site-based collectors and rejects forged facilities", () => {
  const { game, seam } = coalPort();
  obey(game, { type: "collector", site: seam.id });
  const save = JSON.parse(writeSave(game));
  save.version = 15;
  expect(parseSave(JSON.stringify(save)).industry).toEqual(game.industry);
  expect(JSON.parse(writeSave(game)).version).toBe(19);
  const c = save.game.industry[0].collectors;
  for (const good of ["glow", "oil", "canvas", "planks"]) {
    c.push({ good, next: 1 });
    expect(() => parseSave(JSON.stringify(save))).toThrow(/collectors/);
    c.pop();
  }
  c.push({ good: "ore", next: 1 }, { good: "ore", next: 1 });
  expect(() => parseSave(JSON.stringify(save))).toThrow(/collectors/);
});
