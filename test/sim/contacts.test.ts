import { expect, it } from "vitest";
import { CLAIM } from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import { siteBerth } from "../../src/sim/approach";
import { embark } from "../../src/sim/game";
import { claim, claimsHere, portOn } from "../../src/sim/holdings";
import { localIsland } from "../../src/sim/industry";
import { startWork, work } from "../../src/sim/sites";
import { anchorBy } from "../helpers/game";

it.each([
  ["Lignite Mountain", "coal", false],
  ["Birch Landing", "timber", true],
] as const)("keeps the local industry and harbour of %s", (name, kind, harbour) => {
  const game = embark("contacts");
  const island = game.world.islands.find((i) => i.name === name);
  expect(!!island).toBe(true);
  if (!island) throw Error(name);
  expect(localIsland(game, island.id)).toBe(true);
  expect(!!portOn(game, island.id)).toBe(harbour);
  expect(game.world.sites.some((site) => site.island === island.id && site.kind === kind)).toBe(
    true,
  );
});

it("mines without a claim, then requires a hand and the outpost goods to take the mountain", () => {
  const game = embark("pickaxe");
  const island = game.world.islands.find((i) => i.name === "Lignite Mountain");
  const site = game.world.sites.find((s) => s.island === island?.id && s.kind === "coal");
  if (!island || !site) throw Error("Missing coal shore");
  island.seen = true;
  expect(claimsHere(game)).toHaveLength(0);
  Object.assign(game.ship, {
    ...siteBerth(game, game.ship, HULLS.skiff.radius, site),
    anchored: true,
  });
  expect(startWork(game)).toEqual([]);
  work(game, 1000);
  expect(game.ship.hold.coal).toBeGreaterThan(0);
  expect(game.holdings).toHaveLength(0);
  anchorBy(game, island);
  game.stores.planks = game.ship.hold.planks = 0;
  expect(claimsHere(game)).toContainEqual({ island: island.id, how: "outpost", bar: "short" });
  claim(game, "outpost");
  expect(game.holdings).toHaveLength(0);
  Object.assign(game.stores, CLAIM.outpost);
  game.ship.hands = 1;
  expect(claimsHere(game)).toContainEqual({ island: island.id, how: "outpost", bar: "no-hands" });
  game.ship.hands = 4;
  claim(game, "outpost");
  expect(game.stores.planks).toBe(0);
  expect(game.ship.hands).toBe(3);
  expect(game.holdings[0]?.island).toBe(island.id);
});
