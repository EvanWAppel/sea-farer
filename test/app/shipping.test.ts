import { expect, it } from "vitest";
import { orderWords } from "../../src/app/captains";
import {
  earlier,
  newDrop,
  shippingPorts,
  supplyOrder,
  workshopShortfall,
} from "../../src/app/shipping";
import { LESSONS } from "../../src/content/lessons";
import { parseSave, writeSave } from "../../src/sim/save";
import { command } from "../helpers/captains";
import { shipping } from "../helpers/shipping";

it("shows home and both claimed islands with actual warehouse limits, natural sites and stocks", () => {
  const { game, a, b } = shipping();
  a.stores.ore = 13;
  game.industry.push({ island: a.island, warehouses: 1, collectors: [] });
  command(game, {}, { order: { kind: "supply", from: game.home, to: b.island }, island: b.island });
  const ports = shippingPorts(parseSave(writeSave(game)));
  expect(ports.map((p) => p.island)).toEqual([game.home, a.island, b.island]);
  expect(ports[1]).toMatchObject({ room: 90, stores: { ore: 13 } });
  expect(ports[0]?.sites).toContain("Coal seam");
});

it("moves the entire call, including return cargo, without editing the standing order", () => {
  const home = [
    newDrop(2),
    { ...newDrop(3), pickup: { good: "ore" as const, amount: 4 } },
    newDrop(4),
  ];
  expect(earlier(home, 1)).toEqual([home[1], home[0], home[2]]);
  expect(home.map((s) => s.island)).toEqual([2, 3, 4]);
});

it("uses the actual shortfall for a workshop and keeps any surplus ashore", () => {
  const { a } = shipping();
  Object.assign(a.stores, { planks: 3, metal: 6 });
  expect(workshopShortfall(a.stores)).toEqual({ planks: 5, metal: 0 });
});

it("sends automatic runs and building orders without the repeat stops, and copies each repeat stop", () => {
  const { game, a, b } = shipping();
  const stops = [
    newDrop(a.island),
    { ...newDrop(b.island), target: true, pickup: { good: "ore" as const, amount: 3 } },
  ];
  const supply = { kind: "supply", from: game.home, to: a.island };
  expect(supplyOrder("automatic", game.home, stops)).toEqual(supply);
  expect(supplyOrder("workshop", game.home, stops)).toEqual({ ...supply, workshop: true });
  const order = supplyOrder("repeat", game.home, stops);
  expect(order).toEqual({ ...supply, stops });
  expect(order?.stops).not.toBe(stops);
  expect(supplyOrder("repeat", game.home, [])).toBeNull();
});

it("summarises all calls, return goods and workshop assignments in the captain list", () => {
  const { game, a, b } = shipping();
  const route = { kind: "supply", from: game.home, to: a.island } as const;
  const words = orderWords(game, {
    ...route,
    stops: [
      newDrop(a.island),
      { ...newDrop(b.island), amount: 7, target: true, pickup: { good: "ore", amount: 3 } },
    ],
  });
  expect(words).toContain("Top up to 7 Provisions");
  expect(words).toContain("Pick up 3 Ore");
  expect(orderWords(game, { ...route, workshop: true })).toContain("Build a workshop");
});

it("explains map orders, early captain hiring and safe shores in the relevant lessons", () => {
  expect(LESSONS.sail.text).toMatch(/double-click/i);
  expect(LESSONS.captains.text).toContain("Assign route");
  expect(LESSONS.sites.text).toMatch(/calm/i);
});
