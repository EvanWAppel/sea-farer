import { expect, it } from "vitest";
import { testSeas } from "../../src/app/testing";
import { PLANET_DATA } from "../../src/content/planet-data";
import { watersOf } from "../../src/sim/depths";
import { thaw } from "../../src/sim/frozen";
import { embark } from "../../src/sim/game";

it("fits the nine shores without losing a site or changing a crossing or port", () => {
  const { world } = embark("snow");
  const old = thaw(JSON.parse(PLANET_DATA));
  const sea = testSeas().find((s) => s.name === "Kopekiya");
  expect(sea?.distance).toBe("two seas widdershins");
  const here = world.islands.filter((i) => i.region === sea?.id);
  expect(here).toHaveLength(9);
  expect(here.every((i) => world.sites.some((s) => s.island === i.id))).toBe(true);
  const goods = (w: typeof world) =>
    w.sites.filter((s) => s.region === sea?.id).map((s) => [s.kind, s.max]);
  expect(goods(world)).toEqual(goods(old));
  expect(world.ports.filter((p) => here.some((i) => i.id === p.island))).toHaveLength(2);
  expect(watersOf(world).crossings).toEqual(watersOf(old).crossings);
});
