import { expect, it } from "vitest";
import { shippingPorts } from "../../src/app/shipping";
import { LESSONS } from "../../src/content/lessons";
import { parseSave, writeSave } from "../../src/sim/save";
import { shipping } from "../helpers/shipping";

it("shows home and both claimed islands with actual warehouse limits, natural sites and stocks", () => {
  const { game, a, b } = shipping();
  a.stores.ore = 13;
  game.industry.push({ island: a.island, warehouses: 1, collectors: [] });
  const ports = shippingPorts(parseSave(writeSave(game)));
  expect(ports.map((p) => p.island)).toEqual([game.home, a.island, b.island]);
  expect(ports[1]).toMatchObject({ room: 90, stores: { ore: 13 } });
  expect(ports[0]?.sites).toContain("Coal seam");
});

it("explains map orders, captain hiring and safe shores in the relevant lessons", () => {
  expect(LESSONS.sail.text).toMatch(/double-click/i);
  expect(LESSONS.captains.text).toContain("Hire a captain in port");
  expect(LESSONS.sites.text).toMatch(/calm/i);
});
