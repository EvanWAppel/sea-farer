import { expect, it } from "vitest";
import { watersOf } from "../../src/sim/depths";
import { embark } from "../../src/sim/game";
import { barToRock } from "../../src/sim/story";

it("checks clear water for one more island", () => {
  const { world } = embark("layout");
  const at = world.islands.find((i) => i.name === "Tinder");
  expect(at).toBeDefined();
  if (!at) throw Error("Tinder");
  const old = { ...world, islands: world.islands.filter((i) => i !== at) };
  expect(barToRock(old, at)).toBeNull();
  expect(watersOf(old).crossings).toEqual(watersOf(world).crossings);
  expect(world.landmarks.filter((l) => l.island === at.id).length).toBe(0);
});
