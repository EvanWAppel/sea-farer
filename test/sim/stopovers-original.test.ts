import { createHash } from "node:crypto";
import { expect, it, vi } from "vitest";
import { CONTACTS } from "../../src/content/contacts";
import { MARKS } from "../../src/content/tales";
import { watersOf } from "../../src/sim/depths";
import { thePlanet } from "../../src/sim/frozen";
import { embark } from "../../src/sim/game";
import { freshNeon } from "../../src/sim/neon";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { islandById, type World } from "../../src/sim/world";

/** D-180. Nobody but Bev deals in long boxes, so every port gained an empty shelf and nothing else. */
const unboxed = (key: string, value: unknown) =>
  key === "longBox" && value === 0 ? undefined : value;

// D-154's baseline includes Ur-Gamesh and home. Later seas deliberately rename
// and combine shores. Exercise the same chart builder with the original registry.
vi.mock("../../src/content/seas", async (original) => {
  const { reasonable, urGamesh } = await original<typeof import("../../src/content/seas")>();
  return { reasonable, urGamesh };
});

function original(world: World, sites: number) {
  const before = {
    ...world,
    regions: world.regions.slice(0, 25),
    islands: world.islands.slice(0, 153),
    ports: world.ports.slice(0, 31),
    sites: world.sites.slice(0, sites),
  };
  return createHash("sha256").update(JSON.stringify(before, unboxed)).digest("hex");
}

it("keeps every original region, name, coast, port and site in its frozen position", () => {
  expect([original(thePlanet().world, 328), original(embark("stops").world, 329)]).toEqual([
    "259015d7fe4e1b2ebbc16cd63fd968dfc9b446cf427457aadea4d7c8d23ebd0d",
    "d5649ce0cc2969957e675c8d1d403677d15e1ad1c35a7a12dbf7a5379aaf41f4",
  ]);
});

it("calls a landmark's island what the landmark is called by now", () => {
  const { world } = thePlanet();
  const landmark = world.landmarks.find(
    (l) => !CONTACTS.some((c) => c.island === islandById(world, l.island).name),
  );
  if (!landmark) throw new Error("no landmarks");
  const { id, island } = landmark;
  const mark = MARKS[id];
  const { name } = mark;
  expect(islandById(thePlanet().world, island).name).toBe(name);
  try {
    mark.name = "Something Else";
    expect(islandById(thePlanet().world, island).name).toBe("Something Else");
  } finally {
    mark.name = name;
  }
});

it("opens and resaves a previous voyage on its original 25 regions", () => {
  const g = embark("stops");
  g.world.regions.length = 25;
  g.world.islands.length = 153;
  g.world.ports.length = 31;
  g.world.sites.length = 329;
  g.neon = freshNeon(g.seed, g.world.islands);
  const file = JSON.parse(writeSave(g));
  file.version = SAVE_VERSION - 1;
  const old = parseSave(JSON.stringify(file));
  expect(parseSave(writeSave(old))).toEqual(g);
  expect(watersOf(old.world).shelves).toHaveLength(25);
});
