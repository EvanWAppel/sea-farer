import { expect, it } from "vitest";
import { thePlanet } from "../../src/sim/frozen";
import { barToRock } from "../../src/sim/story";
import { islandById } from "../../src/sim/world";

it("adds Between in safe water and leaves the existing landmark in place", () => {
  const { world } = thePlanet();
  const sea = world.regions.filter((r) => r.ring === "rim").at(-4);
  if (!sea) throw Error("missing sea");
  const island = world.islands.find((i) => i.region === sea.id && i.name === "Between");
  if (!island) throw Error("missing Between");
  const without = { ...world, islands: world.islands.filter((i) => i !== island) };
  expect(barToRock(without, island)).toBeNull();
  expect(world.landmarks.filter((l) => islandById(world, l.island).region === sea.id)).toHaveLength(
    1,
  );
});
